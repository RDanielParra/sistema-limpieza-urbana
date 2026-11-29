using System.Security.Claims;
using Dapper;
using LimpiezaUrbana.API.Data;
using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Npgsql;

namespace LimpiezaUrbana.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Desarrollador")]
public sealed class UsuariosController : ControllerBase
{
    private static readonly HashSet<string> RolesPermitidos = new(StringComparer.Ordinal)
    {
        "Capturador",
        "Coordinador",
        "Desarrollador"
    };

    private readonly IDbConnectionFactory _db;
    private readonly IMemoryCache _cache;

    public UsuariosController(IDbConnectionFactory db, IMemoryCache cache)
    {
        _db = db;
        _cache = cache;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<UsuarioDto>>> Listar()
    {
        const string sql = """
            SELECT id, nombre_usuario AS username, nombre_completo, rol, activo
            FROM usuarios
            ORDER BY id ASC;
            """;

        using var conn = _db.CreateConnection();
        var usuarios = await conn.QueryAsync<UsuarioDto>(sql);
        return Ok(usuarios);
    }

    [HttpPost]
    public async Task<ActionResult<UsuarioDto>> Crear([FromBody] CrearUsuarioRequest request)
    {
        if (!RolesPermitidos.Contains(request.Rol))
        {
            return BadRequest(new
            {
                mensaje = "Rol inválido. Los roles permitidos son: Capturador, Coordinador, Desarrollador."
            });
        }

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);

        const string sql = """
            INSERT INTO usuarios (nombre_completo, nombre_usuario, password_hash, rol, activo)
            VALUES (@NombreCompleto, @NombreUsuario, @PasswordHash, @Rol, TRUE)
            RETURNING id, nombre_usuario AS username, nombre_completo, rol, activo;
            """;

        try
        {
            using var conn = _db.CreateConnection();
            var creado = await conn.QuerySingleAsync<UsuarioDto>(sql, new
            {
                NombreCompleto = request.NombreCompleto.Trim(),
                NombreUsuario = request.Username.Trim().ToLowerInvariant(),
                PasswordHash = passwordHash,
                request.Rol
            });

            return CreatedAtAction(nameof(Listar), new { id = creado.Id }, creado);
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return Conflict(new { mensaje = "Ya existe un usuario registrado con ese nombre de usuario." });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<UsuarioDto>> Editar(int id, [FromBody] EditarUsuarioRequest request)
    {
        var currentUserId = ObtenerUsuarioActualId();
        if (currentUserId.HasValue && currentUserId.Value == id)
        {
            return BadRequest(new { mensaje = "No puedes editar tu propia cuenta desde este módulo." });
        }

        if (!RolesPermitidos.Contains(request.Rol))
        {
            return BadRequest(new
            {
                mensaje = "Rol inválido. Los roles permitidos son: Capturador, Coordinador, Desarrollador."
            });
        }

        if (!string.IsNullOrWhiteSpace(request.Password) && request.Password.Length < 6)
        {
            return BadRequest(new { mensaje = "La contraseña debe tener al menos 6 caracteres." });
        }

        const string selectSql = """
            SELECT id, nombre_completo, nombre_usuario, password_hash, rol, activo
            FROM usuarios
            WHERE id = @Id
            LIMIT 1;
            """;

        using var conn = _db.CreateConnection();
        var actual = await conn.QueryFirstOrDefaultAsync<Usuario>(selectSql, new { Id = id });
        if (actual is null)
        {
            return NotFound(new { mensaje = $"No se encontró el usuario con id {id}." });
        }

        var nuevoNombreCompleto = request.NombreCompleto.Trim();
        var nuevoNombreUsuario = request.Username.Trim().ToLowerInvariant();
        var nuevoRol = request.Rol;
        var nuevoPasswordHash = string.IsNullOrWhiteSpace(request.Password)
            ? actual.PasswordHash
            : BCrypt.Net.BCrypt.HashPassword(request.Password);

        const string updateSql = """
            UPDATE usuarios
            SET nombre_completo = @NombreCompleto,
                nombre_usuario  = @NombreUsuario,
                rol             = @Rol,
                password_hash   = @PasswordHash
            WHERE id = @Id
            RETURNING id, nombre_usuario AS username, nombre_completo, rol, activo;
            """;

        try
        {
            var actualizado = await conn.QuerySingleAsync<UsuarioDto>(updateSql, new
            {
                Id = id,
                NombreCompleto = nuevoNombreCompleto,
                NombreUsuario = nuevoNombreUsuario,
                Rol = nuevoRol,
                PasswordHash = nuevoPasswordHash
            });

            return Ok(actualizado);
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return Conflict(new { mensaje = "Ya existe otro usuario registrado con ese nombre de usuario." });
        }
    }

    [HttpPatch("{id:int}/estado")]
    public async Task<IActionResult> ActualizarEstado(int id, [FromBody] ActualizarEstadoUsuarioRequest request)
    {
        var currentUserId = ObtenerUsuarioActualId();
        if (currentUserId.HasValue && currentUserId.Value == id && !request.Activo)
        {
            return BadRequest(new { mensaje = "No puedes desactivar tu propia cuenta." });
        }

        const string sql = """
            UPDATE usuarios
            SET activo = @Activo
            WHERE id = @Id
            RETURNING id, nombre_usuario AS username, nombre_completo, rol, activo;
            """;

        using var conn = _db.CreateConnection();
        var actualizado = await conn.QueryFirstOrDefaultAsync<UsuarioDto>(sql, new
        {
            Id = id,
            request.Activo
        });

        if (actualizado is null)
        {
            return NotFound(new { mensaje = $"No se encontró el usuario con id {id}." });
        }

        _cache.Remove($"usuario_activo_{id}");

        return Ok(actualizado);
    }

    private int? ObtenerUsuarioActualId()
    {
        var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
