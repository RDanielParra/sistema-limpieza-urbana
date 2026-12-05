namespace LimpiezaUrbana.API.Models;

public sealed class Usuario
{
    public int Id { get; set; }
    public string NombreCompleto { get; set; } = string.Empty;
    public string NombreUsuario { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Rol { get; set; } = string.Empty;
    public bool Activo { get; set; }
    public int TokenVersion { get; set; } = 1;
    public DateOnly? FechaInicioPermitida { get; set; }
    public DateOnly? FechaFinPermitida { get; set; }
    public DateTime CreadoEn { get; set; }
}
