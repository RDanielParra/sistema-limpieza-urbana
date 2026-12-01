import type {
  EstadisticasFiltroQuery,
  EstadisticasResponse,
} from '../models/estadisticas.model'

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  let text = String(value).replace(/\r\n|\r|\n/g, ' ')
  if (text.length > 0 && /^[=+\-@\t]/.test(text)) {
    text = `'${text}`
  }
  if (text.includes(',') || text.includes('"')) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function buildPeriodSuffix(filtros: EstadisticasFiltroQuery): string {
  if (filtros.fechaInicio && filtros.fechaFin) {
    return `${filtros.fechaInicio.replace(/-/g, '')}_${filtros.fechaFin.replace(/-/g, '')}`
  }
  if (filtros.anio !== undefined && filtros.mes !== undefined) {
    return `${filtros.anio}-${String(filtros.mes).padStart(2, '0')}`
  }
  if (filtros.anio !== undefined) {
    return String(filtros.anio)
  }
  if (filtros.mes !== undefined) {
    return `mes_${String(filtros.mes).padStart(2, '0')}`
  }
  return 'historico'
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportResumenEstadisticasCsv(
  estadisticas: EstadisticasResponse,
  filtros: EstadisticasFiltroQuery,
): void {
  const lines: string[] = []
  const t = estadisticas.totales

  lines.push('RESUMEN GENERAL')
  lines.push('Actividades realizadas,Barrido (ml),Área (m²),Volumen (m³),Peso (kg)')
  lines.push(
    [t.totalRegistros, t.ml, t.m2, t.m3, t.kg].map(escapeCsvCell).join(','),
  )
  lines.push('')

  lines.push('DESGLOSE POR CATEGORÍA')
  lines.push('Categoría,Actividades,Barrido (ml),Área (m²),Volumen (m³),Peso (kg)')
  for (const cat of estadisticas.porCategoria) {
    lines.push(
      [cat.categoria, cat.totalRegistros, cat.ml, cat.m2, cat.m3, cat.kg]
        .map(escapeCsvCell)
        .join(','),
    )
  }
  lines.push('')

  lines.push('DESGLOSE POR ACTIVIDAD')
  lines.push('Clave,Actividad,Registros,Barrido (ml),Área (m²),Volumen (m³),Peso (kg)')
  for (const act of estadisticas.porActividad) {
    lines.push(
      [
        act.clave,
        act.actividad,
        act.totalRegistros,
        act.ml,
        act.m2,
        act.m3,
        act.kg,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
  }
  lines.push('')

  lines.push('SERIE MENSUAL')
  lines.push('Periodo,Año,Mes,Actividades,Barrido (ml),Área (m²),Volumen (m³),Peso (kg)')
  for (const item of estadisticas.seriesPorMes) {
    lines.push(
      [
        item.periodo,
        item.anio,
        item.mes,
        item.totalRegistros,
        item.ml,
        item.m2,
        item.m3,
        item.kg,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
  }

  const csvContent = `\uFEFF${lines.join('\r\n')}`
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const filename = `resumen_estadisticas_${buildPeriodSuffix(filtros)}.csv`
  triggerBlobDownload(blob, filename)
}
