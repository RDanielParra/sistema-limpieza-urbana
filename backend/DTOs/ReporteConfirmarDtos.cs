using System.ComponentModel.DataAnnotations;

namespace LimpiezaUrbana.API.DTOs;

public sealed class ConfirmarReporteRequest
{
    [Range(1, 12, ErrorMessage = "El mes debe estar entre 1 y 12.")]
    public int? Mes { get; set; }

    [Range(2020, 2100, ErrorMessage = "El año debe ser válido (>= 2020).")]
    public int? Anio { get; set; }

    [Required(ErrorMessage = "El nombre del archivo es obligatorio.")]
    [MaxLength(255)]
    public string NombreArchivo { get; set; } = string.Empty;

    [Required(ErrorMessage = "Debe incluir al menos un registro.")]
    [MinLength(1, ErrorMessage = "Debe incluir al menos un registro.")]
    [MaxLength(5000, ErrorMessage = "Se excedió el límite máximo de 5,000 registros por carga.")]
    public List<RegistroConfirmarDto> Registros { get; set; } = new();
}

public sealed class RegistroConfirmarDto
{
    [Required(ErrorMessage = "La fecha es obligatoria.")]
    public DateOnly Fecha { get; set; }

    [Range(1, 15, ErrorMessage = "El número de cuadrilla debe estar entre 1 y 15.")]
    public int? NoCuadrilla { get; set; }

    [Required(ErrorMessage = "La ubicación es obligatoria.")]
    [MaxLength(1000, ErrorMessage = "La ubicación no puede exceder 1,000 caracteres.")]
    public string Ubicacion { get; set; } = string.Empty;

    [MaxLength(15, ErrorMessage = "No se permiten más de 15 actividades por registro.")]
    public List<string> Actividades { get; set; } = new();

    [Required(ErrorMessage = "El campo Solicitado es obligatorio.")]
    [MaxLength(1000, ErrorMessage = "El campo Solicitado no puede exceder 1,000 caracteres.")]
    public string SolicitadoRaw { get; set; } = string.Empty;

    [MaxLength(200, ErrorMessage = "El número de oficio no puede exceder 200 caracteres.")]
    public string? NumeroOficio { get; set; }

    [Required(ErrorMessage = "La categoría es obligatoria.")]
    [MaxLength(100, ErrorMessage = "La categoría no puede exceder 100 caracteres.")]
    public string Categoria { get; set; } = string.Empty;

    [Range(0, double.MaxValue, ErrorMessage = "ml no puede ser negativo.")]
    public decimal Ml { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "m2 no puede ser negativo.")]
    public decimal M2 { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "m3 no puede ser negativo.")]
    public decimal M3 { get; set; }
}

public sealed class ConfirmarReporteResponse
{
    public int CargaId { get; set; }
    public int Mes { get; set; }
    public int Anio { get; set; }
    public string NombreArchivo { get; set; } = string.Empty;
    public int TotalRegistrosGuardados { get; set; }
    public decimal TotalKgCalculado { get; set; }
    public bool ReemplazoCargaPrevia { get; set; }
}

public sealed class CargaMensualDto
{
    public int Id { get; set; }
    public int Mes { get; set; }
    public int Anio { get; set; }
    public string NombreArchivo { get; set; } = string.Empty;
    public int UsuarioId { get; set; }
    public string UsuarioNombre { get; set; } = string.Empty;
    public DateTime FechaCarga { get; set; }
    public long TotalRegistros { get; set; }
    public decimal TotalMl { get; set; }
    public decimal TotalM2 { get; set; }
    public decimal TotalM3 { get; set; }
    public decimal TotalKg { get; set; }
}

public sealed class EliminarCargaResponse
{
    public int Id { get; set; }
    public int Mes { get; set; }
    public int Anio { get; set; }
    public string NombreArchivo { get; set; } = string.Empty;
    public long RegistrosEliminados { get; set; }
    public string Mensaje { get; set; } = string.Empty;
}
