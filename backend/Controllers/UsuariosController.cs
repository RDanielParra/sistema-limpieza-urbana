using System.Security.Claims;
using Dapper;
using LimpiezaUrbana.API.Data;
using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Models;
using LimpiezaUrbana.API.Services;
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
        "Analista",
        "Coordinador",
        "Jefatura",
        "Desarrollador"
    };

    private const string MensajeRolesPermitidos =
        "Rol inválido. Los roles permitidos son: Capturador, Analista, Coordinador, Jefatura, Desarrollador.";

    private readonly IDbConnectionFactory _db;
    private readonly IMemoryCache _cache;
    private readonly IAnalistaScopeService _analistaScope;
    private readonly ILogger<UsuariosController> _logger;

    public UsuariosController(
        IDbConnectionFactory db,
        IMemoryCache cache,
        IAnalistaScopeService analistaScope,
        ILogger<UsuariosController> logger)
    {
        _db = db;
        _cache = cache;
        _analistaScope = analistaScope;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<UsuarioDto>>> Listar()
    {
        const string sql = """
            SELECT id, nombre_usuario AS username, nombre_completo, rol, activo,
                   fecha_inicio_permitida, fecha_fin_permitida
            FROM usuarios
            ORDER BY id ASC;

            SELECT usuario_id, categoria_id
            FROM usuario_categorias
            ORDER BY usuario_id ASC, categoria_id ASC;
            """;

        using var conn = _db.CreateConnection();
        using var multi = await conn.QueryMultipleAsync(sql);

        var usuarios = (await multi.ReadAsync<UsuarioDto>()).ToList();
        var categoriasPorUsuario = (await multi.ReadAsync<(int UsuarioId, int CategoriaId)>())
            .GroupBy(x => x.UsuarioId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.CategoriaId).ToArray());

        foreach (var u in usuarios)
        {
            if (string.Equals(u.Rol, "Analista", StringComparison.Ordinal))
            {
                u.CategoriasPermitidasIds = categoriasPorUsuario.TryGetValue(u.Id, out var cats) && cats.Length > 0
                    ? cats
                    : null;
            }
            else
            {
                u.CategoriasPermitidasIds = null;
                u.FechaInicioPermitida = null;
                u.FechaFinPermitida = null;
            }
        }

        return Ok(usuarios);
    }

    [HttpPost]
    public async Task<ActionResult<UsuarioDto>> Crear([FromBody] CrearUsuarioRequest request)
    {
        if (!RolesPermitidos.Contains(request.Rol))
        {
            return BadRequest(new { mensaje = MensajeRolesPermitidos });
        }

        var esAnalista = string.Equals(request.Rol, "Analista", StringComparison.Ordinal);
        DateOnly? fechaInicio = esAnalista ? request.FechaInicioPermitida : null;
        DateOnly? fechaFin = esAnalista ? request.FechaFinPermitida : null;

        if (fechaInicio.HasValue && fechaFin.HasValue && fechaInicio.Value > fechaFin.Value)
        {
            return BadRequest(new
            {
                mensaje = "La fecha inicial permitida no puede ser mayor que la fecha final permitida."
            });
        }

        var categoriasLimpias = esAnalista && request.CategoriasPermitidasIds is { Length: > 0 }
            ? request.CategoriasPermitidasIds.Where(id => id > 0).Distinct().OrderBy(id => id).ToArray()
            : null;

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);

        const string insertSql = """
            INSERT INTO usuarios
                (nombre_completo, nombre_usuario, password_hash, rol, activo, fecha_inicio_permitida, fecha_fin_permitida)
            VALUES
                (@NombreCompleto, @NombreUsuario, @PasswordHash, @Rol, TRUE, @FechaInicioPermitida, @FechaFinPermitida)
            RETURNING id, nombre_usuario AS username, nombre_completo, rol, activo,
                      fecha_inicio_permitida, fecha_fin_permitida;
            """;

        using var conn = _db.CreateConnection();
        conn.Open();
        using var tx = conn.BeginTransaction();

        try
        {
            var creado = await conn.QuerySingleAsync<UsuarioDto>(insertSql, new
            {
                NombreCompleto = request.NombreCompleto.Trim(),
                NombreUsuario = request.Username.Trim().ToLowerInvariant(),
                PasswordHash = passwordHash,
                request.Rol,
                FechaInicioPermitida = fechaInicio,
                FechaFinPermitida = fechaFin
            }, tx);

            if (categoriasLimpias is { Length: > 0 })
            {
                await conn.ExecuteAsync(
                    """
                    INSERT INTO usuario_categorias (usuario_id, categoria_id)
                    SELECT @UsuarioId, unnest(@CategoriaIds)
                    ON CONFLICT DO NOTHING;
                    """,
                    new { UsuarioId = creado.Id, CategoriaIds = categoriasLimpias },
                    tx);
            }

            tx.Commit();
            creado.CategoriasPermitidasIds = categoriasLimpias;

            _logger.LogInformation(
                "Usuario #{ActorId} creó cuenta #{TargetId} ('{Username}', rol {Rol})",
                ObtenerUsuarioActualId(), creado.Id, creado.Username, creado.Rol);

            return CreatedAtAction(nameof(Listar), new { id = creado.Id }, creado);
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            tx.Rollback();
            return Conflict(new { mensaje = "Ya existe un usuario registrado con ese nombre de usuario." });
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.ForeignKeyViolation)
        {
            tx.Rollback();
            return BadRequest(new { mensaje = "Una o más categorías seleccionadas no existen." });
        }
        catch
        {
            tx.Rollback();
            throw;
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
            return BadRequest(new { mensaje = MensajeRolesPermitidos });
        }

        if (!string.IsNullOrWhiteSpace(request.Password) && request.Password.Length < 8)
        {
            return BadRequest(new { mensaje = "La contraseña debe tener al menos 8 caracteres." });
        }

        var esAnalista = string.Equals(request.Rol, "Analista", StringComparison.Ordinal);
        DateOnly? fechaInicio = esAnalista ? request.FechaInicioPermitida : null;
        DateOnly? fechaFin = esAnalista ? request.FechaFinPermitida : null;

        if (fechaInicio.HasValue && fechaFin.HasValue && fechaInicio.Value > fechaFin.Value)
        {
            return BadRequest(new
            {
                mensaje = "La fecha inicial permitida no puede ser mayor que la fecha final permitida."
            });
        }

        var categoriasLimpias = esAnalista && request.CategoriasPermitidasIds is { Length: > 0 }
            ? request.CategoriasPermitidasIds.Where(cid => cid > 0).Distinct().OrderBy(cid => cid).ToArray()
            : null;

        using var authLock = await UserCacheGate.Auth.EnterAsync(id);
        const string selectSql = """
            SELECT id, nombre_completo, nombre_usuario, password_hash, rol, activo,
                   COALESCE(token_version, 1) AS token_version,
                   fecha_inicio_permitida, fecha_fin_permitida
            FROM usuarios
            WHERE id = @Id
            LIMIT 1;
            """;

        using var conn = _db.CreateConnection();
        conn.Open();
        using var tx = conn.BeginTransaction();

        try
        {
            var actual = await conn.QueryFirstOrDefaultAsync<Usuario>(selectSql, new { Id = id }, tx);
            if (actual is null)
            {
                tx.Rollback();
                return NotFound(new { mensaje = $"No se encontró el usuario con id {id}." });
            }

            var cambioPassword = !string.IsNullOrWhiteSpace(request.Password);
            var cambioRol = !string.Equals(actual.Rol, request.Rol, StringComparison.Ordinal);
            var nuevoPasswordHash = cambioPassword
                ? BCrypt.Net.BCrypt.HashPassword(request.Password)
                : actual.PasswordHash;
            var incrementarVersion = cambioPassword || cambioRol;

            const string updateSql = """
                UPDATE usuarios
                SET nombre_completo        = @NombreCompleto,
                    nombre_usuario         = @NombreUsuario,
                    rol                    = @Rol,
                    password_hash          = @PasswordHash,
                    fecha_inicio_permitida = @FechaInicioPermitida,
                    fecha_fin_permitida    = @FechaFinPermitida,
                    token_version          = CASE WHEN @IncrementarVersion THEN COALESCE(token_version, 1) + 1 ELSE COALESCE(token_version, 1) END
                WHERE id = @Id
                RETURNING id, nombre_usuario AS username, nombre_completo, rol, activo,
                          fecha_inicio_permitida, fecha_fin_permitida;
                """;

            var actualizado = await conn.QuerySingleAsync<UsuarioDto>(updateSql, new
            {
                Id = id,
                NombreCompleto = request.NombreCompleto.Trim(),
                NombreUsuario = request.Username.Trim().ToLowerInvariant(),
                Rol = request.Rol,
                PasswordHash = nuevoPasswordHash,
                FechaInicioPermitida = fechaInicio,
                FechaFinPermitida = fechaFin,
                IncrementarVersion = incrementarVersion
            }, tx);

            await conn.ExecuteAsync(
                "DELETE FROM usuario_categorias WHERE usuario_id = @UsuarioId;",
                new { UsuarioId = id },
                tx);

            if (categoriasLimpias is { Length: > 0 })
            {
                await conn.ExecuteAsync(
                    """
                    INSERT INTO usuario_categorias (usuario_id, categoria_id)
                    SELECT @UsuarioId, unnest(@CategoriaIds)
                    ON CONFLICT DO NOTHING;
                    """,
                    new { UsuarioId = id, CategoriaIds = categoriasLimpias },
                    tx);
            }

            tx.Commit();
            actualizado.CategoriasPermitidasIds = categoriasLimpias;

            _cache.Remove($"usuario_auth_{id}");
            await _analistaScope.InvalidarCacheAsync(id);

            _logger.LogInformation(
                "Usuario #{ActorId} editó cuenta #{TargetId} ('{Username}', rol {RolAnterior}->{RolNuevo}, passwordActualizada={CambioPassword})",
                currentUserId, id, actualizado.Username, actual.Rol, actualizado.Rol, cambioPassword);

            return Ok(actualizado);
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            tx.Rollback();
            return Conflict(new { mensaje = "Ya existe otro usuario registrado con ese nombre de usuario." });
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.ForeignKeyViolation)
        {
            tx.Rollback();
            return BadRequest(new { mensaje = "Una o más categorías seleccionadas no existen." });
        }
        catch
        {
            tx.Rollback();
            throw;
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
            RETURNING id, nombre_usuario AS username, nombre_completo, rol, activo,
                      fecha_inicio_permitida, fecha_fin_permitida;
            """;

        using var conn = _db.CreateConnection();
        using var authLock = await UserCacheGate.Auth.EnterAsync(id);
        var actualizado = await conn.QueryFirstOrDefaultAsync<UsuarioDto>(sql, new
        {
            Id = id,
            request.Activo
        });

        if (actualizado is null)
        {
            return NotFound(new { mensaje = $"No se encontró el usuario con id {id}." });
        }

        if (string.Equals(actualizado.Rol, "Analista", StringComparison.Ordinal))
        {
            var scope = await _analistaScope.ObtenerAlcanceAsync(id);
            actualizado.CategoriasPermitidasIds = scope.CategoriasPermitidasIds;
        }

        _cache.Remove($"usuario_auth_{id}");
        await _analistaScope.InvalidarCacheAsync(id);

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
