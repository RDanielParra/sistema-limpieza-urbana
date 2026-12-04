using System.Security.Claims;
using LimpiezaUrbana.API.DTOs;
using LimpiezaUrbana.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LimpiezaUrbana.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Analista,Coordinador,Jefatura,Desarrollador")]
public sealed class EstadisticasController : ControllerBase
{
    private const int MaxLongitudTexto = 150;
    private const string ExcelContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private readonly IEstadisticasService _estadisticasService;
    private readonly IEstadisticasExcelService _excelService;
    private readonly IAnalistaScopeService _analistaScope;

    public EstadisticasController(
        IEstadisticasService estadisticasService,
        IEstadisticasExcelService excelService,
        IAnalistaScopeService analistaScope)
    {
        _estadisticasService = estadisticasService;
        _excelService = excelService;
        _analistaScope = analistaScope;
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

        var tieneDatosPosibles = await AplicarRestriccionesSiAnalistaAsync(filtro);
        if (!tieneDatosPosibles)
        {
            return Ok(new EstadisticasResponse());
        }

        var resultado = await _estadisticasService.ObtenerEstadisticasAsync(filtro);
        return Ok(resultado);
    }

    [HttpGet("categorias")]
    public async Task<ActionResult<IEnumerable<CategoriaCatalogoDto>>> ObtenerCategorias()
    {
        var categorias = await _estadisticasService.ObtenerCategoriasAsync();

        var scope = await ObtenerAlcanceSiAnalistaAsync();
        if (scope?.CategoriasPermitidasIds is { Length: > 0 } permitidas)
        {
            var set = permitidas.ToHashSet();
            categorias = categorias.Where(c => set.Contains(c.Id)).ToList();
        }

        return Ok(categorias);
    }

    [HttpGet("registros")]
    public async Task<ActionResult<RegistrosPaginadosResponse>> ListarRegistros(
        [FromQuery] EstadisticasRegistrosQuery filtro,
        [FromQuery] int limite = 50,
        [FromQuery] int offset = 0)
    {
        var errorValidacion = ValidarFiltroRegistros(filtro);
        if (errorValidacion is not null)
        {
            return BadRequest(new { mensaje = errorValidacion });
        }

        limite = Math.Clamp(limite, 1, 100);
        offset = Math.Max(0, offset);

        var tieneDatosPosibles = await AplicarRestriccionesSiAnalistaAsync(filtro);
        if (!tieneDatosPosibles)
        {
            return Ok(new RegistrosPaginadosResponse
            {
                Items = new List<RegistroOperativoConsultaDto>(),
                Total = 0,
                Limite = limite,
                Offset = offset,
                Totales = new TotalesAcumuladosDto()
            });
        }

        var resultado = await _estadisticasService.ListarRegistrosAsync(filtro, limite, offset);
        return Ok(resultado);
    }

    [HttpGet("exportar")]
    [EnableRateLimiting("reportes")]
    public async Task<IActionResult> ExportarCsv([FromQuery] EstadisticasRegistrosQuery filtro)
    {
        var errorValidacion = ValidarFiltroRegistros(filtro);
        if (errorValidacion is not null)
        {
            return BadRequest(new { mensaje = errorValidacion });
        }

        var tieneDatosPosibles = await AplicarRestriccionesSiAnalistaAsync(filtro);
        if (!tieneDatosPosibles)
        {
            filtro.CategoriaIds = [-1];
        }

        var csvBytes = await _estadisticasService.ExportarRegistrosCsvAsync(filtro);
        var sufijo = ConstruirSufijoArchivo(filtro);
        return File(csvBytes, "text/csv; charset=utf-8", $"limpieza_urbana_{sufijo}.csv");
    }

    [HttpGet("exportar/excel")]
    [EnableRateLimiting("reportes")]
    public async Task<IActionResult> ExportarResumenExcel(
        [FromQuery] EstadisticasFiltroQuery filtro,
        [FromQuery] string? metrica = "kg")
    {
        if (filtro.Mes is < 1 or > 12)
        {
            return BadRequest(new { mensaje = "El parámetro 'mes' debe estar entre 1 y 12." });
        }

        if (filtro.FechaInicio.HasValue && filtro.FechaFin.HasValue && filtro.FechaInicio > filtro.FechaFin)
        {
            return BadRequest(new { mensaje = "La 'fechaInicio' no puede ser mayor que 'fechaFin'." });
        }

        var tieneDatosPosibles = await AplicarRestriccionesSiAnalistaAsync(filtro);
        if (!tieneDatosPosibles)
        {
            filtro.CategoriaIds = [-1];
        }

        var bytes = await _excelService.GenerarExcelResumenAsync(filtro, metrica);
        var sufijo = ConstruirSufijoArchivo(filtro);
        return File(bytes, ExcelContentType, $"estadisticas_limpieza_{sufijo}.xlsx");
    }

    [HttpPost("exportar/comparativa-excel")]
    [EnableRateLimiting("reportes")]
    public async Task<IActionResult> ExportarComparativaExcel([FromBody] ComparativaExcelRequest request)
    {
        if (request.FiltroA.Mes is < 1 or > 12 || request.FiltroB.Mes is < 1 or > 12)
        {
            return BadRequest(new { mensaje = "El parámetro 'mes' debe estar entre 1 y 12." });
        }

        if ((request.FiltroA.FechaInicio.HasValue && request.FiltroA.FechaFin.HasValue && request.FiltroA.FechaInicio > request.FiltroA.FechaFin) ||
            (request.FiltroB.FechaInicio.HasValue && request.FiltroB.FechaFin.HasValue && request.FiltroB.FechaInicio > request.FiltroB.FechaFin))
        {
            return BadRequest(new { mensaje = "La 'fechaInicio' no puede ser mayor que 'fechaFin'." });
        }

        if (!await AplicarRestriccionesSiAnalistaAsync(request.FiltroA))
        {
            request.FiltroA.CategoriaIds = [-1];
        }

        if (!await AplicarRestriccionesSiAnalistaAsync(request.FiltroB))
        {
            request.FiltroB.CategoriaIds = [-1];
        }

        var bytes = await _excelService.GenerarExcelComparativaAsync(request);
        var sufijo = $"{ConstruirSufijoArchivo(request.FiltroA)}_vs_{ConstruirSufijoArchivo(request.FiltroB)}";
        return File(bytes, ExcelContentType, $"comparativa_limpieza_{sufijo}.xlsx");
    }

    [HttpGet("exportar/buscador-excel")]
    [EnableRateLimiting("reportes")]
    public async Task<IActionResult> ExportarBuscadorExcel([FromQuery] EstadisticasRegistrosQuery filtro)
    {
        var errorValidacion = ValidarFiltroRegistros(filtro);
        if (errorValidacion is not null)
        {
            return BadRequest(new { mensaje = errorValidacion });
        }

        if (!await AplicarRestriccionesSiAnalistaAsync(filtro))
        {
            filtro.CategoriaIds = [-1];
        }

        var bytes = await _excelService.GenerarExcelBuscadorAsync(filtro);
        var sufijo = ConstruirSufijoArchivo(filtro);
        return File(bytes, ExcelContentType, $"busqueda_limpieza_{sufijo}.xlsx");
    }

    private async Task<AnalistaScope?> ObtenerAlcanceSiAnalistaAsync()
    {
        if (!User.IsInRole("Analista"))
            return null;

        var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(idClaim, out var userId))
            return null;

        return await _analistaScope.ObtenerAlcanceAsync(userId);
    }

    private async Task<bool> AplicarRestriccionesSiAnalistaAsync(EstadisticasFiltroQuery filtro)
    {
        var scope = await ObtenerAlcanceSiAnalistaAsync();
        if (scope is null || !scope.TieneRestricciones)
            return true;

        return AnalistaScopeService.AplicarRestriccionesFiltro(filtro, scope);
    }

    private static string? ValidarFiltroRegistros(EstadisticasRegistrosQuery filtro)
    {
        if (filtro.Mes is < 1 or > 12)
            return "El parámetro 'mes' debe estar entre 1 y 12.";

        if (filtro.FechaInicio.HasValue && filtro.FechaFin.HasValue && filtro.FechaInicio > filtro.FechaFin)
            return "La 'fechaInicio' no puede ser mayor que 'fechaFin'.";

        if (filtro.NoCuadrilla.HasValue && filtro.NoCuadrilla.Value <= 0)
            return "El parámetro 'noCuadrilla' debe ser mayor o igual a 1.";

        if (!string.IsNullOrWhiteSpace(filtro.Texto))
        {
            filtro.Texto = filtro.Texto.Trim();
            if (filtro.Texto.Length > MaxLongitudTexto)
                return $"El parámetro 'texto' no puede exceder {MaxLongitudTexto} caracteres.";
        }
        else
        {
            filtro.Texto = null;
        }

        return null;
    }

    private static string ConstruirSufijoArchivo(EstadisticasFiltroQuery filtro)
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
