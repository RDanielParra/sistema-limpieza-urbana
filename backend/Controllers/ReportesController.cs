using System.Security.Claims;
using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LimpiezaUrbana.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class ReportesController : ControllerBase
{
    private const long MaxArchivoBytes = 10 * 1024 * 1024; // 10 MB
    private const int MaxLongitudActividad = 100;

    private readonly IExcelPreviewService _excelPreviewService;
    private readonly IReportesPersistenceService _persistenceService;

    public ReportesController(
        IExcelPreviewService excelPreviewService,
        IReportesPersistenceService persistenceService)
    {
        _excelPreviewService = excelPreviewService;
        _persistenceService = persistenceService;
    }

    [HttpPost("previsualizar")]
    [Authorize(Roles = "Capturador,Desarrollador")]
    [EnableRateLimiting("reportes")]
    [RequestSizeLimit(MaxArchivoBytes)]
    [Consumes("multipart/form-data")]
    public ActionResult<PrevisualizarReporteResponse> Previsualizar(IFormFile archivo)
    {
        if (archivo is null || archivo.Length == 0)
        {
            return BadRequest(new { mensaje = "Debe adjuntar un archivo de Excel (.xlsx) válido." });
        }

        if (archivo.Length > MaxArchivoBytes)
        {
            return BadRequest(new { mensaje = "El archivo excede el tamaño máximo permitido de 10 MB." });
        }

        var extension = Path.GetExtension(archivo.FileName).ToLowerInvariant();
        if (extension is not ".xlsx" and not ".xls")
        {
            return BadRequest(new { mensaje = "Formato no soportado. Solo se aceptan archivos .xlsx o .xls." });
        }

        using var stream = archivo.OpenReadStream();
        if (!TieneFirmaExcelValida(stream, extension))
        {
            return BadRequest(new { mensaje = "El contenido del archivo no corresponde a un archivo de Excel válido." });
        }

        try
        {
            var resultado = _excelPreviewService.ProcesarArchivo(stream, archivo.FileName);
            return Ok(resultado);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { mensaje = ex.Message });
        }
        catch (Exception)
        {
            return BadRequest(new { mensaje = "No se pudo leer el archivo de Excel. Verifica que no esté corrupto o protegido con contraseña." });
        }
    }

    [HttpPost("confirmar")]
    [Authorize(Roles = "Capturador,Desarrollador")]
    [EnableRateLimiting("reportes")]
    public async Task<ActionResult<ConfirmarReporteResponse>> Confirmar([FromBody] ConfirmarReporteRequest request)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim, out var usuarioId))
        {
            return Unauthorized(new { mensaje = "Token inválido: no se encontró el identificador de usuario." });
        }

        foreach (var reg in request.Registros)
        {
            if (reg.Actividades.Any(a => a is not null && a.Trim().Length > MaxLongitudActividad))
            {
                return BadRequest(new
                {
                    mensaje = $"Ninguna actividad puede exceder {MaxLongitudActividad} caracteres."
                });
            }
        }

        var resultado = await _persistenceService.ConfirmarAsync(request, usuarioId);
        return Ok(resultado);
    }

    [HttpGet("cargas")]
    [Authorize(Roles = "Capturador,Coordinador,Desarrollador")]
    public async Task<ActionResult<IEnumerable<CargaMensualDto>>> ListarCargas()
    {
        var cargas = await _persistenceService.ListarCargasAsync();
        return Ok(cargas);
    }

    [HttpDelete("cargas/{id:int}")]
    [Authorize(Roles = "Capturador,Desarrollador")]
    [EnableRateLimiting("reportes")]
    public async Task<ActionResult<EliminarCargaResponse>> EliminarCarga(int id)
    {
        if (id <= 0)
        {
            return BadRequest(new { mensaje = "El identificador de la carga debe ser mayor a cero." });
        }

        var resultado = await _persistenceService.EliminarCargaAsync(id);
        if (resultado is null)
        {
            return NotFound(new { mensaje = $"No se encontró la carga mensual #{id}." });
        }

        return Ok(resultado);
    }

    private static bool TieneFirmaExcelValida(Stream stream, string extension)
    {
        if (!stream.CanSeek || stream.Length < 4)
            return false;

        Span<byte> header = stackalloc byte[4];
        var bytesRead = stream.Read(header);
        stream.Position = 0;

        if (bytesRead < 4)
            return false;

        // .xlsx (ZIP): 50 4B 03 04
        if (extension == ".xlsx")
        {
            return header[0] == 0x50 && header[1] == 0x4B && header[2] == 0x03 && header[3] == 0x04;
        }

        // .xls (OLE2): D0 CF 11 E0
        return header[0] == 0xD0 && header[1] == 0xCF && header[2] == 0x11 && header[3] == 0xE0;
    }
}
