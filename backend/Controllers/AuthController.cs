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

    public AuthController(IDbConnectionFactory db, IJwtService jwtService)
    {
        _db = db;
        _jwtService = jwtService;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        const string sql = """
            SELECT id, nombre_completo, nombre_usuario, correo, password_hash, rol, activo, creado_en
            FROM usuarios
            WHERE LOWER(nombre_usuario) = LOWER(@Username)
            LIMIT 1;
            """;

        using var conn = _db.CreateConnection();
        var usuario = await conn.QueryFirstOrDefaultAsync<Usuario>(sql, new
        {
            Username = request.Username.Trim()
        });

        if (usuario is null || !usuario.Activo)
        {
            return Unauthorized(new { mensaje = "Credenciales inválidas o cuenta inactiva." });
        }

        if (!BCrypt.Net.BCrypt.Verify(request.Password, usuario.PasswordHash))
        {
            return Unauthorized(new { mensaje = "Credenciales inválidas o cuenta inactiva." });
        }

        var token = _jwtService.GenerarToken(usuario);

        return Ok(new LoginResponse
        {
            Token = token,
            Usuario = new UsuarioDto
            {
                Id = usuario.Id,
                Username = usuario.NombreUsuario,
                NombreCompleto = usuario.NombreCompleto,
                Rol = usuario.Rol,
                Activo = usuario.Activo
            }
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

        return Ok(usuario);
    }
}
