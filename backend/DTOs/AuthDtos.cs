using System.ComponentModel.DataAnnotations;

namespace LimpiezaUrbana.API.DTOs;

public sealed class LoginRequest
{
    [Required(ErrorMessage = "El nombre de usuario es obligatorio.")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "La contraseña es obligatoria.")]
    public string Password { get; set; } = string.Empty;
}

public sealed class UsuarioDto
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string NombreCompleto { get; set; } = string.Empty;
    public string Rol { get; set; } = string.Empty;
    public bool Activo { get; set; }
    public int[]? CategoriasPermitidasIds { get; set; }
    public DateOnly? FechaInicioPermitida { get; set; }
    public DateOnly? FechaFinPermitida { get; set; }
}

public sealed class LoginResponse
{
    public string Token { get; set; } = string.Empty;
    public UsuarioDto Usuario { get; set; } = new();
}

public sealed class CambiarPasswordRequest
{
    [Required(ErrorMessage = "La contraseña actual es obligatoria.")]
    public string PasswordActual { get; set; } = string.Empty;

    [Required(ErrorMessage = "La nueva contraseña es obligatoria.")]
    [MinLength(8, ErrorMessage = "La nueva contraseña debe tener al menos 8 caracteres.")]
    [MaxLength(128, ErrorMessage = "La nueva contraseña no puede exceder 128 caracteres.")]
    public string PasswordNueva { get; set; } = string.Empty;
}

public sealed class CambiarPasswordResponse
{
    public string Mensaje { get; set; } = string.Empty;
    public string Token { get; set; } = string.Empty;
}
