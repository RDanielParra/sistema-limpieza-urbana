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
    private const int MaxFilasDetalleExcel = 15000;

    private static readonly string[] MesesCortos =
        ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

    private static readonly string[] MesesLargos =
        ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

    private static readonly string[] DiasSemana =
        ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

    private readonly IEstadisticasService _estadisticasService;
    private readonly BrandingConfig _branding;

    public EstadisticasExcelService(
        IEstadisticasService estadisticasService,
        BrandingConfig branding)
    {
        _estadisticasService = estadisticasService;
        _branding = branding;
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
        var registros = await _estadisticasService.ObtenerRegistrosParaExportarAsync(registrosFiltro, MaxFilasDetalleExcel);

        using var wb = new XSSFWorkbook();
        var styles = new ExcelStyles(wb, _branding);
        var periodoTexto = DescribirFiltro(filtro);
        var ahoraLocal = _branding.AhoraLocal();
        var generadoTexto = $"Generado el {ahoraLocal:dd/MM/yyyy HH:mm} (hora local) · Incluye todos los indicadores (act., kg, m³, ml, m²)";

        // ============================================================
        // HOJA 1: Resumen y Gráficas (con las 4 métricas + acciones)
        // ============================================================
        var shResumen = (XSSFSheet)wb.CreateSheet("Resumen y Gráficas");
        shResumen.DisplayGridlines = true;
        ConfigurarAnchos(shResumen, [26, 20, 14, 15, 15, 15, 15, 16, 3, 14, 14, 14, 14, 14, 14, 14]);

        EscribirBanner(shResumen, styles, 15,
            $"REPORTE DE ESTADÍSTICAS OPERATIVAS — {_branding.InstitutionTitle}",
            $"Periodo: {periodoTexto}   |   {generadoTexto}");

        var rowIdx = 3;
        EscribirTituloSeccion(shResumen, styles, rowIdx++, 6, "INDICADORES ACUMULADOS DEL PERIODO (TODOS LOS VALORES)");
        EscribirEncabezados(shResumen, styles, rowIdx++, ["Indicador", "Total", "Unidad"]);

        var kpis = new (string Nombre, double Valor, string Unidad, bool EsEntero)[]
        {
            ("Actividades realizadas", estadisticas.Totales.TotalRegistros, "act.", true),
            ("Barrido lineal", (double)estadisticas.Totales.Ml, "ml", false),
            ("Superficie atendida", (double)estadisticas.Totales.M2, "m²", false),
            ("Volumen retirado", (double)estadisticas.Totales.M3, "m³", false),
            ("Peso recolectado", (double)estadisticas.Totales.Kg, "kg", false),
            ("Peso en toneladas", (double)estadisticas.Totales.Kg / 1000d, "t", false)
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

        // Bloque Categorías con TODOS los valores (act, ml, m2, m3, kg, t)
        EscribirTituloSeccion(shResumen, styles, rowIdx++, 6, "DESGLOSE POR CATEGORÍA (TODOS LOS INDICADORES)");
        EscribirEncabezados(shResumen, styles, rowIdx++, ["Categoría", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)", "Toneladas (t)"]);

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
            CrearCeldaFormula(r, 6, $"F{rowIdx}/1000", alt ? styles.DecimalAlt : styles.Decimal);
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
            CrearCeldaFormula(rTot, 6, $"SUM(G{catDataStart + 1}:G{catDataEnd + 1})", styles.TotalDecimal);

            // 4 gráficas de barras por categoría: Peso (kg), Volumen (m³), Barrido (ml), Superficie (m²)
            AgregarGraficaBarras(shResumen, "Categorías — Peso recolectado (kg)", "Peso (kg)",
                col1: 9, row1: 3, col2: 16, row2: 18,
                catStartRow: catDataStart, catEndRow: catDataEnd, catCol: 0,
                valStartRow: catDataStart, valEndRow: catDataEnd, valCol: 5,
                horizontal: false, colorRgb: _branding.ColorPrimario);

            AgregarGraficaBarras(shResumen, "Categorías — Volumen retirado (m³)", "Volumen (m³)",
                col1: 9, row1: 19, col2: 16, row2: 34,
                catStartRow: catDataStart, catEndRow: catDataEnd, catCol: 0,
                valStartRow: catDataStart, valEndRow: catDataEnd, valCol: 4,
                horizontal: false, colorRgb: _branding.ColorSecundario);

            AgregarGraficaBarras(shResumen, "Categorías — Barrido lineal (ml)", "Barrido (ml)",
                col1: 9, row1: 35, col2: 16, row2: 50,
                catStartRow: catDataStart, catEndRow: catDataEnd, catCol: 0,
                valStartRow: catDataStart, valEndRow: catDataEnd, valCol: 2,
                horizontal: false, colorRgb: _branding.ColorAcentoTercero);

            AgregarGraficaBarras(shResumen, "Categorías — Superficie atendida (m²)", "Área (m²)",
                col1: 9, row1: 51, col2: 16, row2: 66,
                catStartRow: catDataStart, catEndRow: catDataEnd, catCol: 0,
                valStartRow: catDataStart, valEndRow: catDataEnd, valCol: 3,
                horizontal: false, colorRgb: _branding.ColorAcentoCuarto);
        }

        rowIdx++;

        // Bloque Acciones en sitio (con todos los totales asociados de referencia)
        EscribirTituloSeccion(shResumen, styles, rowIdx++, 7, "ACCIONES REALIZADAS EN SITIO (FRECUENCIA Y REFERENCIA)");
        EscribirEncabezados(shResumen, styles, rowIdx++, ["Clave", "Acción en sitio", "Registros", "% Presencia", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)"]);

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
            CrearCeldaNumero(r, 4, (double)act.Ml, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 5, (double)act.M2, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 6, (double)act.M3, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 7, (double)act.Kg, alt ? styles.DecimalAlt : styles.Decimal);
        }

        var actDataEnd = rowIdx - 1;
        if (actividadesOrdenadas.Count > 0)
        {
            AgregarGraficaBarras(
                shResumen,
                titulo: "Frecuencia de Acciones en Sitio",
                serieTitulo: "Registros con acción",
                col1: 9, row1: 67, col2: 16, row2: 83,
                catStartRow: actDataStart, catEndRow: actDataEnd, catCol: 1,
                valStartRow: actDataStart, valEndRow: actDataEnd, valCol: 2,
                horizontal: true,
                colorRgb: _branding.ColorSecundario);
        }

        shResumen.ForceFormulaRecalculation = true;

        // ============================================================
        // HOJA 2: Evolución Temporal (barras para las 4 métricas)
        // ============================================================
        var shEvol = (XSSFSheet)wb.CreateSheet("Evolución Temporal");
        shEvol.DisplayGridlines = true;
        ConfigurarAnchos(shEvol, [18, 14, 15, 15, 15, 16, 14, 3, 14, 14, 14, 14, 14, 14, 14]);

        EscribirBanner(shEvol, styles, 14,
            "EVOLUCIÓN TEMPORAL DE TODOS LOS INDICADORES",
            $"Periodo: {periodoTexto}   |   Barras por periodo para kg, m³, ml y m²");

        var evolRow = 3;
        var nextChartRow = 3;
        var graficarSerieMensual = estadisticas.SeriesPorMes.Count > 1;

        if (estadisticas.SeriesPorMes.Count > 0)
        {
            EscribirTituloSeccion(shEvol, styles, evolRow++, 6, "SERIE MENSUAL");
            EscribirEncabezados(shEvol, styles, evolRow++, ["Periodo", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)", "Toneladas (t)"]);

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
                CrearCeldaFormula(r, 6, $"F{evolRow}/1000", alt ? styles.DecimalAlt : styles.Decimal);
            }

            var mesEnd = evolRow - 1;
            var rTotMes = shEvol.CreateRow(evolRow++);
            CrearCeldaTexto(rTotMes, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTotMes, 1, $"SUM(B{mesStart + 1}:B{mesEnd + 1})", styles.TotalEntero);
            CrearCeldaFormula(rTotMes, 2, $"SUM(C{mesStart + 1}:C{mesEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotMes, 3, $"SUM(D{mesStart + 1}:D{mesEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotMes, 4, $"SUM(E{mesStart + 1}:E{mesEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotMes, 5, $"SUM(F{mesStart + 1}:F{mesEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotMes, 6, $"SUM(G{mesStart + 1}:G{mesEnd + 1})", styles.TotalDecimal);

            if (graficarSerieMensual)
            {
                AgregarBloqueCuatroGraficasBarras(shEvol, "Evolución Mensual", mesStart, mesEnd, ref nextChartRow);
            }

            evolRow++;
        }

        if (estadisticas.SeriesPorFecha.Count > 0)
        {
            EscribirTituloSeccion(shEvol, styles, evolRow++, 6, "SERIE DIARIA");
            EscribirEncabezados(shEvol, styles, evolRow++, ["Fecha", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)", "Toneladas (t)"]);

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
                CrearCeldaFormula(r, 6, $"F{evolRow}/1000", alt ? styles.DecimalAlt : styles.Decimal);
            }

            var diaEnd = evolRow - 1;
            var rTotDia = shEvol.CreateRow(evolRow++);
            CrearCeldaTexto(rTotDia, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTotDia, 1, $"SUM(B{diaStart + 1}:B{diaEnd + 1})", styles.TotalEntero);
            CrearCeldaFormula(rTotDia, 2, $"SUM(C{diaStart + 1}:C{diaEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotDia, 3, $"SUM(D{diaStart + 1}:D{diaEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotDia, 4, $"SUM(E{diaStart + 1}:E{diaEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotDia, 5, $"SUM(F{diaStart + 1}:F{diaEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTotDia, 6, $"SUM(G{diaStart + 1}:G{diaEnd + 1})", styles.TotalDecimal);

            if (!graficarSerieMensual)
            {
                AgregarBloqueCuatroGraficasBarras(shEvol, "Evolución Diaria", diaStart, diaEnd, ref nextChartRow);
            }
            else
            {
                AgregarGraficaBarras(
                    shEvol,
                    titulo: $"Evolución Diaria — {metricaInfo.Label} ({metricaInfo.Unidad})",
                    serieTitulo: $"{metricaInfo.Label} ({metricaInfo.Unidad})",
                    col1: 8, row1: nextChartRow, col2: 15, row2: nextChartRow + 15,
                    catStartRow: diaStart, catEndRow: diaEnd, catCol: 0,
                    valStartRow: diaStart, valEndRow: diaEnd, valCol: metricaInfo.ColIndexResumen,
                    horizontal: false,
                    colorRgb: _branding.ColorSecundario);
            }
        }

        shEvol.ForceFormulaRecalculation = true;

        // ============================================================
        // HOJA 3: Detalle de Registros (con protección de memoria)
        // ============================================================
        var notaTope = estadisticas.Totales.TotalRegistros > registros.Count
            ? $"Mostrando {registros.Count:N0} registros más recientes de {estadisticas.Totales.TotalRegistros:N0} totales (filtra por año o mes para ver todo el detalle)"
            : $"Total exportado: {registros.Count:N0} registros";

        EscribirHojaRegistros(wb, styles, "Detalle de Registros",
            "DETALLE DE REGISTROS OPERATIVOS",
            $"Periodo: {periodoTexto}   |   {notaTope}",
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
        var styles = new ExcelStyles(wb, _branding);
        var ahoraLocal = _branding.AhoraLocal();
        var generadoTexto = $"Generado el {ahoraLocal:dd/MM/yyyy HH:mm} (hora local) · Incluye todos los indicadores (act., kg, m³, ml, m²)";

        // ============================================================
        // HOJA 1: Comparativa y Gráficas
        // ============================================================
        var shComp = (XSSFSheet)wb.CreateSheet("Comparativa y Gráficas");
        shComp.DisplayGridlines = true;
        ConfigurarAnchos(shComp, [26, 16, 16, 15, 14, 3, 14, 14, 14, 14, 14, 14, 14, 14]);

        EscribirBanner(shComp, styles, 13,
            $"COMPARATIVA DE PERIODOS: {etiquetaA.ToUpperInvariant()} vs {etiquetaB.ToUpperInvariant()}",
            generadoTexto);

        var rowIdx = 3;
        EscribirTituloSeccion(shComp, styles, rowIdx++, 4, "RESUMEN DE TODOS LOS INDICADORES CLAVE");
        EscribirEncabezados(shComp, styles, rowIdx++, ["Indicador", etiquetaA, etiquetaB, "Diferencia", "Variación %"]);

        var kpisComp = new (string Nombre, double ValA, double ValB, bool EsEntero)[]
        {
            ("Actividades realizadas", resA.Totales.TotalRegistros, resB.Totales.TotalRegistros, true),
            ("Barrido lineal (ml)", (double)resA.Totales.Ml, (double)resB.Totales.Ml, false),
            ("Superficie atendida (m²)", (double)resA.Totales.M2, (double)resB.Totales.M2, false),
            ("Volumen retirado (m³)", (double)resA.Totales.M3, (double)resB.Totales.M3, false),
            ("Peso recolectado (kg)", (double)resA.Totales.Kg, (double)resB.Totales.Kg, false),
            ("Peso en toneladas (t)", (double)resA.Totales.Kg / 1000d, (double)resB.Totales.Kg / 1000d, false)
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

        // Comparativa por Categoría y Subperiodos para todos los indicadores (act., kg, m³, ml, m²)
        var metricasBloque = new[]
        {
            ResolverMetrica("totalregistros"),
            ResolverMetrica("kg"),
            ResolverMetrica("m3"),
            ResolverMetrica("ml"),
            ResolverMetrica("m2"),
            ResolverMetrica("totalregistros")
        };

        var compChartRow = 3;
        foreach (var mInfo in metricasBloque)
        {
            EscribirTituloSeccion(shComp, styles, rowIdx++, 4, $"CATEGORÍAS — {mInfo.Label.ToUpperInvariant()} ({mInfo.Unidad})");
            EscribirEncabezados(shComp, styles, rowIdx++, ["Categoría", etiquetaA, etiquetaB, "Diferencia", "Variación %"]);

            var mapCatA = resA.PorCategoria.ToDictionary(c => c.Categoria, c => ObtenerValorMetrica(c, mInfo.Key), StringComparer.OrdinalIgnoreCase);
            var mapCatB = resB.PorCategoria.ToDictionary(c => c.Categoria, c => ObtenerValorMetrica(c, mInfo.Key), StringComparer.OrdinalIgnoreCase);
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
                var numStyle = mInfo.EsEntero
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
                var totNumStyle = mInfo.EsEntero ? styles.TotalEntero : styles.TotalDecimal;
                CrearCeldaTexto(rTot, 0, "TOTAL", styles.TotalTexto);
                CrearCeldaFormula(rTot, 1, $"SUM(B{catStart + 1}:B{catEnd + 1})", totNumStyle);
                CrearCeldaFormula(rTot, 2, $"SUM(C{catStart + 1}:C{catEnd + 1})", totNumStyle);
                CrearCeldaFormula(rTot, 3, $"B{totExcelRow}-C{totExcelRow}", totNumStyle);
                CrearCeldaFormula(rTot, 4, $"IF(C{totExcelRow}=0,0,(B{totExcelRow}-C{totExcelRow})/ABS(C{totExcelRow}))", styles.TotalPorcentaje);

                AgregarGraficaComparativa(
                    shComp,
                    titulo: $"Categorías — {mInfo.Label} ({mInfo.Unidad})",
                    serieTituloA: etiquetaA,
                    serieTituloB: etiquetaB,
                    col1: 6, row1: compChartRow, col2: 14, row2: compChartRow + 15,
                    catStartRow: catStart, catEndRow: catEnd, catCol: 0,
                    valColA: 1, valColB: 2,
                    horizontal: false);
                compChartRow += 17;
            }

            rowIdx++;
        }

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
                col1: 6, row1: compChartRow, col2: 14, row2: compChartRow + 16,
                catStartRow: actStart, catEndRow: actEnd, catCol: 0,
                valColA: 1, valColB: 2,
                horizontal: true);
        }

        shComp.ForceFormulaRecalculation = true;

        // ============================================================
        // HOJA 2: Evolución Comparada (todas las 4 métricas)
        // ============================================================
        var shSub = (XSSFSheet)wb.CreateSheet("Evolución Comparada");
        shSub.DisplayGridlines = true;
        ConfigurarAnchos(shSub, [20, 16, 16, 15, 14, 3, 14, 14, 14, 14, 14, 14, 14, 14]);

        var subTitulo = tipo switch
        {
            "anio" => "COMPARATIVA MES POR MES",
            "semana" => "COMPARATIVA DÍA POR DÍA (LUNES A DOMINGO)",
            _ => "COMPARATIVA POR SEMANA DEL MES"
        };

        EscribirBanner(shSub, styles, 13,
            $"{subTitulo} — {etiquetaA.ToUpperInvariant()} vs {etiquetaB.ToUpperInvariant()}",
            generadoTexto);

        var subRowIdx = 3;
        var subChartRow = 3;

        foreach (var mInfo in metricasBloque)
        {
            var subRows = ConstruirSubperiodosComparativos(tipo, resA, resB, mInfo.Key);
            EscribirTituloSeccion(shSub, styles, subRowIdx++, 4, $"{subTitulo} ({mInfo.Label} - {mInfo.Unidad})");
            EscribirEncabezados(shSub, styles, subRowIdx++, ["Subperiodo", etiquetaA, etiquetaB, "Diferencia", "Variación %"]);

            var subDataStart = subRowIdx;
            for (int i = 0; i < subRows.Count; i++)
            {
                var item = subRows[i];
                var excelRow = subRowIdx + 1;
                var r = shSub.CreateRow(subRowIdx++);
                var alt = i % 2 == 1;
                var numStyle = mInfo.EsEntero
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
                var totNumStyle = mInfo.EsEntero ? styles.TotalEntero : styles.TotalDecimal;
                CrearCeldaTexto(rTotSub, 0, "TOTAL", styles.TotalTexto);
                CrearCeldaFormula(rTotSub, 1, $"SUM(B{subDataStart + 1}:B{subDataEnd + 1})", totNumStyle);
                CrearCeldaFormula(rTotSub, 2, $"SUM(C{subDataStart + 1}:C{subDataEnd + 1})", totNumStyle);
                CrearCeldaFormula(rTotSub, 3, $"B{totRowNum}-C{totRowNum}", totNumStyle);
                CrearCeldaFormula(rTotSub, 4, $"IF(C{totRowNum}=0,0,(B{totRowNum}-C{totRowNum})/ABS(C{totRowNum}))", styles.TotalPorcentaje);

                AgregarGraficaComparativa(
                    shSub,
                    titulo: $"{subTitulo} — {mInfo.Label} ({mInfo.Unidad})",
                    serieTituloA: etiquetaA,
                    serieTituloB: etiquetaB,
                    col1: 6, row1: subChartRow, col2: 14, row2: subChartRow + 15,
                    catStartRow: subDataStart, catEndRow: subDataEnd, catCol: 0,
                    valColA: 1, valColB: 2,
                    horizontal: false);
                subChartRow += 17;
            }

            subRowIdx++;
        }

        shSub.ForceFormulaRecalculation = true;
        wb.SetForceFormulaRecalculation(true);
        return GuardarLibroEnMemoria(wb);
    }

    public async Task<byte[]> GenerarExcelBuscadorAsync(EstadisticasRegistrosQuery filtro)
    {
        var resumenGlobal = await _estadisticasService.ListarRegistrosAsync(filtro, 1, 0);
        var registros = await _estadisticasService.ObtenerRegistrosParaExportarAsync(filtro, MaxFilasDetalleExcel);
        var esMuestraParcial = resumenGlobal.Total > registros.Count;

        using var wb = new XSSFWorkbook();
        var styles = new ExcelStyles(wb, _branding);
        var criteriosTexto = DescribirFiltroBusqueda(filtro);
        var ahoraLocal = _branding.AhoraLocal();

        var shRes = (XSSFSheet)wb.CreateSheet("Resumen Búsqueda");
        shRes.DisplayGridlines = true;
        ConfigurarAnchos(shRes, [26, 14, 15, 15, 15, 16, 14, 3, 14, 14, 14, 14, 14, 14, 14]);

        var notaMuestraBanner = esMuestraParcial
            ? $"   |   Totales sobre {resumenGlobal.Total:N0} encontrados; desgloses y detalle sobre los {registros.Count:N0} registros exportados más recientes"
            : string.Empty;

        EscribirBanner(shRes, styles, 14,
            $"REPORTE DE BÚSQUEDA — {_branding.InstitutionTitle}",
            $"Criterios: {criteriosTexto}   |   Generado el {ahoraLocal:dd/MM/yyyy HH:mm} (hora local){notaMuestraBanner}");

        var totalMl = (double)resumenGlobal.Totales.Ml;
        var totalM2 = (double)resumenGlobal.Totales.M2;
        var totalM3 = (double)resumenGlobal.Totales.M3;
        var totalKg = (double)resumenGlobal.Totales.Kg;

        var rowIdx = 3;
        EscribirTituloSeccion(shRes, styles, rowIdx++, 6, "TOTALES DE RESULTADOS ENCONTRADOS (BÚSQUEDA COMPLETA)");
        EscribirEncabezados(shRes, styles, rowIdx++, ["Indicador", "Total", "Unidad"]);

        var kpis = new (string Nombre, double Valor, string Unidad, bool EsEntero)[]
        {
            ("Actividades encontradas", resumenGlobal.Total, "act.", true),
            ("Barrido lineal", totalMl, "ml", false),
            ("Superficie atendida", totalM2, "m²", false),
            ("Volumen retirado", totalM3, "m³", false),
            ("Peso recolectado", totalKg, "kg", false),
            ("Peso en toneladas", totalKg / 1000d, "t", false)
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

        var tituloCat = esMuestraParcial
            ? $"DESGLOSE POR CATEGORÍA (SOLO {registros.Count:N0} EXPORTADOS DE {resumenGlobal.Total:N0})"
            : "DESGLOSE POR CATEGORÍA (TODOS LOS VALORES)";
        EscribirTituloSeccion(shRes, styles, rowIdx++, 6, tituloCat);
        EscribirEncabezados(shRes, styles, rowIdx++, ["Categoría", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)", "Toneladas (t)"]);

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
            CrearCeldaFormula(r, 6, $"F{rowIdx}/1000", alt ? styles.DecimalAlt : styles.Decimal);
        }

        var catEnd = rowIdx - 1;
        var nextBusqChartRow = 3;
        if (porCat.Count > 0)
        {
            var rTot = shRes.CreateRow(rowIdx++);
            CrearCeldaTexto(rTot, 0, "TOTAL", styles.TotalTexto);
            CrearCeldaFormula(rTot, 1, $"SUM(B{catStart + 1}:B{catEnd + 1})", styles.TotalEntero);
            CrearCeldaFormula(rTot, 2, $"SUM(C{catStart + 1}:C{catEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 3, $"SUM(D{catStart + 1}:D{catEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 4, $"SUM(E{catStart + 1}:E{catEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 5, $"SUM(F{catStart + 1}:F{catEnd + 1})", styles.TotalDecimal);
            CrearCeldaFormula(rTot, 6, $"SUM(G{catStart + 1}:G{catEnd + 1})", styles.TotalDecimal);

            var prefijoGraficaCat = esMuestraParcial
                ? "Búsqueda por Categoría (muestra exportada)"
                : "Búsqueda por Categoría";
            AgregarBloqueCuatroGraficasBarras(shRes, prefijoGraficaCat, catStart, catEnd, ref nextBusqChartRow);
        }

        rowIdx++;

        var porCuadrilla = registros
            .GroupBy(r => r.NoCuadrilla.HasValue ? $"Cuadrilla {r.NoCuadrilla.Value}" : "Sin asignar")
            .Select(g => new
            {
                Cuadrilla = g.Key,
                Total = g.Count(),
                Ml = g.Sum(x => (double)x.Ml),
                M2 = g.Sum(x => (double)x.M2),
                M3 = g.Sum(x => (double)x.M3),
                Kg = g.Sum(x => (double)x.Kg)
            })
            .OrderByDescending(x => x.Total)
            .Take(15)
            .ToList();

        var tituloCuad = esMuestraParcial
            ? $"DISTRIBUCIÓN POR CUADRILLA (SOLO {registros.Count:N0} EXPORTADOS DE {resumenGlobal.Total:N0})"
            : "DISTRIBUCIÓN POR CUADRILLA";
        EscribirTituloSeccion(shRes, styles, rowIdx++, 6, tituloCuad);
        EscribirEncabezados(shRes, styles, rowIdx++, ["Cuadrilla", "Actividades", "Barrido (ml)", "Área (m²)", "Volumen (m³)", "Peso (kg)"]);

        var cuadStart = rowIdx;
        for (int i = 0; i < porCuadrilla.Count; i++)
        {
            var cu = porCuadrilla[i];
            var r = shRes.CreateRow(rowIdx++);
            var alt = i % 2 == 1;
            CrearCeldaTexto(r, 0, cu.Cuadrilla, alt ? styles.TextoAlt : styles.Texto);
            CrearCeldaNumero(r, 1, cu.Total, alt ? styles.EnteroAlt : styles.Entero);
            CrearCeldaNumero(r, 2, cu.Ml, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 3, cu.M2, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 4, cu.M3, alt ? styles.DecimalAlt : styles.Decimal);
            CrearCeldaNumero(r, 5, cu.Kg, alt ? styles.DecimalAlt : styles.Decimal);
        }

        var cuadEnd = rowIdx - 1;
        if (porCuadrilla.Count > 0)
        {
            AgregarGraficaBarras(
                shRes,
                titulo: esMuestraParcial
                    ? "Actividades por Cuadrilla (muestra exportada)"
                    : "Actividades Encontradas por Cuadrilla",
                serieTitulo: "Actividades",
                col1: 8, row1: nextBusqChartRow, col2: 15, row2: nextBusqChartRow + 16,
                catStartRow: cuadStart, catEndRow: cuadEnd, catCol: 0,
                valStartRow: cuadStart, valEndRow: cuadEnd, valCol: 1,
                horizontal: true,
                colorRgb: _branding.ColorSecundario);
        }

        shRes.ForceFormulaRecalculation = true;

        var subtituloResultados = esMuestraParcial
            ? $"Criterios: {criteriosTexto}   |   Mostrando {registros.Count:N0} registros más recientes de {resumenGlobal.Total:N0} encontrados (máx. {MaxFilasDetalleExcel:N0})"
            : $"Criterios: {criteriosTexto}   |   Exportados: {registros.Count:N0} registros (máx. {MaxFilasDetalleExcel:N0})";

        EscribirHojaRegistros(wb, styles, "Resultados",
            "RESULTADOS DE BÚSQUEDA OPERATIVA",
            subtituloResultados,
            registros);

        wb.SetForceFormulaRecalculation(true);
        return GuardarLibroEnMemoria(wb);
    }

    private void AgregarBloqueCuatroGraficasBarras(
        XSSFSheet sheet,
        string prefijo,
        int dataStart,
        int dataEnd,
        ref int nextRow)
    {
        AgregarGraficaBarras(sheet, $"{prefijo} — Peso recolectado (kg)", "Peso (kg)",
            col1: 8, row1: nextRow, col2: 15, row2: nextRow + 15,
            catStartRow: dataStart, catEndRow: dataEnd, catCol: 0,
            valStartRow: dataStart, valEndRow: dataEnd, valCol: 5,
            horizontal: false, colorRgb: _branding.ColorPrimario);
        nextRow += 16;

        AgregarGraficaBarras(sheet, $"{prefijo} — Volumen retirado (m³)", "Volumen (m³)",
            col1: 8, row1: nextRow, col2: 15, row2: nextRow + 15,
            catStartRow: dataStart, catEndRow: dataEnd, catCol: 0,
            valStartRow: dataStart, valEndRow: dataEnd, valCol: 4,
            horizontal: false, colorRgb: _branding.ColorSecundario);
        nextRow += 16;

        AgregarGraficaBarras(sheet, $"{prefijo} — Barrido lineal (ml)", "Barrido (ml)",
            col1: 8, row1: nextRow, col2: 15, row2: nextRow + 15,
            catStartRow: dataStart, catEndRow: dataEnd, catCol: 0,
            valStartRow: dataStart, valEndRow: dataEnd, valCol: 2,
            horizontal: false, colorRgb: _branding.ColorAcentoTercero);
        nextRow += 16;

        AgregarGraficaBarras(sheet, $"{prefijo} — Superficie atendida (m²)", "Área (m²)",
            col1: 8, row1: nextRow, col2: 15, row2: nextRow + 15,
            catStartRow: dataStart, catEndRow: dataEnd, catCol: 0,
            valStartRow: dataStart, valEndRow: dataEnd, valCol: 3,
            horizontal: false, colorRgb: _branding.ColorAcentoCuarto);
        nextRow += 16;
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

    private void AgregarGraficaComparativa(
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
        AplicarColorSerie(serieA, _branding.ColorPrimario);

        var serieB = (XDDFBarChartData<string, double>.Series)data.AddSeries(catSource, valSourceB);
        serieB.SetTitle(serieTituloB, null);
        AplicarColorSerie(serieB, _branding.ColorSecundario);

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
        private readonly BrandingConfig _branding;

        public ExcelStyles(XSSFWorkbook wb, BrandingConfig branding)
        {
            _branding = branding;
            _indexedColors = wb.GetStylesSource().IndexedColors;
            var dataFormat = wb.CreateDataFormat();
            var fmtEntero = dataFormat.GetFormat("#,##0");
            var fmtDecimal = dataFormat.GetFormat("#,##0.00");
            var fmtPct = dataFormat.GetFormat("0.0%");
            var fmtPctVar = dataFormat.GetFormat("+0.0%;-0.0%;0.0%");

            var fontBanner = CrearFuente(wb, 13, true, branding.ColorBlanco);
            var fontSubtitulo = CrearFuente(wb, 10, false, branding.ColorPrimarioOscuro);
            var fontSeccion = CrearFuente(wb, 10, true, branding.ColorPrimario);
            var fontHeader = CrearFuente(wb, 10, true, branding.ColorBlanco);
            var fontNormal = CrearFuente(wb, 10, false, branding.ColorTextoOscuro);
            var fontTotal = CrearFuente(wb, 10, true, branding.ColorPrimario);

            BannerTitulo = CrearEstilo(wb, fontBanner, branding.ColorPrimario, HorizontalAlignment.Left);
            BannerSubtitulo = CrearEstilo(wb, fontSubtitulo, branding.ColorSecundarioSuave, HorizontalAlignment.Left);
            BannerSubtitulo.BorderBottom = BorderStyle.Medium;
            BannerSubtitulo.SetBottomBorderColor(CrearColor(branding.ColorSecundario));

            SeccionTitulo = CrearEstilo(wb, fontSeccion, branding.ColorPrimarioSuave, HorizontalAlignment.Left);
            SeccionTitulo.BorderBottom = BorderStyle.Thin;
            SeccionTitulo.SetBottomBorderColor(CrearColor(branding.ColorPrimario));

            EncabezadoTabla = CrearEstilo(wb, fontHeader, branding.ColorPrimario, HorizontalAlignment.Center);
            AplicarBordes(EncabezadoTabla, branding.ColorPrimarioOscuro);

            Texto = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Left, null);
            TextoAlt = CrearEstiloCelda(wb, fontNormal, branding.ColorGrisSuave, HorizontalAlignment.Left, null);
            TextoCentro = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Center, null);
            TextoCentroAlt = CrearEstiloCelda(wb, fontNormal, branding.ColorGrisSuave, HorizontalAlignment.Center, null);

            Entero = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtEntero);
            EnteroAlt = CrearEstiloCelda(wb, fontNormal, branding.ColorGrisSuave, HorizontalAlignment.Right, fmtEntero);
            EnteroCentro = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Center, fmtEntero);
            EnteroCentroAlt = CrearEstiloCelda(wb, fontNormal, branding.ColorGrisSuave, HorizontalAlignment.Center, fmtEntero);

            Decimal = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtDecimal);
            DecimalAlt = CrearEstiloCelda(wb, fontNormal, branding.ColorGrisSuave, HorizontalAlignment.Right, fmtDecimal);

            Porcentaje = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtPct);
            PorcentajeAlt = CrearEstiloCelda(wb, fontNormal, branding.ColorGrisSuave, HorizontalAlignment.Right, fmtPct);
            PorcentajeVariacion = CrearEstiloCelda(wb, fontNormal, null, HorizontalAlignment.Right, fmtPctVar);
            PorcentajeVariacionAlt = CrearEstiloCelda(wb, fontNormal, branding.ColorGrisSuave, HorizontalAlignment.Right, fmtPctVar);

            TotalTexto = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Left, null);
            TotalEntero = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Right, fmtEntero);
            TotalDecimal = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Right, fmtDecimal);
            TotalPorcentaje = CrearEstiloTotal(wb, fontTotal, HorizontalAlignment.Right, fmtPctVar);
        }

        private XSSFColor CrearColor(byte[] rgb) => new(rgb, _indexedColors);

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
            AplicarBordes(s, _branding.ColorBorde);
            return s;
        }

        private XSSFCellStyle CrearEstiloTotal(XSSFWorkbook wb, XSSFFont font, HorizontalAlignment align, short? format)
        {
            var s = (XSSFCellStyle)wb.CreateCellStyle();
            s.SetFont(font);
            s.SetFillForegroundColor(CrearColor(_branding.ColorPrimarioSuave));
            s.FillPattern = FillPattern.SolidForeground;
            s.Alignment = align;
            s.VerticalAlignment = VerticalAlignment.Center;
            if (format.HasValue) s.DataFormat = format.Value;
            s.BorderTop = BorderStyle.Medium;
            s.SetTopBorderColor(CrearColor(_branding.ColorPrimario));
            s.BorderBottom = BorderStyle.Double;
            s.SetBottomBorderColor(CrearColor(_branding.ColorPrimario));
            s.BorderLeft = BorderStyle.Thin;
            s.SetLeftBorderColor(CrearColor(_branding.ColorBorde));
            s.BorderRight = BorderStyle.Thin;
            s.SetRightBorderColor(CrearColor(_branding.ColorBorde));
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
