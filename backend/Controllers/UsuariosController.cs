using System.Security.Claims;
using Dapper;
using LimpiezaUrbana.API.Data;
using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Models;
using LimpiezaUrbana.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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
    private readonly IUserAuthCacheService _authCache;
    private readonly ILogger<UsuariosController> _logger;

    public UsuariosController(
        IDbConnectionFactory db,
        IUserAuthCacheService authCache,
        ILogger<UsuariosController> logger)
    {
        _db = db;
        _authCache = authCache;
        _logger = logger;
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

            _logger.LogInformation(
                "Usuario #{ActorId} creó la cuenta #{TargetId} ('{Username}', rol {Rol})",
                ObtenerUsuarioActualId(), creado.Id, creado.Username, creado.Rol);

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

        if (!string.IsNullOrWhiteSpace(request.Password) && request.Password.Length < 8)
        {
            return BadRequest(new { mensaje = "La contraseña debe tener al menos 8 caracteres." });
        }

        const string selectSql = """
            SELECT id, nombre_completo, nombre_usuario, password_hash, rol, activo,
                   COALESCE(token_version, 1) AS token_version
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
        var cambioPassword = !string.IsNullOrWhiteSpace(request.Password);
        var cambioRol = !string.Equals(actual.Rol, nuevoRol, StringComparison.Ordinal);
        var nuevoPasswordHash = cambioPassword
            ? BCrypt.Net.BCrypt.HashPassword(request.Password)
            : actual.PasswordHash;
        var incrementarVersion = cambioPassword || cambioRol;

        const string updateSql = """
            UPDATE usuarios
            SET nombre_completo = @NombreCompleto,
                nombre_usuario  = @NombreUsuario,
                rol             = @Rol,
                password_hash   = @PasswordHash,
                token_version   = CASE WHEN @IncrementarVersion THEN COALESCE(token_version, 1) + 1 ELSE COALESCE(token_version, 1) END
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
                PasswordHash = nuevoPasswordHash,
                IncrementarVersion = incrementarVersion
            });

            _authCache.Invalidate(id);

            _logger.LogInformation(
                "Usuario #{ActorId} editó cuenta #{TargetId} ('{Username}', rol {RolAnterior}->{RolNuevo}, passwordActualizada={CambioPassword})",
                currentUserId, id, actualizado.Username, actual.Rol, actualizado.Rol, cambioPassword);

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
            SET activo = @Activo,
                token_version = CASE WHEN @Activo = FALSE THEN COALESCE(token_version, 1) + 1 ELSE COALESCE(token_version, 1) END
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

        _authCache.Invalidate(id);
        _logger.LogInformation(
            "Usuario #{ActorId} cambió estado de cuenta #{TargetId} ('{Username}') a activo={Activo}",
            currentUserId, id, actualizado.Username, actualizado.Activo);

        return Ok(actualizado);
    }

    private int? ObtenerUsuarioActualId()
    {
        var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
