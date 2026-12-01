using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LimpiezaUrbana.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Coordinador,Desarrollador")]
public sealed class EstadisticasController : ControllerBase
{
    private const int MaxLongitudTexto = 150;
    private readonly IEstadisticasService _estadisticasService;

    public EstadisticasController(IEstadisticasService estadisticasService)
    {
        _estadisticasService = estadisticasService;
    }

    [HttpGet]
    public async Task<ActionResult<EstadisticasResponse>> Obtener([FromQuery] EstadisticasFiltroQuery filtro)
    {
        if (filtro.Mes is < 1 or > 12)
        {
            return BadRequest(new { mensaje = "El parámetro 'mes' debe estar entre 1 y 12." });
        }

        if (filtro.FechaInicio.HasValue && filtro.FechaFin.HasValue && filtro.FechaInicio > filtro.FechaFin)
        {
            return BadRequest(new { mensaje = "La 'fechaInicio' no puede ser mayor que 'fechaFin'." });
        }

        var resultado = await _estadisticasService.ObtenerEstadisticasAsync(filtro);
        return Ok(resultado);
    }

    [HttpGet("categorias")]
    public async Task<ActionResult<IEnumerable<CategoriaCatalogoDto>>> ObtenerCategorias()
    {
        var categorias = await _estadisticasService.ObtenerCategoriasAsync();
        return Ok(categorias);
    }

    [HttpGet("registros")]
    public async Task<ActionResult<RegistrosPaginadosResponse>> ListarRegistros(
        [FromQuery] EstadisticasRegistrosQuery filtro,
        [FromQuery] int limite = 50,
        [FromQuery] int offset = 0)
    {
        if (filtro.Mes is < 1 or > 12)
        {
            return BadRequest(new { mensaje = "El parámetro 'mes' debe estar entre 1 y 12." });
        }

        if (filtro.FechaInicio.HasValue && filtro.FechaFin.HasValue && filtro.FechaInicio > filtro.FechaFin)
        {
            return BadRequest(new { mensaje = "La 'fechaInicio' no puede ser mayor que 'fechaFin'." });
        }

        if (filtro.NoCuadrilla.HasValue && filtro.NoCuadrilla.Value <= 0)
        {
            return BadRequest(new { mensaje = "El parámetro 'noCuadrilla' debe ser mayor o igual a 1." });
        }

        if (!string.IsNullOrWhiteSpace(filtro.Texto))
        {
            filtro.Texto = filtro.Texto.Trim();
            if (filtro.Texto.Length > MaxLongitudTexto)
            {
                return BadRequest(new { mensaje = $"El parámetro 'texto' no puede exceder {MaxLongitudTexto} caracteres." });
            }
        }
        else
        {
            filtro.Texto = null;
        }

        limite = Math.Clamp(limite, 1, 100);
        offset = Math.Max(0, offset);

        var resultado = await _estadisticasService.ListarRegistrosAsync(filtro, limite, offset);
        return Ok(resultado);
    }

    [HttpGet("exportar")]
    [EnableRateLimiting("reportes")]
    public async Task<IActionResult> ExportarCsv([FromQuery] EstadisticasRegistrosQuery filtro)
    {
        if (filtro.Mes is < 1 or > 12)
        {
            return BadRequest(new { mensaje = "El parámetro 'mes' debe estar entre 1 y 12." });
        }

        if (filtro.FechaInicio.HasValue && filtro.FechaFin.HasValue && filtro.FechaInicio > filtro.FechaFin)
        {
            return BadRequest(new { mensaje = "La 'fechaInicio' no puede ser mayor que 'fechaFin'." });
        }

        if (filtro.NoCuadrilla.HasValue && filtro.NoCuadrilla.Value <= 0)
        {
            return BadRequest(new { mensaje = "El parámetro 'noCuadrilla' debe ser mayor o igual a 1." });
        }

        if (!string.IsNullOrWhiteSpace(filtro.Texto))
        {
            filtro.Texto = filtro.Texto.Trim();
            if (filtro.Texto.Length > MaxLongitudTexto)
            {
                return BadRequest(new { mensaje = $"El parámetro 'texto' no puede exceder {MaxLongitudTexto} caracteres." });
            }
        }
        else
        {
            filtro.Texto = null;
        }

        var csvBytes = await _estadisticasService.ExportarRegistrosCsvAsync(filtro);
        var sufijo = ConstruirSufijoArchivo(filtro);
        return File(csvBytes, "text/csv; charset=utf-8", $"limpieza_urbana_{sufijo}.csv");
    }

    private static string ConstruirSufijoArchivo(EstadisticasRegistrosQuery filtro)
    {
        if (filtro.FechaInicio.HasValue && filtro.FechaFin.HasValue)
            return $"{filtro.FechaInicio.Value:yyyyMMdd}_{filtro.FechaFin.Value:yyyyMMdd}";
        if (filtro.Anio.HasValue && filtro.Mes.HasValue)
            return $"{filtro.Anio.Value:D4}-{filtro.Mes.Value:D2}";
        if (filtro.Anio.HasValue)
            return $"{filtro.Anio.Value:D4}";
        if (filtro.Mes.HasValue)
            return $"mes_{filtro.Mes.Value:D2}";
        return "historico";
    }
}
