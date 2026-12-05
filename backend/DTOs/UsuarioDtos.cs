using System.ComponentModel.DataAnnotations;

namespace LimpiezaUrbana.API.DTOs;

public sealed class CrearUsuarioRequest
{
    [Required(ErrorMessage = "El nombre completo es obligatorio.")]
    [MinLength(3, ErrorMessage = "El nombre completo debe tener al menos 3 caracteres.")]
    [MaxLength(150)]
    public string NombreCompleto { get; set; } = string.Empty;

    [Required(ErrorMessage = "El nombre de usuario es obligatorio.")]
    [RegularExpression(@"^[a-zA-Z0-9._-]{3,30}$", ErrorMessage = "El nombre de usuario debe tener entre 3 y 30 caracteres (solo letras, números, '.', '_' o '-').")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "La contraseña es obligatoria.")]
    [MinLength(8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres.")]
    [MaxLength(128, ErrorMessage = "La contraseña no puede exceder 128 caracteres.")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "El rol es obligatorio.")]
    public string Rol { get; set; } = string.Empty;

    public int[]? CategoriasPermitidasIds { get; set; }
    public DateOnly? FechaInicioPermitida { get; set; }
    public DateOnly? FechaFinPermitida { get; set; }
}

public sealed class EditarUsuarioRequest
{
    [Required(ErrorMessage = "El nombre completo es obligatorio.")]
    [MinLength(3, ErrorMessage = "El nombre completo debe tener al menos 3 caracteres.")]
    [MaxLength(150)]
    public string NombreCompleto { get; set; } = string.Empty;

    [Required(ErrorMessage = "El nombre de usuario es obligatorio.")]
    [RegularExpression(@"^[a-zA-Z0-9._-]{3,30}$", ErrorMessage = "El nombre de usuario debe tener entre 3 y 30 caracteres (solo letras, números, '.', '_' o '-').")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "El rol es obligatorio.")]
    public string Rol { get; set; } = string.Empty;

    public string? Password { get; set; }

    public int[]? CategoriasPermitidasIds { get; set; }
    public DateOnly? FechaInicioPermitida { get; set; }
    public DateOnly? FechaFinPermitida { get; set; }
}

public sealed class ActualizarEstadoUsuarioRequest
{
    public bool Activo { get; set; }
}
