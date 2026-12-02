using System.Globalization;
using LimpiezaUrbana.API.DTOs;
using NPOI.OpenXmlFormats.Dml;
using NPOI.SS.UserModel;
using NPOI.SS.Util;
using NPOI.XDDF.UserModel;
using NPOI.XDDF.UserModel.Chart;
using NPOI.XSSF.UserModel;

namespace LimpiezaUrbana.API.Services;

public interface IEstadisticasExcelService
{
    Task<byte[]> GenerarExcelResumenAsync(EstadisticasFiltroQuery filtro, string? metrica = "kg");
    Task<byte[]> GenerarExcelComparativaAsync(ComparativaExcelRequest request);
    Task<byte[]> GenerarExcelBuscadorAsync(EstadisticasRegistrosQuery filtro);
}

public sealed class EstadisticasExcelService : IEstadisticasExcelService
{
    private static readonly byte[] ColorGuindo = [0x72, 0x1B, 0x3A];
    private static readonly byte[] ColorGuindoOscuro = [0x3D, 0x0C, 0x1E];
    private static readonly byte[] ColorGuindoSuave = [0xF9, 0xEC, 0xF1];
    private static readonly byte[] ColorDorado = [0xC8, 0x9E, 0x4F];
    private static readonly byte[] ColorDoradoSuave = [0xFA, 0xF3, 0xE4];
    private static readonly byte[] ColorGrisSuave = [0xF4, 0xF5, 0xF7];
    private static readonly byte[] ColorBorde = [0xD5, 0xD7, 0xDD];
    private static readonly byte[] ColorTextoOscuro = [0x23, 0x24, 0x28];
    private static readonly byte[] ColorBlanco = [0xFF, 0xFF, 0xFF];

    private static readonly string[] MesesCortos =
        ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

    private static readonly string[] MesesLargos =
        ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

    private static readonly string[] DiasSemana =
        ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

    private readonly IEstadisticasService _estadisticasService;

    public EstadisticasExcelService(IEstadisticasService estadisticasService)
    {
        _estadisticasService = estadisticasService;
    }

    public async Task<byte[]> GenerarExcelResumenAsync(EstadisticasFiltroQuery filtro, string? metrica = "kg")
    {
        var metricaInfo = ResolverMetrica(metrica);

        var registrosFiltro = new EstadisticasRegistrosQuery
        {
            FechaInicio = filtro.FechaInicio,
            FechaFin = filtro.FechaFin,
            Mes = filtro.Mes,
            Anio = filtro.Anio,
            CategoriaIds = filtro.CategoriaIds
        };

        var estadisticas = await _estadisticasService.ObtenerEstadisticasAsync(filtro);
        var registros = await _estadisticasService.ObtenerRegistrosParaExportarAsync(registrosFiltro);

        using var wb = new XSSFWorkbook();
        var styles = new ExcelStyles(wb);
        var periodoTexto = DescribirFiltro(filtro);
        var generadoTexto = $"Generado el {DateTime.Now:dd/MM/yyyy HH:mm} · Métrica enfocada: {metricaInfo.Label} ({metricaInfo.Unidad})";

        // ============================================================
        // HOJA 1: Resumen y Gráficas
        // ============================================================
        var shResumen = (XSSFSheet)wb.CreateSheet("Resumen y Gráficas");
        shResumen.DisplayGridlines = true;
        ConfigurarAnchos(shResumen, [26, 16, 15, 15, 15, 17, 3, 14, 14, 14, 14, 14, 14, 14]);

        EscribirBanner(shResumen, styles, 13,
            "REPORTE DE ESTADÍSTICAS OPERATIVAS — LIMPIEZA URBANA",
            $"Periodo: {periodoTexto}   |   {generadoTexto}");

        // Bloque KPIs (filas 3..9, 0-based)
        var rowIdx = 3;
        EscribirTituloSeccion(shResumen, styles, rowIdx++, 5, "INDICADORES ACUMULADOS DEL PERIODO");
        EscribirEncabezados(shResumen, styles, rowIdx++, ["Indicador", "Total", "Unidad"]);

        var kpis = new (string Nombre, double Valor, string Unidad, bool EsEntero)[]
        {
            ("Actividades realizadas", estadisticas.Totales.TotalRegistros, "act.", true),
            ("Barrido lineal", (double)estadisticas.Totales.Ml, "ml", false),
            ("Superficie atendida", (double)estadisticas.Totales.M2, "m²", false),
            ("Volumen retirado", (double)estadisticas.Totales.M3, "m³", false),
            ("Peso recolectado", (double)estadisticas.Totales.Kg, "kg", false)
        };

        for (int i = 0; i < kpis.Length; i++)
        {
            var r = shResumen.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            CrearCeldaTexto(r, 0, kpis[i].Nombre, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, kpis[i].Valor, kpis[i].EsEntero
                ? (alt ? styles.EnteroAlt : styles.Entero)
                : (alt ? styles.DecimalAlt : styles.Decimal));
            CrearCeldaTexto(r, 2, kpis[i].Unidad, alt ? styles.TextoCentroAlt : styles.TextoCentro);
        }

        rowIdx++;

        // Bloque Categorías
        var catSectionStart = rowIdx;
        EscribirTituloSeccion(shResumen, styles, rowIdx++, 5, "DESGLOSE POR CATEGORÍA");
        EscribirEncabezados(shResumen, styles, rowIdx++, ["Categoría", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)"]);

        var categoriasOrdenadas = estadisticas.PorCategoria
            .OrderByDescending(c => ObtenerValorMetrica(c, metricaInfo.Key))
            .ToList();

        var catDataStart = rowIdx;
        for (int i = 0; i < categoriasOrdenadas.Count; i++)
        {
            var cat = categoriasOrdenadas[i];
            var r = shResumen.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            CrearCeldaTexto(r, 0, cat.Categoria, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, cat.TotalRegistros, alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaNumero(r, 2, (double)cat.Ml, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 3, (double)cat.M2, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 4, (double)cat.M3, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 5, (double)cat.Kg, alt ? styles.DecimalAlt : styles.Decimal);
        }

        var catDataEnd = rowIdx - 1;
        if (categoriasOrdenadas.Count > 0)
        {
            var rTot = shResumen.CreateRow(rowIdx++);
            CrearCeldaTexto(rTot, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTot, 1, $"SUM(B{catDataStart + 1}:B{catDataEnd + 1})", styles.TotalEntero);
            CrearCeldaFormula(rTot, 2, $"SUM(C{catDataStart + 1}:C{catDataEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 3, $"SUM(D{catDataStart + 1}:D{catDataEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 4, $"SUM(E{catDataStart + 1}:E{catDataEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 5, $"SUM(F{catDataStart + 1}:F{catDataEnd + 1})", styles.TotalDecimal);

            AgregarGraficaBarras(
                shResumen,
                titulo: $"Desglose por Categoría ({metricaInfo.Label} - {metricaInfo.Unidad})",
                serieTitulo: $"{metricaInfo.Label} ({metricaInfo.Unidad})",
                col1: 7, row1: 3, col2: 14, row2: 19,
                catStartRow: catDataStart, catEndRow: catDataEnd, catCol: 0,
                valStartRow: catDataStart, valEndRow: catDataEnd, valCol: metricaInfo.ColIndexResumen,
                horizontal: false,
                colorRgb: ColorGuindo);
        }

        rowIdx++;

        // Bloque Acciones en sitio
        EscribirTituloSeccion(shResumen, styles, rowIdx++, 5, "ACCIONES REALIZADAS EN SITIO (FRECUENCIA)");
        EscribirEncabezados(shResumen, styles, rowIdx++, ["Clave", "Acción en sitio", "Registros", "% Presencia"]);

        var actividadesOrdenadas = estadisticas.PorActividad
            .OrderByDescending(a => a.TotalRegistros)
            .ToList();

        var actDataStart = rowIdx;
        for (int i = 0; i < actividadesOrdenadas.Count; i++)
        {
            var act = actividadesOrdenadas[i];
            var r = shResumen.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            var pct = estadisticas.Totales.TotalRegistros > 0
                ? (double)act.TotalRegistros / estadisticas.Totales.TotalRegistros
                : 0d;

            CrearCeldaTexto(r, 0, act.Clave, alt ? styles.TextoCentroAlt : styles.TextoCentro);
            CrearCeldaTexto(r, 1, act.Actividad, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 2, act.TotalRegistros, alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaNumero(r, 3, pct, alt ? styles.PorcentajeAlt : styles.Porcentaje);
        }

        var actDataEnd = rowIdx - 1;
        if (actividadesOrdenadas.Count > 0)
        {
            var chartRowStart = Math.Max(20, catSectionStart + 10);
            AgregarGraficaBarras(
                shResumen,
                titulo: "Frecuencia de Acciones en Sitio",
                serieTitulo: "Registros con acción",
                col1: 7, row1: chartRowStart, col2: 14, row2: chartRowStart + 16,
                catStartRow: actDataStart, catEndRow: actDataEnd, catCol: 1,
                valStartRow: actDataStart, valEndRow: actDataEnd, valCol: 2,
                horizontal: true,
                colorRgb: ColorDorado);
        }

        shResumen.ForceFormulaRecalculation = true;

        // ============================================================
        // HOJA 2: Evolución Temporal
        // ============================================================
        var shEvol = (XSSFSheet)wb.CreateSheet("Evolución Temporal");
        shEvol.DisplayGridlines = true;
        ConfigurarAnchos(shEvol, [18, 14, 15, 15, 15, 17, 3, 14, 14, 14, 14, 14, 14, 14]);

        EscribirBanner(shEvol, styles, 13,
            "EVOLUCIÓN TEMPORAL DE INDICADORES",
            $"Periodo: {periodoTexto}   |   Métrica graficada: {metricaInfo.Label} ({metricaInfo.Unidad})");

        var evolRow = 3;
        var nextChartRow = 3;

        if (estadisticas.SeriesPorMes.Count > 0)
        {
            EscribirTituloSeccion(shEvol, styles, evolRow++, 5, "SERIE MENSUAL");
            EscribirEncabezados(shEvol, styles, evolRow++, ["Periodo", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)"]);

            var mesStart = evolRow;
            var mesesOrdenados = estadisticas.SeriesPorMes
                .OrderBy(m => m.Anio)
                .ThenBy(m => m.Mes)
                .ToList();

            for (int i = 0; i < mesesOrdenados.Count; i++)
            {
                var m = mesesOrdenados[i];
                var r = shEvol.CreateRow(evolRow++);
                var alt = i % 2 == 1;
                var labelMes = m.Mes is >= 1 and <= 12
                    ? $"{MesesCortos[m.Mes - 1]} {m.Anio}"
                    : m.Periodo;
                CrearCeldaTexto(r, 0, labelMes, alt ? styles.TextoAlt : styles.Texto);
                CrearCeldaNumero(r, 1, m.TotalRegistros, alt ? styles.EnteroAlt : styles.Entero);
                CrearCeldaNumero(r, 2, (double)m.Ml, alt ? styles.DecimalAlt : styles.Decimal);
                CrearCeldaNumero(r, 3, (double)m.M2, alt ? styles.DecimalAlt : styles.Decimal);
                CrearCeldaNumero(r, 4, (double)m.M3, alt ? styles.DecimalAlt : styles.Decimal);
                CrearCeldaNumero(r, 5, (double)m.Kg, alt ? styles.DecimalAlt : styles.Decimal);
            }

            var mesEnd = evolRow - 1;
            var rTotMes = shEvol.CreateRow(evolRow++);
            CrearCeldaTexto(rTotMes, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTotMes, 1, $"SUM(B{mesStart + 1}:B{mesEnd + 1})", styles.TotalEntero);
            CrearCeldaFormula(rTotMes, 2, $"SUM(C{mesStart + 1}:C{mesEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotMes, 3, $"SUM(D{mesStart + 1}:D{mesEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotMes, 4, $"SUM(E{mesStart + 1}:E{mesEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotMes, 5, $"SUM(F{mesStart + 1}:F{mesEnd + 1})", styles.TotalDecimal);

            AgregarGraficaBarras(
                shEvol,
                titulo: $"Evolución Mensual — {metricaInfo.Label} ({metricaInfo.Unidad})",
                serieTitulo: $"{metricaInfo.Label} ({metricaInfo.Unidad})",
                col1: 7, row1: nextChartRow, col2: 14, row2: nextChartRow + 16,
                catStartRow: mesStart, catEndRow: mesEnd, catCol: 0,
                valStartRow: mesStart, valEndRow: mesEnd, valCol: metricaInfo.ColIndexResumen,
                horizontal: false,
                colorRgb: ColorGuindo);

            nextChartRow += 18;
            evolRow++;
        }

        if (estadisticas.SeriesPorFecha.Count > 0)
        {
            EscribirTituloSeccion(shEvol, styles, evolRow++, 5, "SERIE DIARIA");
            EscribirEncabezados(shEvol, styles, evolRow++, ["Fecha", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)"]);

            var diaStart = evolRow;
            var diasOrdenados = estadisticas.SeriesPorFecha.OrderBy(d => d.Fecha).ToList();

            for (int i = 0; i < diasOrdenados.Count; i++)
            {
                var d = diasOrdenados[i];
                var r = shEvol.CreateRow(evolRow++);
                var alt = i % 2 == 1;
                CrearCeldaTexto(r, 0, d.Fecha.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), alt ? styles.TextoCentroAlt : styles.TextoCentro);
                CrearCeldaNumero(r, 1, d.TotalRegistros, alt ? styles.EnteroAlt : styles.Entero);
                CrearCeldaNumero(r, 2, (double)d.Ml, alt ? styles.DecimalAlt : styles.Decimal);
                CrearCeldaNumero(r, 3, (double)d.M2, alt ? styles.DecimalAlt : styles.Decimal);
                CrearCeldaNumero(r, 4, (double)d.M3, alt ? styles.DecimalAlt : styles.Decimal);
                CrearCeldaNumero(r, 5, (double)d.Kg, alt ? styles.DecimalAlt : styles.Decimal);
            }

            var diaEnd = evolRow - 1;
            var rTotDia = shEvol.CreateRow(evolRow++);
            CrearCeldaTexto(rTotDia, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTotDia, 1, $"SUM(B{diaStart + 1}:B{diaEnd + 1})", styles.TotalEntero);
            CrearCeldaFormula(rTotDia, 2, $"SUM(C{diaStart + 1}:C{diaEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotDia, 3, $"SUM(D{diaStart + 1}:D{diaEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotDia, 4, $"SUM(E{diaStart + 1}:E{diaEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotDia, 5, $"SUM(F{diaStart + 1}:F{diaEnd + 1})", styles.TotalDecimal);

            AgregarGraficaLineas(
                shEvol,
                titulo: $"Evolución Diaria — {metricaInfo.Label} ({metricaInfo.Unidad})",
                serieTitulo: $"{metricaInfo.Label} ({metricaInfo.Unidad})",
                col1: 7, row1: nextChartRow, col2: 14, row2: nextChartRow + 16,
                catStartRow: diaStart, catEndRow: diaEnd, catCol: 0,
                valStartRow: diaStart, valEndRow: diaEnd, valCol: metricaInfo.ColIndexResumen,
                colorRgb: ColorDorado);
        }

        shEvol.ForceFormulaRecalculation = true;

        // ============================================================
        // HOJA 3: Detalle de Registros
        // ============================================================
        EscribirHojaRegistros(wb, styles, "Detalle de Registros",
            "DETALLE DE REGISTROS OPERATIVOS",
            $"Periodo: {periodoTexto}   |   Total exportado: {registros.Count:N0} registros",
            registros);

        wb.SetForceFormulaRecalculation(true);
        return GuardarLibroEnMemoria(wb);
    }

    public async Task<byte[]> GenerarExcelComparativaAsync(ComparativaExcelRequest request)
    {
        var metricaInfo = ResolverMetrica(request.Metrica);
        var etiquetaA = string.IsNullOrWhiteSpace(request.EtiquetaA) ? "Periodo A" : request.EtiquetaA.Trim();
        var etiquetaB = string.IsNullOrWhiteSpace(request.EtiquetaB) ? "Periodo B" : request.EtiquetaB.Trim();
        var tipo = (request.Tipo ?? "mes").Trim().ToLowerInvariant();

        var resA = await _estadisticasService.ObtenerEstadisticasAsync(request.FiltroA);
        var resB = await _estadisticasService.ObtenerEstadisticasAsync(request.FiltroB);

        using var wb = new XSSFWorkbook();
        var styles = new ExcelStyles(wb);
        var generadoTexto = $"Generado el {DateTime.Now:dd/MM/yyyy HH:mm} · Métrica principal: {metricaInfo.Label} ({metricaInfo.Unidad})";

        // ============================================================
        // HOJA 1: Comparativa y Gráficas
        // ============================================================
        var shComp = (XSSFSheet)wb.CreateSheet("Comparativa y Gráficas");
        shComp.DisplayGridlines = true;
        ConfigurarAnchos(shComp, [26, 18, 18, 16, 14, 3, 14, 14, 14, 14, 14, 14, 14, 14]);

        EscribirBanner(shComp, styles, 13,
            $"COMPARATIVA DE PERIODOS: {etiquetaA.ToUpperInvariant()} vs {etiquetaB.ToUpperInvariant()}",
            generadoTexto);

        var rowIdx = 3;
        EscribirTituloSeccion(shComp, styles, rowIdx++, 4, "RESUMEN DE INDICADORES CLAVE");
        EscribirEncabezados(shComp, styles, rowIdx++, ["Indicador", etiquetaA, etiquetaB, "Diferencia", "Variación %"]);

        var kpisComp = new (string Nombre, double ValA, double ValB, bool EsEntero)[]
        {
            ("Actividades realizadas", resA.Totales.TotalRegistros, resB.Totales.TotalRegistros, true),
            ("Barrido lineal (ml)", (double)resA.Totales.Ml, (double)resB.Totales.Ml, false),
            ("Superficie atendida (m²)", (double)resA.Totales.M2, (double)resB.Totales.M2, false),
            ("Volumen retirado (m³)", (double)resA.Totales.M3, (double)resB.Totales.M3, false),
            ("Peso recolectado (kg)", (double)resA.Totales.Kg, (double)resB.Totales.Kg, false)
        };

        for (int i = 0; i < kpisComp.Length; i++)
        {
            var excelRow = rowIdx + 1;
            var r = shComp.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            var numStyle = kpisComp[i].EsEntero
                ? (alt ? styles.EnteroAlt : styles.Entero)
                : (alt ? styles.DecimalAlt : styles.Decimal);

            CrearCeldaTexto(r, 0, kpisComp[i].Nombre, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, kpisComp[i].ValA, numStyle);
            CrearCeldaNumero(r, 2, kpisComp[i].ValB, numStyle);
            CrearCeldaFormula(r, 3, $"B{excelRow}-C{excelRow}", numStyle);
            CrearCeldaFormula(r, 4, $"IF(C{excelRow}=0,0,(B{excelRow}-C{excelRow})/ABS(C{excelRow}))", alt ? styles.PorcentajeVariacionAlt : styles.PorcentajeVariacion);
        }

        rowIdx++;

        // Comparativa por Categoría
        EscribirTituloSeccion(shComp, styles, rowIdx++, 4, $"COMPARATIVA POR CATEGORÍA ({metricaInfo.Label.ToUpperInvariant()} - {metricaInfo.Unidad})");
        EscribirEncabezados(shComp, styles, rowIdx++, ["Categoría", etiquetaA, etiquetaB, "Diferencia", "Variación %"]);

        var mapCatA = resA.PorCategoria.ToDictionary(c => c.Categoria, c => ObtenerValorMetrica(c, metricaInfo.Key), StringComparer.OrdinalIgnoreCase);
        var mapCatB = resB.PorCategoria.ToDictionary(c => c.Categoria, c => ObtenerValorMetrica(c, metricaInfo.Key), StringComparer.OrdinalIgnoreCase);
        var categoriasUnion = mapCatA.Keys.Union(mapCatB.Keys, StringComparer.OrdinalIgnoreCase)
            .Select(nombre => new
            {
                Nombre = nombre,
                ValA = mapCatA.GetValueOrDefault(nombre),
                ValB = mapCatB.GetValueOrDefault(nombre)
            })
            .Where(x => x.ValA > 0 || x.ValB > 0)
            .OrderByDescending(x => x.ValA + x.ValB)
            .ToList();

        var catStart = rowIdx;
        for (int i = 0; i < categoriasUnion.Count; i++)
        {
            var item = categoriasUnion[i];
            var excelRow = rowIdx + 1;
            var r = shComp.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            var numStyle = metricaInfo.EsEntero
                ? (alt ? styles.EnteroAlt : styles.Entero)
                : (alt ? styles.DecimalAlt : styles.Decimal);

            CrearCeldaTexto(r, 0, item.Nombre, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, item.ValA, numStyle);
            CrearCeldaNumero(r, 2, item.ValB, numStyle);
            CrearCeldaFormula(r, 3, $"B{excelRow}-C{excelRow}", numStyle);
            CrearCeldaFormula(r, 4, $"IF(C{excelRow}=0,0,(B{excelRow}-C{excelRow})/ABS(C{excelRow}))", alt ? styles.PorcentajeVariacionAlt : styles.PorcentajeVariacion);
        }

        var catEnd = rowIdx - 1;
        if (categoriasUnion.Count > 0)
        {
            var rTot = shComp.CreateRow(rowIdx++);
            var totExcelRow = rowIdx;
            var totStyle = metricaInfo.EsEntero ? styles.TotalEntero : styles.TotalDecimal;
            CrearCeldaTexto(rTot, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTot, 1, $"SUM(B{catStart + 1}:B{catEnd + 1})", totStyle);
            CrearCeldaFormula(rTot, 2, $"SUM(C{catStart + 1}:C{catEnd + 1})", totStyle);
            CrearCeldaFormula(rTot, 3, $"B{totExcelRow}-C{totExcelRow}", totStyle);
            CrearCeldaFormula(rTot, 4, $"IF(C{totExcelRow}=0,0,(B{totExcelRow}-C{totExcelRow})/ABS(C{totExcelRow}))", styles.TotalPorcentaje);

            AgregarGraficaComparativa(
                shComp,
                titulo: $"Categorías: {etiquetaA} vs {etiquetaB} ({metricaInfo.Unidad})",
                serieTituloA: etiquetaA,
                serieTituloB: etiquetaB,
                col1: 6, row1: 3, col2: 14, row2: 19,
                catStartRow: catStart, catEndRow: catEnd, catCol: 0,
                valColA: 1, valColB: 2,
                horizontal: false);
        }

        rowIdx++;

        // Comparativa de Acciones en sitio
        EscribirTituloSeccion(shComp, styles, rowIdx++, 4, "COMPARATIVA DE ACCIONES EN SITIO (FRECUENCIA)");
        EscribirEncabezados(shComp, styles, rowIdx++, ["Acción en sitio", etiquetaA, etiquetaB, "Diferencia", "Variación %"]);

        var mapActA = resA.PorActividad.ToDictionary(a => a.Clave, a => (a.Actividad, (double)a.TotalRegistros), StringComparer.OrdinalIgnoreCase);
        var mapActB = resB.PorActividad.ToDictionary(a => a.Clave, a => (a.Actividad, (double)a.TotalRegistros), StringComparer.OrdinalIgnoreCase);
        var accionesUnion = mapActA.Keys.Union(mapActB.Keys, StringComparer.OrdinalIgnoreCase)
            .Select(clave => new
            {
                Label = $"{clave} — {(mapActA.TryGetValue(clave, out var a) ? a.Actividad : mapActB[clave].Actividad)}",
                ValA = mapActA.TryGetValue(clave, out var va) ? va.Item2 : 0d,
                ValB = mapActB.TryGetValue(clave, out var vb) ? vb.Item2 : 0d
            })
            .Where(x => x.ValA > 0 || x.ValB > 0)
            .OrderByDescending(x => x.ValA + x.ValB)
            .ToList();

        var actStart = rowIdx;
        for (int i = 0; i < accionesUnion.Count; i++)
        {
            var item = accionesUnion[i];
            var excelRow = rowIdx + 1;
            var r = shComp.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            CrearCeldaTexto(r, 0, item.Label, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, item.ValA, alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaNumero(r, 2, item.ValB, alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaFormula(r, 3, $"B{excelRow}-C{excelRow}", alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaFormula(r, 4, $"IF(C{excelRow}=0,0,(B{excelRow}-C{excelRow})/ABS(C{excelRow}))", alt ? styles.PorcentajeVariacionAlt : styles.PorcentajeVariacion);
        }

        var actEnd = rowIdx - 1;
        if (accionesUnion.Count > 0)
        {
            AgregarGraficaComparativa(
                shComp,
                titulo: $"Acciones en Sitio: {etiquetaA} vs {etiquetaB}",
                serieTituloA: etiquetaA,
                serieTituloB: etiquetaB,
                col1: 6, row1: 21, col2: 14, row2: 38,
                catStartRow: actStart, catEndRow: actEnd, catCol: 0,
                valColA: 1, valColB: 2,
                horizontal: true);
        }

        shComp.ForceFormulaRecalculation = true;

        // ============================================================
        // HOJA 2: Evolución Comparada (subperiodos lado a lado)
        // ============================================================
        var shSub = (XSSFSheet)wb.CreateSheet("Evolución Comparada");
        shSub.DisplayGridlines = true;
        ConfigurarAnchos(shSub, [20, 18, 18, 16, 14, 3, 14, 14, 14, 14, 14, 14, 14, 14]);

        var subTitulo = tipo switch
        {
            "anio" => "COMPARATIVA MES POR MES",
            "semana" => "COMPARATIVA DÍA POR DÍA (LUNES A DOMINGO)",
            _ => "COMPARATIVA POR SEMANA DEL MES"
        };

        EscribirBanner(shSub, styles, 13,
            $"{subTitulo} — {etiquetaA.ToUpperInvariant()} vs {etiquetaB.ToUpperInvariant()}",
            generadoTexto);

        var subRows = ConstruirSubperiodosComparativos(tipo, resA, resB, metricaInfo.Key);
        var subRowIdx = 3;
        EscribirTituloSeccion(shSub, styles, subRowIdx++, 4, $"{subTitulo} ({metricaInfo.Label} - {metricaInfo.Unidad})");
        EscribirEncabezados(shSub, styles, subRowIdx++, ["Subperiodo", etiquetaA, etiquetaB, "Diferencia", "Variación %"]);

        var subDataStart = subRowIdx;
        for (int i = 0; i < subRows.Count; i++)
        {
            var item = subRows[i];
            var excelRow = subRowIdx + 1;
            var r = shSub.CreateRow(subRowIdx++);
            var alt = i % 2 == 1;
            var numStyle = metricaInfo.EsEntero
                ? (alt ? styles.EnteroAlt : styles.Entero)
                : (alt ? styles.DecimalAlt : styles.Decimal);

            CrearCeldaTexto(r, 0, item.Label, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, item.ValA, numStyle);
            CrearCeldaNumero(r, 2, item.ValB, numStyle);
            CrearCeldaFormula(r, 3, $"B{excelRow}-C{excelRow}", numStyle);
            CrearCeldaFormula(r, 4, $"IF(C{excelRow}=0,0,(B{excelRow}-C{excelRow})/ABS(C{excelRow}))", alt ? styles.PorcentajeVariacionAlt : styles.PorcentajeVariacion);
        }

        var subDataEnd = subRowIdx - 1;
        if (subRows.Count > 0)
        {
            var rTotSub = shSub.CreateRow(subRowIdx++);
            var totRowNum = subRowIdx;
            var totStyle = metricaInfo.EsEntero ? styles.TotalEntero : styles.TotalDecimal;
            CrearCeldaTexto(rTotSub, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTotSub, 1, $"SUM(B{subDataStart + 1}:B{subDataEnd + 1})", totStyle);
            CrearCeldaFormula(rTotSub, 2, $"SUM(C{subDataStart + 1}:C{subDataEnd + 1})", totStyle);
            CrearCeldaFormula(rTotSub, 3, $"B{totRowNum}-C{totRowNum}", totStyle);
            CrearCeldaFormula(rTotSub, 4, $"IF(C{totRowNum}=0,0,(B{totRowNum}-C{totRowNum})/ABS(C{totRowNum}))", styles.TotalPorcentaje);

            AgregarGraficaComparativa(
                shSub,
                titulo: $"{subTitulo} ({metricaInfo.Label} - {metricaInfo.Unidad})",
                serieTituloA: etiquetaA,
                serieTituloB: etiquetaB,
                col1: 6, row1: 3, col2: 14, row2: 22,
                catStartRow: subDataStart, catEndRow: subDataEnd, catCol: 0,
                valColA: 1, valColB: 2,
                horizontal: false);
        }

        shSub.ForceFormulaRecalculation = true;
        wb.SetForceFormulaRecalculation(true);
        return GuardarLibroEnMemoria(wb);
    }

    public async Task<byte[]> GenerarExcelBuscadorAsync(EstadisticasRegistrosQuery filtro)
    {
        var registros = await _estadisticasService.ObtenerRegistrosParaExportarAsync(filtro);

        using var wb = new XSSFWorkbook();
        var styles = new ExcelStyles(wb);
        var criteriosTexto = DescribirFiltroBusqueda(filtro);

        // ============================================================
        // HOJA 1: Resumen Búsqueda
        // ============================================================
        var shRes = (XSSFSheet)wb.CreateSheet("Resumen Búsqueda");
        shRes.DisplayGridlines = true;
        ConfigurarAnchos(shRes, [26, 15, 15, 15, 15, 17, 3, 14, 14, 14, 14, 14, 14, 14]);

        EscribirBanner(shRes, styles, 13,
            "REPORTE DE BÚSQUEDA — UBICACIONES, FOLIOS Y SOLICITUDES",
            $"Criterios: {criteriosTexto}   |   Generado el {DateTime.Now:dd/MM/yyyy HH:mm}");

        var totalMl = registros.Sum(r => (double)r.Ml);
        var totalM2 = registros.Sum(r => (double)r.M2);
        var totalM3 = registros.Sum(r => (double)r.M3);
        var totalKg = registros.Sum(r => (double)r.Kg);

        var rowIdx = 3;
        EscribirTituloSeccion(shRes, styles, rowIdx++, 5, "TOTALES DE RESULTADOS ENCONTRADOS");
        EscribirEncabezados(shRes, styles, rowIdx++, ["Indicador", "Total", "Unidad"]);

        var kpis = new (string Nombre, double Valor, string Unidad, bool EsEntero)[]
        {
            ("Actividades encontradas", registros.Count, "act.", true),
            ("Barrido lineal", totalMl, "ml", false),
            ("Superficie atendida", totalM2, "m²", false),
            ("Volumen retirado", totalM3, "m³", false),
            ("Peso recolectado", totalKg, "kg", false)
        };

        for (int i = 0; i < kpis.Length; i++)
        {
            var r = shRes.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            CrearCeldaTexto(r, 0, kpis[i].Nombre, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, kpis[i].Valor, kpis[i].EsEntero
                ? (alt ? styles.EnteroAlt : styles.Entero)
                : (alt ? styles.DecimalAlt : styles.Decimal));
            CrearCeldaTexto(r, 2, kpis[i].Unidad, alt ? styles.TextoCentroAlt : styles.TextoCentro);
        }

        rowIdx++;

        // Por Categoría
        var porCat = registros
            .GroupBy(r => string.IsNullOrWhiteSpace(r.Categoria) ? "Otros" : r.Categoria)
            .Select(g => new
            {
                Categoria = g.Key,
                Total = g.Count(),
                Ml = g.Sum(x => (double)x.Ml),
                M2 = g.Sum(x => (double)x.M2),
                M3 = g.Sum(x => (double)x.M3),
                Kg = g.Sum(x => (double)x.Kg)
            })
            .OrderByDescending(x => x.Kg)
            .ThenByDescending(x => x.Total)
            .ToList();

        EscribirTituloSeccion(shRes, styles, rowIdx++, 5, "DESGLOSE POR CATEGORÍA");
        EscribirEncabezados(shRes, styles, rowIdx++, ["Categoría", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)"]);

        var catStart = rowIdx;
        for (int i = 0; i < porCat.Count; i++)
        {
            var c = porCat[i];
            var r = shRes.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            CrearCeldaTexto(r, 0, c.Categoria, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, c.Total, alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaNumero(r, 2, c.Ml, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 3, c.M2, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 4, c.M3, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 5, c.Kg, alt ? styles.DecimalAlt : styles.Decimal);
        }

        var catEnd = rowIdx - 1;
        if (porCat.Count > 0)
        {
            var rTot = shRes.CreateRow(rowIdx++);
            CrearCeldaTexto(rTot, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTot, 1, $"SUM(B{catStart + 1}:B{catEnd + 1})", styles.TotalEntero);
            CrearCeldaFormula(rTot, 2, $"SUM(C{catStart + 1}:C{catEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 3, $"SUM(D{catStart + 1}:D{catEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 4, $"SUM(E{catStart + 1}:E{catEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 5, $"SUM(F{catStart + 1}:F{catEnd + 1})", styles.TotalDecimal);

            AgregarGraficaBarras(
                shRes,
                titulo: "Actividades Encontradas por Categoría",
                serieTitulo: "Actividades",
                col1: 7, row1: 3, col2: 14, row2: 18,
                catStartRow: catStart, catEndRow: catEnd, catCol: 0,
                valStartRow: catStart, valEndRow: catEnd, valCol: 1,
                horizontal: false,
                colorRgb: ColorGuindo);
        }

        rowIdx++;

        // Por Cuadrilla
        var porCuadrilla = registros
            .GroupBy(r => r.NoCuadrilla.HasValue ? $"Cuadrilla {r.NoCuadrilla.Value}" : "Sin asignar")
            .Select(g => new
            {
                Cuadrilla = g.Key,
                Total = g.Count(),
                Kg = g.Sum(x => (double)x.Kg)
            })
            .OrderByDescending(x => x.Total)
            .Take(15)
            .ToList();

        EscribirTituloSeccion(shRes, styles, rowIdx++, 5, "DISTRIBUCIÓN POR CUADRILLA");
        EscribirEncabezados(shRes, styles, rowIdx++, ["Cuadrilla", "Actividades", "Peso (kg)"]);

        var cuadStart = rowIdx;
        for (int i = 0; i < porCuadrilla.Count; i++)
        {
            var cu = porCuadrilla[i];
            var r = shRes.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            CrearCeldaTexto(r, 0, cu.Cuadrilla, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, cu.Total, alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaNumero(r, 2, cu.Kg, alt ? styles.DecimalAlt : styles.Decimal);
        }

        var cuadEnd = rowIdx - 1;
        if (porCuadrilla.Count > 0)
        {
            AgregarGraficaBarras(
                shRes,
                titulo: "Actividades Encontradas por Cuadrilla",
                serieTitulo: "Actividades",
                col1: 7, row1: 20, col2: 14, row2: 36,
                catStartRow: cuadStart, catEndRow: cuadEnd, catCol: 0,
                valStartRow: cuadStart, valEndRow: cuadEnd, valCol: 1,
                horizontal: true,
                colorRgb: ColorDorado);
        }

        shRes.ForceFormulaRecalculation = true;

        // ============================================================
        // HOJA 2: Resultados detallados
        // ============================================================
        EscribirHojaRegistros(wb, styles, "Resultados",
            "RESULTADOS DE BÚSQUEDA OPERATIVA",
            $"Criterios: {criteriosTexto}   |   Total encontrado: {registros.Count:N0} actividades",
            registros);

        wb.SetForceFormulaRecalculation(true);
        return GuardarLibroEnMemoria(wb);
    }

    private static void EscribirHojaRegistros(
        XSSFWorkbook wb,
        ExcelStyles styles,
        string nombreHoja,
        string titulo,
        string subtitulo,
        List<RegistroOperativoConsultaDto> registros)
    {
        var sh = (XSSFSheet)wb.CreateSheet(nombreHoja);
        sh.DisplayGridlines = true;
        ConfigurarAnchos(sh, [10, 9, 13, 11, 44, 20, 18, 32, 22, 13, 13, 13, 14]);

        EscribirBanner(sh, styles, 12, titulo, subtitulo);

        const int headerRowIdx = 3;
        EscribirEncabezados(sh, styles, headerRowIdx,
            ["ID", "Carga", "Fecha", "Cuadrilla", "Ubicación", "Categoría", "Folio / Oficio", "Solicitó", "Acciones", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)"]);

        sh.CreateFreezePane(0, headerRowIdx + 1);

        var dataStart = headerRowIdx + 1;
        var rowIdx = dataStart;

        for (int i = 0; i < registros.Count; i++)
        {
            var item = registros[i];
            var r = sh.CreateRow(rowIdx++);
            var alt = i % 2 == 1;

            CrearCeldaNumero(r, 0, item.Id, alt ? styles.EnteroCentroAlt : styles.EnteroCentro);
            CrearCeldaNumero(r, 1, item.CargaId, alt ? styles.EnteroCentroAlt : styles.EnteroCentro);
            CrearCeldaTexto(r, 2, item.Fecha.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), alt ? styles.TextoCentroAlt : styles.TextoCentro);

            if (item.NoCuadrilla.HasValue)
                CrearCeldaNumero(r, 3, item.NoCuadrilla.Value, alt ? styles.EnteroCentroAlt : styles.EnteroCentro);
            else
                CrearCeldaTexto(r, 3, "—", alt ? styles.TextoCentroAlt : styles.TextoCentro);

            CrearCeldaTexto(r, 4, item.Ubicacion, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaTexto(r, 5, item.Categoria, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaTexto(r, 6, item.NumeroOficio ?? string.Empty, alt ? styles.TextoCentroAlt : styles.TextoCentro);
            CrearCeldaTexto(r, 7, item.SolicitadoRaw, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaTexto(r, 8, string.Join(", ", item.Actividades), alt ? styles.TextoCentroAlt : styles.TextoCentro);
            CrearCeldaNumero(r, 9, (double)item.Ml, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 10, (double)item.M2, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 11, (double)item.M3, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 12, (double)item.Kg, alt ? styles.DecimalAlt : styles.Decimal);
        }

        var dataEnd = rowIdx - 1;
        if (registros.Count > 0)
        {
            sh.SetAutoFilter(new CellRangeAddress(headerRowIdx, dataEnd, 0, 12));

            var rTot = sh.CreateRow(rowIdx);
            CrearCeldaTexto(rTot, 0, "TOTAL", styles.TotalTexto);
            for (int c = 1; c <= 8; c++)
            {
                CrearCeldaTexto(rTot, c, c == 4 ? $"{registros.Count:N0} registros" : string.Empty, styles.TotalTexto);
            }
            CrearCeldaFormula(rTot, 9, $"SUM(J{dataStart + 1}:J{dataEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 10, $"SUM(K{dataStart + 1}:K{dataEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 11, $"SUM(L{dataStart + 1}:L{dataEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 12, $"SUM(M{dataStart + 1}:M{dataEnd + 1})", styles.TotalDecimal);
        }

        sh.ForceFormulaRecalculation = true;
    }

    private static void AgregarGraficaBarras(
        XSSFSheet sheet,
        string titulo,
        string serieTitulo,
        int col1, int row1, int col2, int row2,
        int catStartRow, int catEndRow, int catCol,
        int valStartRow, int valEndRow, int valCol,
        bool horizontal,
        byte[] colorRgb)
    {
        if (catEndRow < catStartRow) return;

        var drawing = (XSSFDrawing)sheet.CreateDrawingPatriarch();
        var anchor = drawing.CreateAnchor(0, 0, 0, 0, col1, row1, col2, row2);
        var chart = drawing.CreateChart(anchor);
        chart.SetTitleText(titulo);

        var legend = chart.GetOrAddLegend();
        legend.Position = LegendPosition.Bottom;

        var catAxisPos = horizontal ? AxisPosition.Left : AxisPosition.Bottom;
        var valAxisPos = horizontal ? AxisPosition.Bottom : AxisPosition.Left;

        var catAxis = chart.CreateCategoryAxis(catAxisPos);
        var valAxis = chart.CreateValueAxis(valAxisPos);
        valAxis.Crosses = AxisCrosses.AutoZero;
        valAxis.CrossBetween = AxisCrossBetween.Between;

        var data = (XDDFBarChartData<string, double>)chart.CreateData<string, double>(ChartTypes.BAR, catAxis, valAxis);
        data.BarDirection = horizontal ? BarDirection.Bar : BarDirection.Col;
        data.BarGrouping = BarGrouping.Clustered;

        var catSource = XDDFDataSourcesFactory.FromStringCellRange(
            sheet, new CellRangeAddress(catStartRow, catEndRow, catCol, catCol));
        var valSource = XDDFDataSourcesFactory.FromNumericCellRange(
            sheet, new CellRangeAddress(valStartRow, valEndRow, valCol, valCol));

        var series = (XDDFBarChartData<string, double>.Series)data.AddSeries(catSource, valSource);
        series.SetTitle(serieTitulo, null);
        AplicarColorSerie(series, colorRgb);

        chart.Plot(data);
    }

    private static void AgregarGraficaLineas(
        XSSFSheet sheet,
        string titulo,
        string serieTitulo,
        int col1, int row1, int col2, int row2,
        int catStartRow, int catEndRow, int catCol,
        int valStartRow, int valEndRow, int valCol,
        byte[] colorRgb)
    {
        if (catEndRow < catStartRow) return;

        var drawing = (XSSFDrawing)sheet.CreateDrawingPatriarch();
        var anchor = drawing.CreateAnchor(0, 0, 0, 0, col1, row1, col2, row2);
        var chart = drawing.CreateChart(anchor);
        chart.SetTitleText(titulo);

        var legend = chart.GetOrAddLegend();
        legend.Position = LegendPosition.Bottom;

        var catAxis = chart.CreateCategoryAxis(AxisPosition.Bottom);
        var valAxis = chart.CreateValueAxis(AxisPosition.Left);
        valAxis.Crosses = AxisCrosses.AutoZero;

        var data = (XDDFLineChartData<string, double>)chart.CreateData<string, double>(ChartTypes.LINE, catAxis, valAxis);
        var catSource = XDDFDataSourcesFactory.FromStringCellRange(
            sheet, new CellRangeAddress(catStartRow, catEndRow, catCol, catCol));
        var valSource = XDDFDataSourcesFactory.FromNumericCellRange(
            sheet, new CellRangeAddress(valStartRow, valEndRow, valCol, valCol));

        var series = (XDDFLineChartData<string, double>.Series)data.AddSeries(catSource, valSource);
        series.SetTitle(serieTitulo, null);
        series.SetSmooth(false);
        series.SetMarkerStyle(MarkerStyle.Circle);
        series.SetMarkerSize(5);

        var ctLineShape = new CT_ShapeProperties
        {
            ln = new CT_LineProperties
            {
                w = 28575, // 2.25 pt en EMUs
                solidFill = new CT_SolidColorFillProperties
                {
                    srgbClr = new CT_SRgbColor { val = colorRgb }
                }
            }
        };
        series.SetShapeProperties(new XDDFShapeProperties(ctLineShape));

        chart.Plot(data);
    }

    private static void AgregarGraficaComparativa(
        XSSFSheet sheet,
        string titulo,
        string serieTituloA,
        string serieTituloB,
        int col1, int row1, int col2, int row2,
        int catStartRow, int catEndRow, int catCol,
        int valColA, int valColB,
        bool horizontal)
    {
        if (catEndRow < catStartRow) return;

        var drawing = (XSSFDrawing)sheet.CreateDrawingPatriarch();
        var anchor = drawing.CreateAnchor(0, 0, 0, 0, col1, row1, col2, row2);
        var chart = drawing.CreateChart(anchor);
        chart.SetTitleText(titulo);

        var legend = chart.GetOrAddLegend();
        legend.Position = LegendPosition.Bottom;

        var catAxisPos = horizontal ? AxisPosition.Left : AxisPosition.Bottom;
        var valAxisPos = horizontal ? AxisPosition.Bottom : AxisPosition.Left;

        var catAxis = chart.CreateCategoryAxis(catAxisPos);
        var valAxis = chart.CreateValueAxis(valAxisPos);
        valAxis.Crosses = AxisCrosses.AutoZero;
        valAxis.CrossBetween = AxisCrossBetween.Between;

        var data = (XDDFBarChartData<string, double>)chart.CreateData<string, double>(ChartTypes.BAR, catAxis, valAxis);
        data.BarDirection = horizontal ? BarDirection.Bar : BarDirection.Col;
        data.BarGrouping = BarGrouping.Clustered;

        var catSource = XDDFDataSourcesFactory.FromStringCellRange(
            sheet, new CellRangeAddress(catStartRow, catEndRow, catCol, catCol));
        var valSourceA = XDDFDataSourcesFactory.FromNumericCellRange(
            sheet, new CellRangeAddress(catStartRow, catEndRow, valColA, valColA));
        var valSourceB = XDDFDataSourcesFactory.FromNumericCellRange(
            sheet, new CellRangeAddress(catStartRow, catEndRow, valColB, valColB));

        var serieA = (XDDFBarChartData<string, double>.Series)data.AddSeries(catSource, valSourceA);
        serieA.SetTitle(serieTituloA, null);
        AplicarColorSerie(serieA, ColorGuindo);

        var serieB = (XDDFBarChartData<string, double>.Series)data.AddSeries(catSource, valSourceB);
        serieB.SetTitle(serieTituloB, null);
        AplicarColorSerie(serieB, ColorDorado);

        chart.Plot(data);
    }

    private static void AplicarColorSerie(XDDFBarChartData<string, double>.Series series, byte[] colorRgb)
    {
        var ctShape = new CT_ShapeProperties
        {
            solidFill = new CT_SolidColorFillProperties
            {
                srgbClr = new CT_SRgbColor { val = colorRgb }
            }
        };
        series.SetShapeProperties(new XDDFShapeProperties(ctShape));
    }

    private static List<(string Label, double ValA, double ValB)> ConstruirSubperiodosComparativos(
        string tipo,
        EstadisticasResponse resA,
        EstadisticasResponse resB,
        string metricaKey)
    {
        if (tipo == "anio")
        {
            var mapA = resA.SeriesPorMes.ToDictionary(m => m.Mes, m => ObtenerValorMetrica(m, metricaKey));
            var mapB = resB.SeriesPorMes.ToDictionary(m => m.Mes, m => ObtenerValorMetrica(m, metricaKey));

            var list = new List<(string, double, double)>();
            for (int mes = 1; mes <= 12; mes++)
            {
                var a = mapA.GetValueOrDefault(mes);
                var b = mapB.GetValueOrDefault(mes);
                if (a > 0 || b > 0)
                {
                    list.Add((MesesCortos[mes - 1], a, b));
                }
            }
            return list;
        }

        if (tipo == "semana")
        {
            var daysA = new double[7];
            var daysB = new double[7];

            foreach (var item in resA.SeriesPorFecha)
            {
                var idx = item.Fecha.DayOfWeek == DayOfWeek.Sunday ? 6 : (int)item.Fecha.DayOfWeek - 1;
                daysA[idx] += ObtenerValorMetrica(item, metricaKey);
            }
            foreach (var item in resB.SeriesPorFecha)
            {
                var idx = item.Fecha.DayOfWeek == DayOfWeek.Sunday ? 6 : (int)item.Fecha.DayOfWeek - 1;
                daysB[idx] += ObtenerValorMetrica(item, metricaKey);
            }

            return DiasSemana.Select((label, idx) => (label, Math.Round(daysA[idx], 2), Math.Round(daysB[idx], 2))).ToList();
        }

        // Mes: Semanas 1..5
        var bucketA = new double[5];
        var bucketB = new double[5];
        foreach (var item in resA.SeriesPorFecha)
        {
            var idx = Math.Min(4, (item.Fecha.Day - 1) / 7);
            bucketA[idx] += ObtenerValorMetrica(item, metricaKey);
        }
        foreach (var item in resB.SeriesPorFecha)
        {
            var idx = Math.Min(4, (item.Fecha.Day - 1) / 7);
            bucketB[idx] += ObtenerValorMetrica(item, metricaKey);
        }

        var labels = new[] { "Sem 1 (1-7)", "Sem 2 (8-14)", "Sem 3 (15-21)", "Sem 4 (22-28)", "Sem 5 (29-31)" };
        var result = new List<(string, double, double)>();
        for (int i = 0; i < 5; i++)
        {
            if (i < 4 || bucketA[i] > 0 || bucketB[i] > 0)
            {
                result.Add((labels[i], Math.Round(bucketA[i], 2), Math.Round(bucketB[i], 2)));
            }
        }
        return result;
    }

    private static (string Key, string Label, string Unidad, int ColIndexResumen, bool EsEntero) ResolverMetrica(string? metrica) =>
        (metrica?.Trim().ToLowerInvariant()) switch
        {
            "m3" => ("m3", "Volumen retirado", "m³", 4, false),
            "ml" => ("ml", "Barrido lineal", "ml", 2, false),
            "m2" => ("m2", "Superficie atendida", "m²", 3, false),
            "totalregistros" => ("totalregistros", "Actividades realizadas", "act.", 1, true),
            _ => ("kg", "Peso recolectado", "kg", 5, false)
        };

    private static double ObtenerValorMetrica(EstadisticaCategoriaDto item, string key) => key switch
    {
        "m3" => (double)item.M3,
        "ml" => (double)item.Ml,
        "m2" => (double)item.M2,
        "totalregistros" => item.TotalRegistros,
        _ => (double)item.Kg
    };

    private static double ObtenerValorMetrica(SerieMesDto item, string key) => key switch
    {
        "m3" => (double)item.M3,
        "ml" => (double)item.Ml,
        "m2" => (double)item.M2,
        "totalregistros" => item.TotalRegistros,
        _ => (double)item.Kg
    };

    private static double ObtenerValorMetrica(SerieFechaDto item, string key) => key switch
    {
        "m3" => (double)item.M3,
        "ml" => (double)item.Ml,
        "m2" => (double)item.M2,
        "totalregistros" => item.TotalRegistros,
        _ => (double)item.Kg
    };

    private static string DescribirFiltro(EstadisticasFiltroQuery filtro)
    {
        if (filtro.FechaInicio.HasValue && filtro.FechaFin.HasValue)
            return $"Del {filtro.FechaInicio.Value:dd/MM/yyyy} al {filtro.FechaFin.Value:dd/MM/yyyy}";
        if (filtro.FechaInicio.HasValue)
            return $"Desde {filtro.FechaInicio.Value:dd/MM/yyyy}";
        if (filtro.FechaFin.HasValue)
            return $"Hasta {filtro.FechaFin.Value:dd/MM/yyyy}";
        if (filtro.Mes is >= 1 and <= 12 && filtro.Anio.HasValue)
            return $"{MesesLargos[filtro.Mes.Value - 1]} {filtro.Anio.Value}";
        if (filtro.Anio.HasValue)
            return $"Año {filtro.Anio.Value}";
        if (filtro.Mes is >= 1 and <= 12)
            return $"Mes de {MesesLargos[filtro.Mes.Value - 1]} (todos los años)";
        return "Histórico completo";
    }

    private static string DescribirFiltroBusqueda(EstadisticasRegistrosQuery filtro)
    {
        var partes = new List<string>();
        if (!string.IsNullOrWhiteSpace(filtro.Texto))
            partes.Add($"Texto: \"{filtro.Texto.Trim()}\"");
        if (filtro.NoCuadrilla.HasValue)
            partes.Add($"Cuadrilla {filtro.NoCuadrilla.Value}");
        var periodo = DescribirFiltro(filtro);
        if (periodo != "Histórico completo" || partes.Count == 0)
            partes.Add(periodo);
        return string.Join(" · ", partes);
    }

    private static void EscribirBanner(XSSFSheet sheet, ExcelStyles styles, int lastCol, string titulo, string subtitulo)
    {
        var r0 = sheet.CreateRow(0);
        r0.HeightInPoints = 28;
        for (int c = 0; c <= lastCol; c++)
        {
            var cell = r0.CreateCell(c);
            cell.CellStyle = styles.BannerTitulo;
            if (c == 0) cell.SetCellValue(SanitizarTextoExcel(titulo));
        }
        sheet.AddMergedRegion(new CellRangeAddress(0, 0, 0, lastCol));

        var r1 = sheet.CreateRow(1);
        r1.HeightInPoints = 20;
        for (int c = 0; c <= lastCol; c++)
        {
            var cell = r1.CreateCell(c);
            cell.CellStyle = styles.BannerSubtitulo;
            if (c == 0) cell.SetCellValue(SanitizarTextoExcel(subtitulo));
        }
        sheet.AddMergedRegion(new CellRangeAddress(1, 1, 0, lastCol));
    }

    private static void EscribirTituloSeccion(XSSFSheet sheet, ExcelStyles styles, int rowIndex, int lastCol, string titulo)
    {
        var r = sheet.CreateRow(rowIndex);
        r.HeightInPoints = 20;
        for (int c = 0; c <= lastCol; c++)
        {
            var cell = r.CreateCell(c);
            cell.CellStyle = styles.SeccionTitulo;
            if (c == 0) cell.SetCellValue(SanitizarTextoExcel(titulo));
        }
        sheet.AddMergedRegion(new CellRangeAddress(rowIndex, rowIndex, 0, lastCol));
    }

    private static void EscribirEncabezados(XSSFSheet sheet, ExcelStyles styles, int rowIndex, string[] headers)
    {
        var r = sheet.CreateRow(rowIndex);
        r.HeightInPoints = 22;
        for (int c = 0; c < headers.Length; c++)
        {
            var cell = r.CreateCell(c);
            cell.SetCellValue(headers[c]);
            cell.CellStyle = styles.EncabezadoTabla;
        }
    }

    private static void ConfigurarAnchos(XSSFSheet sheet, int[] widthsInChars)
    {
        for (int i = 0; i < widthsInChars.Length; i++)
        {
            sheet.SetColumnWidth(i, widthsInChars[i] * 256);
        }
    }

    private static void CrearCeldaTexto(IRow row, int col, string valor, ICellStyle style)
    {
        var cell = row.CreateCell(col);
        cell.SetCellValue(SanitizarTextoExcel(valor));
        cell.CellStyle = style;
    }

    private static void CrearCeldaNumero(IRow row, int col, double valor, ICellStyle style)
    {
        var cell = row.CreateCell(col);
        cell.SetCellValue(valor);
        cell.CellStyle = style;
    }

    private static void CrearCeldaFormula(IRow row, int col, string formula, ICellStyle style)
    {
        var cell = row.CreateCell(col);
        cell.SetCellFormula(formula);
        cell.CellStyle = style;
    }

    private static string SanitizarTextoExcel(string? valor)
    {
        if (string.IsNullOrEmpty(valor))
            return string.Empty;

        var limpio = valor.Replace("\r\n", " ").Replace('\r', ' ').Replace('\n', ' ');
        if (limpio.Length > 0 && limpio[0] is '=' or '+' or '-' or '@' or '\t')
        {
            return "'" + limpio;
        }

        return limpio;
    }

    private static byte[] GuardarLibroEnMemoria(XSSFWorkbook wb)
    {
        using var ms = new MemoryStream();
        wb.Write(ms, leaveOpen: true);
        return ms.ToArray();
    }

    private sealed class ExcelStyles
    {
        public XSSFCellStyle BannerTitulo { get; }
        public XSSFCellStyle BannerSubtitulo { get; }
        public XSSFCellStyle SeccionTitulo { get; }
        public XSSFCellStyle EncabezadoTabla { get; }
        public XSSFCellStyle Texto { get; }
        public XSSFCellStyle TextoAlt { get; }
        public XSSFCellStyle TextoCentro { get; }
        public XSSFCellStyle TextoCentroAlt { get; }
        public XSSFCellStyle Entero { get; }
        public XSSFCellStyle EnteroAlt { get; }
        public XSSFCellStyle EnteroCentro { get; }
        public XSSFCellStyle EnteroCentroAlt { get; }
        public XSSFCellStyle Decimal { get; }
        public XSSFCellStyle DecimalAlt { get; }
        public XSSFCellStyle Porcentaje { get; }
        public XSSFCellStyle PorcentajeAlt { get; }
        public XSSFCellStyle PorcentajeVariacion { get; }
        public XSSFCellStyle PorcentajeVariacionAlt { get; }
        public XSSFCellStyle TotalTexto { get; }
        public XSSFCellStyle TotalEntero { get; }
        public XSSFCellStyle TotalDecimal { get; }
        public XSSFCellStyle TotalPorcentaje { get; }

        private readonly NPOI.OOXML.XSSF.UserModel.IIndexedColorMap _indexedColors;

        public ExcelStyles(XSSFWorkbook wb)
        {
            _indexedColors = wb.GetStylesSource().IndexedColors;
            var dataFormat = wb.CreateDataFormat();
            var fmtEntero = dataFormat.GetFormat("#,##0");
            var fmtDecimal = dataFormat.GetFormat("#,##0.00");
            var fmtPct = dataFormat.GetFormat("0.0%");
            var fmtPctVar = dataFormat.GetFormat("+0.0%;-0.0%;0.0%");

            var fontBanner = CrearFuente(wb, 13, true, ColorBlanco);
            var fontSubtitulo = CrearFuente(wb, 10, false, ColorGuindoOscuro);
            var fontSeccion = CrearFuente(wb, 10, true, ColorGuindo);
            var fontHeader = CrearFuente(wb, 10, true, ColorBlanco);
            var fontNormal = CrearFuente(wb, 10, false, ColorTextoOscuro);
            var fontTotal = CrearFuente(wb, 10, true, ColorGuindo);

            BannerTitulo = CrearEstilo(wb, fontBanner, ColorGuindo, HorizontalAlignment.Left);
            BannerSubtitulo = CrearEstilo(wb, fontSubtitulo, ColorDoradoSuave, HorizontalAlignment.Left);
            BannerSubtitulo.BorderBottom = BorderStyle.Medium;
            BannerSubtitulo.SetBottomBorderColor(CrearColor(ColorDorado));

            SeccionTitulo = CrearEstilo(wb, fontSeccion, ColorGuindoSuave, HorizontalAlignment.Left);
            SeccionTitulo.BorderBottom = BorderStyle.Thin;
            SeccionTitulo.SetBottomBorderColor(CrearColor(ColorGuindo));

            EncabezadoTabla = CrearEstilo(wb, fontHeader, ColorGuindo, HorizontalAlignment.Center);
            AplicarBordes(EncabezadoTabla, ColorGuindoOscuro);

            Texto = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Left, null);
            TextoAlt = CrearEstiloCelda(wb, fontNormal, ColorGrisSuave, HorizontalAlignment.Left, null);
            TextoCentro = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Center, null);
            TextoCentroAlt = CrearEstiloCelda(wb, fontNormal, ColorGrisSuave, HorizontalAlignment.Center, null);

            Entero = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtEntero);
            EnteroAlt = CrearEstiloCelda(wb, fontNormal, ColorGrisSuave, HorizontalAlignment.Right, fmtEntero);
            EnteroCentro = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Center, fmtEntero);
            EnteroCentroAlt = CrearEstiloCelda(wb, fontNormal, ColorGrisSuave, HorizontalAlignment.Center, fmtEntero);

            Decimal = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtDecimal);
            DecimalAlt = CrearEstiloCelda(wb, fontNormal, ColorGrisSuave, HorizontalAlignment.Right, fmtDecimal);

            Porcentaje = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtPct);
            PorcentajeAlt = CrearEstiloCelda(wb, fontNormal, ColorGrisSuave, HorizontalAlignment.Right, fmtPct);
            PorcentajeVariacion = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtPctVar);
            PorcentajeVariacionAlt = CrearEstiloCelda(wb, fontNormal, ColorGrisSuave, HorizontalAlignment.Right, fmtPctVar);

            TotalTexto = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Left, null);
            TotalEntero = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Right, fmtEntero);
            TotalDecimal = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Right, fmtDecimal);
            TotalPorcentaje = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Right, fmtPctVar);
        }

        private XSSFColor CrearColor(byte[] rgb)
        {
            return new XSSFColor(rgb, _indexedColors);
        }

        private XSSFFont CrearFuente(XSSFWorkbook wb, short size, bool bold, byte[] rgb)
        {
            var f = (XSSFFont)wb.CreateFont();
            f.FontName = "Calibri";
            f.FontHeightInPoints = size;
            f.IsBold = bold;
            f.SetColor(CrearColor(rgb));
            return f;
        }

        private XSSFCellStyle CrearEstilo(XSSFWorkbook wb, XSSFFont font, byte[] bgRgb, HorizontalAlignment align)
        {
            var s = (XSSFCellStyle)wb.CreateCellStyle();
            s.SetFont(font);
            s.SetFillForegroundColor(CrearColor(bgRgb));
            s.FillPattern = FillPattern.SolidForeground;
            s.Alignment = align;
            s.VerticalAlignment = VerticalAlignment.Center;
            return s;
        }

        private XSSFCellStyle CrearEstiloCelda(XSSFWorkbook wb, XSSFFont font, byte[]? bgRgb, HorizontalAlignment align, short? format)
        {
            var s = (XSSFCellStyle)wb.CreateCellStyle();
            s.SetFont(font);
            if (bgRgb is not null)
            {
                s.SetFillForegroundColor(CrearColor(bgRgb));
                s.FillPattern = FillPattern.SolidForeground;
            }
            s.Alignment = align;
            s.VerticalAlignment = VerticalAlignment.Center;
            if (format.HasValue) s.DataFormat = format.Value;
            AplicarBordes(s, ColorBorde);
            return s;
        }

        private XSSFCellStyle CrearEstiloTotal(XSSFWorkbook wb, XSSFFont font, HorizontalAlignment align, short? format)
        {
            var s = (XSSFCellStyle)wb.CreateCellStyle();
            s.SetFont(font);
            s.SetFillForegroundColor(CrearColor(ColorGuindoSuave));
            s.FillPattern = FillPattern.SolidForeground;
            s.Alignment = align;
            s.VerticalAlignment = VerticalAlignment.Center;
            if (format.HasValue) s.DataFormat = format.Value;
            s.BorderTop = BorderStyle.Medium;
            s.SetTopBorderColor(CrearColor(ColorGuindo));
            s.BorderBottom = BorderStyle.Double;
            s.SetBottomBorderColor(CrearColor(ColorGuindo));
            s.BorderLeft = BorderStyle.Thin;
            s.SetLeftBorderColor(CrearColor(ColorBorde));
            s.BorderRight = BorderStyle.Thin;
            s.SetRightBorderColor(CrearColor(ColorBorde));
            return s;
        }

        private void AplicarBordes(XSSFCellStyle s, byte[] rgb)
        {
            var color = CrearColor(rgb);
            s.BorderTop = BorderStyle.Thin;
            s.SetTopBorderColor(color);
            s.BorderBottom = BorderStyle.Thin;
            s.SetBottomBorderColor(color);
            s.BorderLeft = BorderStyle.Thin;
            s.SetLeftBorderColor(color);
            s.BorderRight = BorderStyle.Thin;
            s.SetRightBorderColor(color);
        }
    }
}
