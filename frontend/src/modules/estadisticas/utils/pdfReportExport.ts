import { jsPDF } from 'jspdf'
import {
  BRAND_CONFIG,
  getRuntimeBrandPalette,
  hexToRgbTuple,
} from '../../core/config/brand.config'
import { DEMO_BRAND, isDemoModeActive } from '../../demo/demoMode'
import {
  formatFechaCorta,
  formatMetricaValue,
  formatNumberEs,
  formatPeriodoLabel,
  getMetricaConfig,
  type EstadisticasFiltroQuery,
  type EstadisticasResponse,
  type MetricaEstadistica,
} from '../models/estadisticas.model'
import { getCategoryColor } from '../views/chartTheme'
import {
  loadBrandLogoImage,
  renderHorizontalBarsCanvas,
  renderSeriesBarCanvas,
} from './chartImageExport'
import {
  buildAccionesCaption,
  buildCategoriaCaption,
  buildExecutiveSummaryText,
  buildSeriesCaption,
  describePeriodoHumano,
  formatActividadesCount,
} from './estadisticasResumenTexto'

/**
 * Genera un reporte PDF ejecutivo limpio y ahorrador de tinta:
 * - Fondo 100% blanco (sin rellenos oscuros pesados).
 * - Solo líneas finas de acento usando las variables CSS de marca.
 * - Incluye los 5 indicadores completos (kg/t, m³, ml, m², act.), gráficas nítidas
 *   con descripción breve y tablas ordenadas en 2 páginas limpias.
 */
export async function exportEstadisticasPdf(
  estadisticas: EstadisticasResponse,
  filtros: EstadisticasFiltroQuery,
  metricaActiva: MetricaEstadistica,
  alcanceNota?: string | null,
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  })

  const palette = getRuntimeBrandPalette(false)
  const primaryRgb = hexToRgbTuple(palette.primary)
  const secondaryRgb = hexToRgbTuple(palette.secondary)
  const textRgb = hexToRgbTuple(palette.neutralText)
  const mutedRgb = hexToRgbTuple(palette.neutralMuted)
  const borderRgb = hexToRgbTuple(palette.neutralBorder)

  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 14
  const contentW = pageW - margin * 2
  const isDemo = isDemoModeActive()
  const periodoLabel = describePeriodoHumano(filtros)
  const metricaConfig = getMetricaConfig(metricaActiva)
  const fechaEmision = new Date().toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const logoImg = await loadBrandLogoImage()
  let logoDataUrl: string | null = null
  let logoAspect = 3
  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    logoAspect = logoImg.naturalWidth / logoImg.naturalHeight
    const c = document.createElement('canvas')
    c.width = logoImg.naturalWidth
    c.height = logoImg.naturalHeight
    const cctx = c.getContext('2d')
    if (cctx) {
      cctx.drawImage(logoImg, 0, 0)
      logoDataUrl = c.toDataURL('image/png')
    }
  }

  const drawPageHeader = (sectionTag: string): number => {
    let y = margin

    // Línea fina superior en color de marca (sin bloques pesados)
    doc.setDrawColor(...primaryRgb)
    doc.setLineWidth(1.1)
    doc.line(margin, y, pageW - margin, y)
    doc.setDrawColor(...secondaryRgb)
    doc.setLineWidth(0.45)
    doc.line(margin, y + 1.4, pageW - margin, y + 1.4)

    y += 5.5

    // Logo a la derecha
    if (logoDataUrl) {
      const logoH = 11
      const logoW = Math.min(44, logoH * logoAspect)
      doc.addImage(logoDataUrl, 'PNG', pageW - margin - logoW, y - 1, logoW, logoH)
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...secondaryRgb)
    doc.text(
      (isDemo ? DEMO_BRAND.department : BRAND_CONFIG.department).toUpperCase(),
      margin,
      y + 2,
    )

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(...textRgb)
    doc.text('Reporte Ejecutivo de Estadísticas Operativas', margin, y + 8)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...mutedRgb)
    doc.text(
      `Periodo: ${periodoLabel}   ·   ${sectionTag}   ·   Emitido: ${fechaEmision}`,
      margin,
      y + 13,
    )

    let headerBottom = y + 15.5
    if (alcanceNota) {
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(7.5)
      doc.setTextColor(...secondaryRgb)
      const scopeLines = doc.splitTextToSize(`Alcance aplicado: ${alcanceNota}`, contentW)
      doc.text(scopeLines[0], margin, y + 17.5)
      headerBottom = y + 19.5
    }

    doc.setDrawColor(...borderRgb)
    doc.setLineWidth(0.3)
    doc.line(margin, headerBottom, pageW - margin, headerBottom)

    return headerBottom + 4.5
  }

  // =========================================================================
  // PÁGINA 1: Resumen ejecutivo + 5 KPIs completos + Gráfica temporal
  // =========================================================================
  let y = drawPageHeader('Resumen e Indicadores')

  // Bloque "En resumen" (borde fino izquierdo, fondo blanco)
  const summaryText = buildExecutiveSummaryText(estadisticas, filtros)
  const summaryLines = doc.splitTextToSize(summaryText, contentW - 8)
  const summaryBoxH = summaryLines.length * 4.4 + 8

  doc.setDrawColor(...borderRgb)
  doc.setLineWidth(0.25)
  doc.rect(margin, y, contentW, summaryBoxH)
  doc.setDrawColor(...primaryRgb)
  doc.setLineWidth(1.2)
  doc.line(margin, y, margin, y + summaryBoxH)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...primaryRgb)
  doc.text('EN RESUMEN', margin + 4, y + 4.5)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...textRgb)
  doc.text(summaryLines, margin + 4, y + 9)

  y += summaryBoxH + 6

  // 5 Tarjetas KPI con todos los valores (solo contorno fino, fondo blanco)
  const t = estadisticas.totales
  const kpiCards = [
    {
      label: 'PESO RECOLECTADO',
      main: `${formatNumberEs(t.kg, 1)} kg`,
      sub: `${formatNumberEs(t.kg / 1000, 1)} toneladas`,
    },
    {
      label: 'VOLUMEN RETIRADO',
      main: `${formatNumberEs(t.m3, 1)} m³`,
      sub: 'Residuos y escombro',
    },
    {
      label: 'BARRIDO DE CALLES',
      main: `${formatNumberEs(t.ml, 0)} ml`,
      sub: 'Metros lineales',
    },
    {
      label: 'ÁREA ATENDIDA',
      main: `${formatNumberEs(t.m2, 0)} m²`,
      sub: 'Chapoleo y deshierbe',
    },
    {
      label: 'TRABAJOS REALIZADOS',
      main: formatNumberEs(t.totalRegistros, 0),
      sub: t.totalRegistros === 1 ? 'Ubicación atendida' : 'Ubicaciones atendidas',
    },
  ]

  const gap = 2.5
  const cardW = (contentW - gap * 4) / 5
  const cardH = 21

  kpiCards.forEach((card, idx) => {
    const x = margin + idx * (cardW + gap)
    doc.setDrawColor(...borderRgb)
    doc.setLineWidth(0.25)
    doc.rect(x, y, cardW, cardH)
    doc.setDrawColor(...(idx === 0 ? primaryRgb : secondaryRgb))
    doc.setLineWidth(0.8)
    doc.line(x, y, x + cardW, y)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.5)
    doc.setTextColor(...mutedRgb)
    doc.text(card.label, x + 2.5, y + 5.5)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(...textRgb)
    doc.text(card.main, x + 2.5, y + 12.5, { maxWidth: cardW - 5 })

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...mutedRgb)
    doc.text(card.sub, x + 2.5, y + 18, { maxWidth: cardW - 5 })
  })

  y += cardH + 7

  // Gráfica 1: Evolución temporal en barras (alta resolución, fondo blanco)
  const useMonthly = estadisticas.seriesPorMes.length > 1
  const seriesPoints = useMonthly
    ? estadisticas.seriesPorMes.map((m) => ({
        label: formatPeriodoLabel(m.periodo),
        value: m[metricaActiva],
      }))
    : estadisticas.seriesPorFecha.map((d) => ({
        label: formatFechaCorta(d.fecha),
        value: d[metricaActiva],
      }))

  if (seriesPoints.length > 0) {
    const seriesCaption = buildSeriesCaption(
      metricaActiva,
      periodoLabel,
      seriesPoints,
      useMonthly ? 'meses' : 'jornadas',
    )
    const seriesCanvas = await renderSeriesBarCanvas(
      seriesPoints,
      {
        title: `Evolución por ${useMonthly ? 'mes' : 'día'} · ${metricaConfig.label}`,
        subtitle: `Periodo: ${periodoLabel}`,
        description: seriesCaption,
      },
      metricaConfig.unit,
      'bar',
    )
    const seriesImgW = contentW
    const seriesImgH = (seriesCanvas.height / seriesCanvas.width) * seriesImgW
    const maxSeriesH = 104
    const finalSeriesH = Math.min(seriesImgH, maxSeriesH)
    const finalSeriesW =
      (seriesCanvas.width / seriesCanvas.height) * finalSeriesH
    const seriesX = margin + (contentW - finalSeriesW) / 2

    doc.setDrawColor(...borderRgb)
    doc.setLineWidth(0.25)
    doc.rect(margin, y, contentW, finalSeriesH + 2)
    doc.addImage(
      seriesCanvas.toDataURL('image/png'),
      'PNG',
      seriesX,
      y + 1,
      finalSeriesW,
      finalSeriesH,
    )
    y += finalSeriesH + 7
  }

  // Tabla compacta de desglose por categoría con TODOS los valores (kg, m³, ml, m², act., %)
  const catsOrdenadas = [...estadisticas.porCategoria].sort(
    (a, b) => b[metricaActiva] - a[metricaActiva],
  )
  const totalMetrica = catsOrdenadas.reduce(
    (acc, item) => acc + item[metricaActiva],
    0,
  )

  if (catsOrdenadas.length > 0) {
    if (y + 16 + catsOrdenadas.length * 5.8 > pageH - 18) {
      doc.addPage()
      y = drawPageHeader('Desglose por Categoría')
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(...primaryRgb)
    doc.text('DESGLOSE POR CATEGORÍA (TODOS LOS VALORES)', margin, y)
    y += 3

    const cols = [
      { label: 'Categoría', x: margin + 1, align: 'left' as const },
      { label: 'Act.', x: margin + 62, align: 'right' as const },
      { label: 'Barrido (ml)', x: margin + 88, align: 'right' as const },
      { label: 'Área (m²)', x: margin + 114, align: 'right' as const },
      { label: 'Vol. (m³)', x: margin + 138, align: 'right' as const },
      { label: 'Peso (kg)', x: margin + 167, align: 'right' as const },
      { label: '%', x: pageW - margin - 1, align: 'right' as const },
    ]

    doc.setDrawColor(...primaryRgb)
    doc.setLineWidth(0.5)
    doc.line(margin, y + 4.5, pageW - margin, y + 4.5)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.8)
    doc.setTextColor(...textRgb)
    cols.forEach((col) => {
      doc.text(col.label, col.x, y + 3, { align: col.align })
    })
    y += 7

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    catsOrdenadas.forEach((cat) => {
      const pct = totalMetrica > 0 ? (cat[metricaActiva] / totalMetrica) * 100 : 0
      doc.setTextColor(...textRgb)
      doc.text(cat.categoria, cols[0].x, y, { maxWidth: 48 })
      doc.text(formatNumberEs(cat.totalRegistros, 0), cols[1].x, y, { align: 'right' })
      doc.text(formatNumberEs(cat.ml, 0), cols[2].x, y, { align: 'right' })
      doc.text(formatNumberEs(cat.m2, 0), cols[3].x, y, { align: 'right' })
      doc.text(formatNumberEs(cat.m3, 1), cols[4].x, y, { align: 'right' })
      doc.text(formatNumberEs(cat.kg, 1), cols[5].x, y, { align: 'right' })
      doc.text(`${formatNumberEs(pct, 1)}%`, cols[6].x, y, { align: 'right' })

      doc.setDrawColor(...borderRgb)
      doc.setLineWidth(0.15)
      doc.line(margin, y + 1.8, pageW - margin, y + 1.8)
      y += 5.4
    })

    // Fila TOTAL
    doc.setDrawColor(...primaryRgb)
    doc.setLineWidth(0.4)
    doc.line(margin, y - 3.6, pageW - margin, y - 3.6)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...primaryRgb)
    doc.text('TOTAL', cols[0].x, y)
    doc.text(formatNumberEs(t.totalRegistros, 0), cols[1].x, y, { align: 'right' })
    doc.text(formatNumberEs(t.ml, 0), cols[2].x, y, { align: 'right' })
    doc.text(formatNumberEs(t.m2, 0), cols[3].x, y, { align: 'right' })
    doc.text(formatNumberEs(t.m3, 1), cols[4].x, y, { align: 'right' })
    doc.text(formatNumberEs(t.kg, 1), cols[5].x, y, { align: 'right' })
    doc.text('100%', cols[6].x, y, { align: 'right' })
  }

  // =========================================================================
  // PÁGINA 2: Gráfica visual por Categoría + Acciones en sitio
  // =========================================================================
  const hasCatChart = catsOrdenadas.length > 0
  const accionesOrdenadas = [...estadisticas.porActividad].sort(
    (a, b) => b.totalRegistros - a.totalRegistros,
  )
  const hasAcciones = accionesOrdenadas.length > 0

  if (hasCatChart || hasAcciones) {
    doc.addPage()
    let y2 = drawPageHeader('Gráficas de Categorías y Acciones en Sitio')

    if (hasCatChart) {
      const catRowsForCaption = catsOrdenadas.map((c) => ({
        categoria: c.categoria,
        valor: c[metricaActiva],
        porcentaje: totalMetrica > 0 ? (c[metricaActiva] / totalMetrica) * 100 : 0,
      }))
      const catCanvas = await renderHorizontalBarsCanvas(
        catsOrdenadas.map((c) => {
          const pct = totalMetrica > 0 ? (c[metricaActiva] / totalMetrica) * 100 : 0
          return {
            label: c.categoria,
            value: c[metricaActiva],
            valueLabel: `${formatMetricaValue(c[metricaActiva], metricaActiva)} (${formatNumberEs(pct, 1)}%)`,
            secondaryLabel: formatActividadesCount(c.totalRegistros),
            color: getCategoryColor(c.categoria, false),
          }
        }),
        {
          title: `Desglose por categoría · ${metricaConfig.label}`,
          subtitle: `Periodo: ${periodoLabel}`,
          description: buildCategoriaCaption(
            metricaActiva,
            periodoLabel,
            catRowsForCaption,
          ),
        },
      )

      const maxH = 102
      const imgH = Math.min(
        maxH,
        (catCanvas.height / catCanvas.width) * contentW,
      )
      const imgW = (catCanvas.width / catCanvas.height) * imgH
      const imgX = margin + (contentW - imgW) / 2

      doc.setDrawColor(...borderRgb)
      doc.setLineWidth(0.25)
      doc.rect(margin, y2, contentW, imgH + 2)
      doc.addImage(catCanvas.toDataURL('image/png'), 'PNG', imgX, y2 + 1, imgW, imgH)
      y2 += imgH + 7
    }

    if (hasAcciones) {
      const accRows = accionesOrdenadas.slice(0, 10).map((a) => ({
        clave: a.clave,
        actividad: a.actividad,
        totalRegistros: a.totalRegistros,
        porcentajePresencia:
          t.totalRegistros > 0 ? (a.totalRegistros / t.totalRegistros) * 100 : 0,
      }))

      const accCanvas = await renderHorizontalBarsCanvas(
        accRows.map((a) => ({
          label: `${a.clave} — ${a.actividad}`,
          value: a.totalRegistros,
          valueLabel: `${formatNumberEs(a.totalRegistros, 0)} reg. (${formatNumberEs(a.porcentajePresencia, 0)}%)`,
          color: palette.secondary,
        })),
        {
          title: 'Acciones más frecuentes en sitio',
          subtitle: `Periodo: ${periodoLabel}`,
          description: buildAccionesCaption(
            periodoLabel,
            t.totalRegistros,
            accRows,
          ),
        },
      )

      const remainingH = pageH - y2 - 18
      const imgH = Math.min(
        Math.max(76, remainingH),
        (accCanvas.height / accCanvas.width) * contentW,
      )
      const imgW = (accCanvas.width / accCanvas.height) * imgH
      const imgX = margin + (contentW - imgW) / 2

      doc.setDrawColor(...borderRgb)
      doc.setLineWidth(0.25)
      doc.rect(margin, y2, contentW, imgH + 2)
      doc.addImage(accCanvas.toDataURL('image/png'), 'PNG', imgX, y2 + 1, imgW, imgH)
    }
  }

  // Pie de página en todas las páginas
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p)
    doc.setDrawColor(...borderRgb)
    doc.setLineWidth(0.25)
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...mutedRgb)
    doc.text(
      isDemo
        ? `${DEMO_BRAND.municipality} · Reporte generado en Modo Demo`
        : `${BRAND_CONFIG.municipality} · ${BRAND_CONFIG.secretariat}`,
      margin,
      pageH - 7.5,
    )
    doc.text(`Página ${p} de ${totalPages}`, pageW - margin, pageH - 7.5, {
      align: 'right',
    })
  }

  const safeSuffix = periodoLabel
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .toLowerCase()

  doc.save(`reporte_limpieza_${safeSuffix || 'estadisticas'}.pdf`)
}
