import {
  formatFechaCompleta,
  formatMesNombre,
  formatMetricaValue,
  formatNumberEs,
  getMetricaConfig,
  type EstadisticasFiltroQuery,
  type EstadisticasResponse,
  type MetricaEstadistica,
} from '../models/estadisticas.model'

export function formatActividadesCount(count: number): string {
  const formatted = formatNumberEs(count, 0)
  return count === 1
    ? `${formatted} actividad realizada`
    : `${formatted} actividades realizadas`
}

export function formatTrabajosCount(count: number): string {
  const formatted = formatNumberEs(count, 0)
  return count === 1
    ? `${formatted} trabajo realizado`
    : `${formatted} trabajos realizados`
}

export function describePeriodoHumano(
  filtros: EstadisticasFiltroQuery,
  bounds?: { fechaInicioPermitida?: string | null; fechaFinPermitida?: string | null },
): string {
  if (bounds?.fechaInicioPermitida || bounds?.fechaFinPermitida) {
    const starts = [filtros.fechaInicio, bounds.fechaInicioPermitida]
    const ends = [filtros.fechaFin, bounds.fechaFinPermitida]
    if (filtros.anio) {
      const first = filtros.mes ?? 1
      const last = filtros.mes ?? 12
      starts.push(new Date(Date.UTC(filtros.anio, first - 1, 1)).toISOString().slice(0, 10))
      ends.push(new Date(Date.UTC(filtros.anio, last, 0)).toISOString().slice(0, 10))
    }
    const fechaInicio = starts.filter((v): v is string => Boolean(v)).sort().pop()
    const fechaFin = ends.filter((v): v is string => Boolean(v)).sort()[0]
    if (fechaInicio && fechaFin && fechaInicio > fechaFin) return 'Sin fechas dentro del alcance permitido'
    const range = describePeriodoHumano({ fechaInicio, fechaFin })
    return filtros.mes && !filtros.anio ? `${formatMesNombre(filtros.mes)} · ${range}` : range
  }
  if (filtros.fechaInicio && filtros.fechaFin) {
    return `Del ${formatFechaCompleta(filtros.fechaInicio)} al ${formatFechaCompleta(filtros.fechaFin)}`
  }
  if (filtros.fechaInicio) {
    return `Desde ${formatFechaCompleta(filtros.fechaInicio)}`
  }
  if (filtros.fechaFin) {
    return `Hasta ${formatFechaCompleta(filtros.fechaFin)}`
  }
  if (filtros.mes !== undefined && filtros.anio !== undefined) {
    return `${formatMesNombre(filtros.mes)} ${filtros.anio}`
  }
  if (filtros.anio !== undefined) {
    return `Año ${filtros.anio}`
  }
  if (filtros.mes !== undefined) {
    return `${formatMesNombre(filtros.mes)} (todos los años)`
  }
  return 'Histórico completo'
}

export function buildExecutiveSummaryText(
  estadisticas: EstadisticasResponse,
  filtros: EstadisticasFiltroQuery,
  periodo = describePeriodoHumano(filtros),
): string {
  const t = estadisticas.totales

  if (t.totalRegistros === 0) {
    return `No se encontraron registros operativos para el periodo "${periodo}" con los filtros seleccionados.`
  }

  const toneladas = t.kg / 1000
  const pesoTexto =
    t.kg >= 1000
      ? `${formatNumberEs(toneladas, 1)} toneladas (${formatNumberEs(t.kg, 0)} kg)`
      : `${formatNumberEs(t.kg, 1)} kg`

  const topCat = [...estadisticas.porCategoria].sort((a, b) => b.kg - a.kg)[0]
  const topCatPct =
    topCat && t.kg > 0 ? Math.round((topCat.kg / t.kg) * 1000) / 10 : null

  const partePrincipal = `En ${periodo} se registraron ${formatTrabajosCount(t.totalRegistros)} y se retiraron ${pesoTexto} de residuos (${formatNumberEs(t.m3, 1)} m³), además de ${formatNumberEs(t.ml, 0)} ml de barrido y ${formatNumberEs(t.m2, 0)} m² de área atendida.`

  if (topCat && topCatPct !== null && topCatPct > 0) {
    return `${partePrincipal} La mayor parte del peso correspondió a ${topCat.categoria} (${formatNumberEs(topCatPct, 1)}%).`
  }

  return partePrincipal
}

export function buildSeriesCaption(
  metrica: MetricaEstadistica,
  periodoLabel: string,
  points: ReadonlyArray<{ label: string; value: number }>,
  unitWord: string,
): string {
  if (points.length === 0) {
    return `Sin datos temporales registrados para ${periodoLabel}.`
  }

  const cfg = getMetricaConfig(metrica)
  let peak = points[0]
  let total = 0
  for (const p of points) {
    total += p.value
    if (p.value > peak.value) peak = p
  }
  const avg = total / points.length

  return `${periodoLabel}: se acumularon ${formatMetricaValue(total, metrica)} de ${cfg.label.toLowerCase()} en ${points.length} ${unitWord}. El punto más alto fue ${peak.label} (${formatMetricaValue(peak.value, metrica)}) con un promedio de ${formatMetricaValue(avg, metrica)}.`
}

export function buildCategoriaCaption(
  metrica: MetricaEstadistica,
  periodoLabel: string,
  rows: ReadonlyArray<{ categoria: string; valor: number; porcentaje: number }>,
): string {
  if (rows.length === 0) {
    return `Sin desglose por categoría para ${periodoLabel}.`
  }
  const top = rows[0]
  const cfg = getMetricaConfig(metrica)
  const second = rows[1]
  const base = `${periodoLabel}: ${top.categoria} concentró el ${formatNumberEs(top.porcentaje, 1)}% del total de ${cfg.label.toLowerCase()} (${formatMetricaValue(top.valor, metrica)})`
  if (second && second.porcentaje >= 1) {
    return `${base}, seguido de ${second.categoria} (${formatNumberEs(second.porcentaje, 1)}%).`
  }
  return `${base}.`
}

export function buildAccionesCaption(
  periodoLabel: string,
  totalActividades: number,
  rows: ReadonlyArray<{ clave: string; actividad: string; totalRegistros: number; porcentajePresencia: number }>,
): string {
  if (rows.length === 0 || totalActividades === 0) {
    return `Sin acciones registradas en ${periodoLabel}.`
  }
  const top = rows[0]
  return `${periodoLabel}: sobre ${formatActividadesCount(totalActividades)}, la acción más frecuente fue ${top.actividad} (${top.clave}), presente en ${formatNumberEs(top.totalRegistros, 0)} registros (${formatNumberEs(top.porcentajePresencia, 0)}%). Una misma ubicación puede incluir varias acciones.`
}
