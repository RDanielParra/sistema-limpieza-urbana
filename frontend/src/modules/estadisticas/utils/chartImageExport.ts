import {
  BRAND_CONFIG,
  getRuntimeBrandPalette,
} from '../../core/config/brand.config'
import { DEMO_BRAND, isDemoModeActive } from '../../demo/demoMode'
import { formatCompactEs, formatNumberEs } from '../models/estadisticas.model'
import { triggerBlobDownload } from './exportEstadisticas'

export interface ChartImageHeader {
  title: string
  subtitle: string
  description: string
}

export interface SeriesBarPoint {
  label: string
  value: number
}

export interface HorizontalBarItem {
  label: string
  value: number
  valueLabel: string
  secondaryLabel?: string
  color?: string
}

export interface ComparativaBarItem {
  label: string
  valueA: number
  valueB: number
}

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null

export function loadBrandLogoImage(): Promise<HTMLImageElement | null> {
  if (isDemoModeActive()) return Promise.resolve(null)
  if (!cachedLogoPromise) {
    cachedLogoPromise = new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = BRAND_CONFIG.logoHorizontal
    })
  }
  return cachedLogoPromise
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = words[0]

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

function createHiDpiCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
} {
  const scale = 2
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  return { canvas, ctx }
}

async function drawCardFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  header: ChartImageHeader,
  options: { compact?: boolean } = {},
): Promise<{ plotTop: number; plotBottom: number; paddingX: number }> {
  const palette = getRuntimeBrandPalette(false)
  const isDemo = isDemoModeActive()
  const paddingX = options.compact ? 28 : 42

  // Fondo blanco limpio (ahorro de tinta y alta legibilidad)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  // Línea superior delgada con colores de marca
  ctx.fillStyle = palette.primary
  ctx.fillRect(0, 0, width, 5)
  ctx.fillStyle = palette.secondary
  ctx.fillRect(0, 5, width, 2)

  // Logo a la derecha (si no es modo demo)
  const logo = await loadBrandLogoImage()
  let titleMaxWidth = width - paddingX * 2
  if (logo && logo.naturalWidth > 0 && logo.naturalHeight > 0) {
    const logoH = options.compact ? 30 : 38
    const logoW = (logo.naturalWidth / logo.naturalHeight) * logoH
    ctx.drawImage(logo, width - paddingX - logoW, 18, logoW, logoH)
    titleMaxWidth = width - paddingX * 2 - logoW - 20
  } else if (isDemo) {
    ctx.font = '600 10px Inter, Segoe UI, sans-serif'
    ctx.fillStyle = palette.secondaryDark
    ctx.textAlign = 'right'
    ctx.fillText(DEMO_BRAND.mobileTag, width - paddingX, 34)
    ctx.textAlign = 'left'
    titleMaxWidth = width - paddingX * 2 - 170
  }

  // Encabezado
  ctx.textAlign = 'left'
  ctx.fillStyle = palette.secondaryDark
  ctx.font = '700 10px Inter, Segoe UI, sans-serif'
  const deptLabel = (
    isDemo ? DEMO_BRAND.department : BRAND_CONFIG.department
  ).toUpperCase()
  ctx.fillText(deptLabel, paddingX, 28)

  ctx.fillStyle = palette.neutralText
  ctx.font = options.compact
    ? '700 17px Inter, Segoe UI, sans-serif'
    : '700 21px Inter, Segoe UI, sans-serif'
  ctx.fillText(header.title, paddingX, 50, titleMaxWidth)

  ctx.fillStyle = palette.neutralMuted
  ctx.font = '500 12px Inter, Segoe UI, sans-serif'
  ctx.fillText(header.subtitle, paddingX, 68, titleMaxWidth)

  // Separador sutil
  ctx.strokeStyle = palette.neutralBorder
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(paddingX, 80)
  ctx.lineTo(width - paddingX, 80)
  ctx.stroke()

  // Bloque inferior de descripción breve en lenguaje claro
  ctx.font = '500 12.5px Inter, Segoe UI, sans-serif'
  const descLines = wrapLines(ctx, header.description, width - paddingX * 2 - 24)
  const descBoxHeight = Math.max(44, descLines.length * 18 + 20)
  const footerHeight = 26
  const descBoxTop = height - footerHeight - descBoxHeight - 10

  // Caja limpia con borde izquierdo de color de marca (sin relleno pesado)
  ctx.fillStyle = '#fafbfc'
  ctx.fillRect(paddingX, descBoxTop, width - paddingX * 2, descBoxHeight)
  ctx.strokeStyle = palette.neutralBorder
  ctx.lineWidth = 1
  ctx.strokeRect(paddingX, descBoxTop, width - paddingX * 2, descBoxHeight)
  ctx.fillStyle = palette.primary
  ctx.fillRect(paddingX, descBoxTop, 4, descBoxHeight)

  ctx.fillStyle = palette.neutralText
  ctx.font = '500 12px Inter, Segoe UI, sans-serif'
  descLines.forEach((line, idx) => {
    ctx.fillText(line, paddingX + 14, descBoxTop + 21 + idx * 18)
  })

  // Pie de página discreto
  const fechaEmision = new Date().toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  ctx.fillStyle = palette.neutralMuted
  ctx.font = '500 10px Inter, Segoe UI, sans-serif'
  ctx.fillText(
    isDemo ? DEMO_BRAND.municipality : BRAND_CONFIG.municipality,
    paddingX,
    height - 12,
  )
  ctx.textAlign = 'right'
  ctx.fillText(`Generado: ${fechaEmision}`, width - paddingX, height - 12)
  ctx.textAlign = 'left'

  return {
    plotTop: 98,
    plotBottom: descBoxTop - 18,
    paddingX,
  }
}

export async function renderSeriesBarCanvas(
  points: readonly SeriesBarPoint[],
  header: ChartImageHeader,
  unit: string,
  style: 'bar' | 'area' = 'bar',
): Promise<HTMLCanvasElement> {
  const width = 960
  const height = 560
  const { canvas, ctx } = createHiDpiCanvas(width, height)
  const palette = getRuntimeBrandPalette(false)
  const { plotTop, plotBottom, paddingX } = await drawCardFrame(
    ctx,
    width,
    height,
    header,
  )

  const leftAxisWidth = 64
  const plotLeft = paddingX + leftAxisWidth
  const plotRight = width - paddingX - 10
  const plotW = plotRight - plotLeft
  const plotH = plotBottom - plotTop - 36 // espacio para etiquetas X
  const chartBottom = plotTop + plotH

  const maxVal = Math.max(...points.map((p) => p.value), 1)
  const niceMax = maxVal * 1.12
  const ticks = 4

  // Rejilla horizontal
  ctx.font = '500 11px Inter, Segoe UI, sans-serif'
  for (let i = 0; i <= ticks; i += 1) {
    const ratio = i / ticks
    const y = chartBottom - ratio * plotH
    const val = niceMax * ratio

    ctx.strokeStyle = i === 0 ? palette.neutralMuted : '#e6e8ee'
    ctx.lineWidth = i === 0 ? 1.2 : 1
    ctx.beginPath()
    ctx.moveTo(plotLeft, y)
    ctx.lineTo(plotRight, y)
    ctx.stroke()

    ctx.fillStyle = palette.neutralMuted
    ctx.textAlign = 'right'
    ctx.fillText(formatCompactEs(val), plotLeft - 10, y + 4)
  }

  ctx.textAlign = 'left'
  if (points.length === 0) return canvas

  if (style === 'area' && points.length > 1) {
    const stepX = plotW / (points.length - 1)
    const coords = points.map((p, idx) => ({
      x: plotLeft + idx * stepX,
      y: chartBottom - (p.value / niceMax) * plotH,
      label: p.label,
      value: p.value,
    }))

    // Relleno suave translúcido
    ctx.beginPath()
    ctx.moveTo(coords[0].x, chartBottom)
    for (const pt of coords) ctx.lineTo(pt.x, pt.y)
    ctx.lineTo(coords[coords.length - 1].x, chartBottom)
    ctx.closePath()
    ctx.fillStyle = `${palette.primary}22`
    ctx.fill()

    // Línea principal
    ctx.beginPath()
    coords.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y)
      else ctx.lineTo(pt.x, pt.y)
    })
    ctx.strokeStyle = palette.primary
    ctx.lineWidth = 2.6
    ctx.stroke()

    // Puntos y etiquetas
    const labelEvery = Math.max(1, Math.ceil(points.length / 10))
    coords.forEach((pt, idx) => {
      ctx.fillStyle = palette.primary
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2)
      ctx.fill()

      if (idx % labelEvery === 0 || idx === coords.length - 1) {
        ctx.fillStyle = palette.neutralMuted
        ctx.font = '500 10.5px Inter, Segoe UI, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(pt.label, pt.x, chartBottom + 18)
      }
    })
  } else {
    const slotW = plotW / points.length
    const barW = Math.min(48, Math.max(8, slotW * 0.62))
    const labelEvery = Math.max(1, Math.ceil(points.length / 12))
    const showTopValues = points.length <= 16

    points.forEach((pt, idx) => {
      const centerX = plotLeft + slotW * idx + slotW / 2
      const barH = Math.max(2, (pt.value / niceMax) * plotH)
      const x = centerX - barW / 2
      const y = chartBottom - barH

      ctx.fillStyle = palette.primary
      ctx.beginPath()
      ctx.roundRect(x, y, barW, barH, [4, 4, 0, 0])
      ctx.fill()

      if (showTopValues && pt.value > 0) {
        ctx.fillStyle = palette.neutralText
        ctx.font = '700 10px Inter, Segoe UI, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(formatCompactEs(pt.value), centerX, y - 6)
      }

      if (idx % labelEvery === 0 || idx === points.length - 1) {
        ctx.fillStyle = palette.neutralMuted
        ctx.font = '500 10.5px Inter, Segoe UI, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(pt.label, centerX, chartBottom + 18)
      }
    })
  }

  // Etiqueta discreta de unidad
  ctx.textAlign = 'right'
  ctx.fillStyle = palette.secondaryDark
  ctx.font = '600 10.5px Inter, Segoe UI, sans-serif'
  ctx.fillText(`Unidad: ${unit}`, plotRight, plotTop - 4)
  ctx.textAlign = 'left'

  return canvas
}

export async function renderHorizontalBarsCanvas(
  items: readonly HorizontalBarItem[],
  header: ChartImageHeader,
): Promise<HTMLCanvasElement> {
  const visible = items.slice(0, 12)
  const rowH = 38
  const width = 960
  const height = Math.max(420, 210 + visible.length * rowH)
  const { canvas, ctx } = createHiDpiCanvas(width, height)
  const palette = getRuntimeBrandPalette(false)
  const { plotTop, paddingX } = await drawCardFrame(ctx, width, height, header)

  const maxVal = Math.max(...visible.map((i) => i.value), 1)
  const labelW = 220
  const valueColW = 165
  const barAreaLeft = paddingX + labelW
  const barAreaW = width - paddingX * 2 - labelW - valueColW

  visible.forEach((item, idx) => {
    const y = plotTop + idx * rowH
    const barColor = item.color || palette.primary

    // Nombre
    ctx.fillStyle = palette.neutralText
    ctx.font = '600 12px Inter, Segoe UI, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(item.label, paddingX, y + 16, labelW - 14)

    if (item.secondaryLabel) {
      ctx.fillStyle = palette.neutralMuted
      ctx.font = '500 10px Inter, Segoe UI, sans-serif'
      ctx.fillText(item.secondaryLabel, paddingX, y + 30, labelW - 14)
    }

    // Barra de fondo gris muy clara
    ctx.fillStyle = '#eef0f4'
    ctx.beginPath()
    ctx.roundRect(barAreaLeft, y + 8, barAreaW, 14, 7)
    ctx.fill()

    // Barra de valor
    const fillW = Math.max(6, (item.value / maxVal) * barAreaW)
    ctx.fillStyle = barColor
    ctx.beginPath()
    ctx.roundRect(barAreaLeft, y + 8, fillW, 14, 7)
    ctx.fill()

    // Valor a la derecha
    ctx.fillStyle = palette.neutralText
    ctx.font = '700 12px Inter, Segoe UI, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(item.valueLabel, width - paddingX, y + 19)
  })

  ctx.textAlign = 'left'
  return canvas
}

export async function renderComparativaCanvas(
  items: readonly ComparativaBarItem[],
  labelA: string,
  labelB: string,
  unit: string,
  header: ChartImageHeader,
): Promise<HTMLCanvasElement> {
  const width = 960
  const height = 560
  const { canvas, ctx } = createHiDpiCanvas(width, height)
  const palette = getRuntimeBrandPalette(false)
  const { plotTop, plotBottom, paddingX } = await drawCardFrame(
    ctx,
    width,
    height,
    header,
  )

  // Leyenda superior
  const legendY = plotTop + 4
  ctx.fillStyle = palette.primary
  ctx.fillRect(paddingX, legendY - 9, 12, 12)
  ctx.fillStyle = palette.neutralText
  ctx.font = '600 12px Inter, Segoe UI, sans-serif'
  ctx.fillText(labelA, paddingX + 18, legendY + 1)

  const offsetB = paddingX + 24 + ctx.measureText(labelA).width + 24
  ctx.fillStyle = palette.secondary
  ctx.fillRect(offsetB, legendY - 9, 12, 12)
  ctx.fillStyle = palette.neutralText
  ctx.fillText(labelB, offsetB + 18, legendY + 1)

  const chartTop = plotTop + 28
  const leftAxisWidth = 64
  const plotLeft = paddingX + leftAxisWidth
  const plotRight = width - paddingX - 10
  const plotW = plotRight - plotLeft
  const plotH = plotBottom - chartTop - 32
  const chartBottom = chartTop + plotH

  const maxVal = Math.max(
    ...items.flatMap((i) => [i.valueA, i.valueB]),
    1,
  )
  const niceMax = maxVal * 1.15

  for (let i = 0; i <= 4; i += 1) {
    const ratio = i / 4
    const y = chartBottom - ratio * plotH
    ctx.strokeStyle = i === 0 ? palette.neutralMuted : '#e6e8ee'
    ctx.lineWidth = i === 0 ? 1.2 : 1
    ctx.beginPath()
    ctx.moveTo(plotLeft, y)
    ctx.lineTo(plotRight, y)
    ctx.stroke()

    ctx.fillStyle = palette.neutralMuted
    ctx.font = '500 11px Inter, Segoe UI, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(formatCompactEs(niceMax * ratio), plotLeft - 10, y + 4)
  }

  if (items.length > 0) {
    const slotW = plotW / items.length
    const barW = Math.min(28, Math.max(8, (slotW * 0.72) / 2))
    const gap = 4

    items.forEach((item, idx) => {
      const centerX = plotLeft + slotW * idx + slotW / 2
      const hA = Math.max(2, (item.valueA / niceMax) * plotH)
      const hB = Math.max(2, (item.valueB / niceMax) * plotH)

      ctx.fillStyle = palette.primary
      ctx.beginPath()
      ctx.roundRect(centerX - barW - gap / 2, chartBottom - hA, barW, hA, [3, 3, 0, 0])
      ctx.fill()

      ctx.fillStyle = palette.secondary
      ctx.beginPath()
      ctx.roundRect(centerX + gap / 2, chartBottom - hB, barW, hB, [3, 3, 0, 0])
      ctx.fill()

      ctx.fillStyle = palette.neutralMuted
      ctx.font = '500 10.5px Inter, Segoe UI, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(item.label, centerX, chartBottom + 18, slotW - 4)
    })
  }

  ctx.textAlign = 'right'
  ctx.fillStyle = palette.secondaryDark
  ctx.font = '600 10.5px Inter, Segoe UI, sans-serif'
  ctx.fillText(`Unidad: ${unit}`, plotRight, legendY + 1)
  ctx.textAlign = 'left'
  return canvas
}

export async function downloadCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 1),
  )
  if (!blob) {
    throw new Error('No se pudo generar la imagen PNG de la gráfica.')
  }
  triggerBlobDownload(blob, filename.endsWith('.png') ? filename : `${filename}.png`)
}

export function formatCanvasValue(value: number, decimals = 1): string {
  return formatNumberEs(value, decimals)
}
