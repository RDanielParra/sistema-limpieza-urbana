using System.Security.Claims;
using Dapper;
using LimpiezaUrbana.API.Data;
using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Models;
using LimpiezaUrbana.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LimpiezaUrbana.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AuthController : ControllerBase
{
    private readonly IDbConnectionFactory _db;
    private readonly IJwtService _jwtService;
    private readonly IUserAuthCacheService _authCache;
    private readonly IAnalistaScopeService _analistaScope;
    private readonly IUserAuthCacheService _authCache;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        IDbConnectionFactory db,
        IJwtService jwtService,
        IUserAuthCacheService authCache,
        IAnalistaScopeService analistaScope,
        IUserAuthCacheService authCache,
        ILogger<AuthController> logger)
    {
        _db = db;
        _jwtService = jwtService;
        _authCache = authCache;
        _analistaScope = analistaScope;
        _authCache = authCache;
        _logger = logger;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        var usernameNormalizado = request.Username.Trim();
        var remoteIp = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "desconocida";

        const string sql = """
            SELECT id, nombre_completo, nombre_usuario, password_hash, rol, activo,
                   COALESCE(token_version, 1) AS token_version, creado_en
            FROM usuarios
            WHERE LOWER(nombre_usuario) = LOWER(@Username)
            LIMIT 1;
            """;

        using var conn = _db.CreateConnection();
        var usuario = await conn.QueryFirstOrDefaultAsync<Usuario>(sql, new
        {
            Username = usernameNormalizado
        });

        if (usuario is null || !usuario.Activo)
        {
            _logger.LogWarning(
                "Intento de login rechazado (usuario inexistente o inactivo) para '{Username}' desde IP {RemoteIp}",
                usernameNormalizado, remoteIp);
            return Unauthorized(new { mensaje = "Credenciales inválidas o cuenta inactiva." });
        }

        if (!BCrypt.Net.BCrypt.Verify(request.Password, usuario.PasswordHash))
        {
            _logger.LogWarning(
                "Intento de login fallido (contraseña incorrecta) para usuario #{UserId} ('{Username}') desde IP {RemoteIp}",
                usuario.Id, usuario.NombreUsuario, remoteIp);
            return Unauthorized(new { mensaje = "Credenciales inválidas o cuenta inactiva." });
        }

        var token = _jwtService.GenerarToken(usuario);
        _logger.LogInformation(
            "Inicio de sesión exitoso para usuario #{UserId} ('{Username}', rol {Rol}) desde IP {RemoteIp}",
            usuario.Id, usuario.NombreUsuario, usuario.Rol, remoteIp);

        var usuarioDto = new UsuarioDto
        {
            Id = usuario.Id,
            Username = usuario.NombreUsuario,
            NombreCompleto = usuario.NombreCompleto,
            Rol = usuario.Rol,
            Activo = usuario.Activo
        };

        if (string.Equals(usuario.Rol, "Analista", StringComparison.Ordinal))
        {
            var scope = await _analistaScope.ObtenerAlcanceAsync(usuario.Id);
            usuarioDto.CategoriasPermitidasIds = scope.CategoriasPermitidasIds;
            usuarioDto.FechaInicioPermitida = scope.FechaInicioPermitida;
            usuarioDto.FechaFinPermitida = scope.FechaFinPermitida;
        }

        return Ok(new LoginResponse
        {
            Token = token,
            Usuario = usuarioDto
        });
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UsuarioDto>> Me()
    {
        var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(idClaim, out var userId))
        {
            return Unauthorized(new { mensaje = "Token inválido." });
        }

        const string sql = """
            SELECT id, nombre_usuario AS username, nombre_completo, rol, activo
            FROM usuarios
            WHERE id = @Id
            LIMIT 1;
            """;

        using var conn = _db.CreateConnection();
        var usuario = await conn.QueryFirstOrDefaultAsync<UsuarioDto>(sql, new { Id = userId });

        if (usuario is null || !usuario.Activo)
        {
            return Unauthorized(new { mensaje = "La cuenta no existe o ha sido desactivada." });
        }

        if (string.Equals(usuario.Rol, "Analista", StringComparison.Ordinal))
        {
            var scope = await _analistaScope.ObtenerAlcanceAsync(usuario.Id);
            usuario.CategoriasPermitidasIds = scope.CategoriasPermitidasIds;
            usuario.FechaInicioPermitida = scope.FechaInicioPermitida;
            usuario.FechaFinPermitida = scope.FechaFinPermitida;
        }

        return Ok(usuario);
    }

    [HttpPatch("password")]
    [Authorize]
    [EnableRateLimiting("login")]
    public async Task<ActionResult<CambiarPasswordResponse>> CambiarPassword([FromBody] CambiarPasswordRequest request)
    {
        var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(idClaim, out var userId))
        {
            return Unauthorized(new { mensaje = "Token inválido." });
        }

        if (System.Text.Encoding.UTF8.GetByteCount(request.PasswordNueva) > 72)
        {
            return BadRequest(new { mensaje = "La nueva contraseña no puede exceder 72 bytes UTF-8." });
        }

        const string selectSql = """
            SELECT id, nombre_completo, nombre_usuario, password_hash, rol, activo,
                   COALESCE(token_version, 1) AS token_version, creado_en
            FROM usuarios
            WHERE id = @Id
            LIMIT 1;
            """;

        using var conn = _db.CreateConnection();
        var usuario = await conn.QueryFirstOrDefaultAsync<Usuario>(selectSql, new { Id = userId });

        if (usuario is null || !usuario.Activo)
        {
            return Unauthorized(new { mensaje = "La cuenta no existe o ha sido desactivada." });
        }

        if (!BCrypt.Net.BCrypt.Verify(request.PasswordActual, usuario.PasswordHash))
        {
            _logger.LogWarning("Cambio de contraseña fallido (actual incorrecta) para usuario #{UserId}", userId);
            return BadRequest(new { mensaje = "La contraseña actual es incorrecta." });
        }

        if (BCrypt.Net.BCrypt.Verify(request.PasswordNueva, usuario.PasswordHash))
            return BadRequest(new { mensaje = "La nueva contraseña debe ser diferente a la actual." });

        var nuevoHash = BCrypt.Net.BCrypt.HashPassword(request.PasswordNueva);
        const string updateSql = """
            UPDATE usuarios
            SET password_hash = @PasswordHash,
                token_version = COALESCE(token_version, 1) + 1
            WHERE id = @Id
            RETURNING token_version;
            """;

        using var authLock = await UserCacheGate.Auth.EnterAsync(userId);
        var nuevaVersion = await conn.ExecuteScalarAsync<int>(updateSql, new
        {
            Id = userId,
            PasswordHash = nuevoHash
        });

        usuario.TokenVersion = nuevaVersion;
        _authCache.Invalidate(userId);

        var nuevoToken = _jwtService.GenerarToken(usuario);
        _logger.LogInformation(
            "Usuario #{UserId} ('{Username}') actualizó su propia contraseña (token_version={TokenVersion})",
            userId, usuario.NombreUsuario, nuevaVersion);

        return Ok(new CambiarPasswordResponse
        {
            Mensaje = "Contraseña actualizada correctamente. Tus sesiones anteriores fueron cerradas.",
            Token = nuevoToken
        });
    }
}
