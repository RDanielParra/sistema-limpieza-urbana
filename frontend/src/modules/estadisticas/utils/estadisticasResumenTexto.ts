import { USER_ROLES, type UserRole } from '../../auth/models/auth.model'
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

export interface UsuarioAlcanceFecha {
  rol: UserRole
  fechaInicioPermitida?: string | null
  fechaFinPermitida?: string | null
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function getMonthDateBounds(anio: number, mes: number): { start: string; end: string } {
  const lastDay = new Date(anio, mes, 0).getDate()
  return {
    start: `${anio}-${pad2(mes)}-01`,
    end: `${anio}-${pad2(mes)}-${pad2(lastDay)}`,
  }
}

function maxIsoDate(a?: string, b?: string): string | undefined {
  if (a && b) return a >= b ? a : b
  return a ?? b
}

function minIsoDate(a?: string, b?: string): string | undefined {
  if (a && b) return a <= b ? a : b
  return a ?? b
}

export function areFiltrosEqual(
  a: EstadisticasFiltroQuery | null,
  b: EstadisticasFiltroQuery | null,
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (
    (a.fechaInicio ?? '') !== (b.fechaInicio ?? '') ||
    (a.fechaFin ?? '') !== (b.fechaFin ?? '') ||
    a.mes !== b.mes ||
    a.anio !== b.anio
  ) {
    return false
  }
  const catsA = a.categoriaIds ?? []
  const catsB = b.categoriaIds ?? []
  if (catsA.length !== catsB.length) return false
  const sortedA = [...catsA].sort((x, y) => x - y)
  const sortedB = [...catsB].sort((x, y) => x - y)
  return sortedA.every((id, idx) => id === sortedB[idx])
}

/**
 * Intersecta los filtros activos con el alcance de fechas permitido para usuarios Analista,
 * evitando mostrar "Histórico completo" o rangos fuera de su permiso en resúmenes y PDF.
 */
export function computeEffectiveFiltrosForUser(
  filtros: EstadisticasFiltroQuery,
  usuario?: UsuarioAlcanceFecha | null,
): EstadisticasFiltroQuery {
  if (
    !usuario ||
    usuario.rol !== USER_ROLES.ANALISTA ||
    (!usuario.fechaInicioPermitida && !usuario.fechaFinPermitida)
  ) {
    return filtros
  }

  const allowedStart = usuario.fechaInicioPermitida || undefined
  const allowedEnd = usuario.fechaFinPermitida || undefined

  if (filtros.fechaInicio || filtros.fechaFin) {
    const effStart = maxIsoDate(filtros.fechaInicio, allowedStart)
    const effEnd = minIsoDate(filtros.fechaFin, allowedEnd)
    if (effStart && effEnd && effStart > effEnd) {
      return {
        ...filtros,
        fechaInicio: allowedStart ?? filtros.fechaInicio,
        fechaFin: allowedEnd ?? filtros.fechaFin,
      }
    }
    return {
      ...filtros,
      fechaInicio: effStart,
      fechaFin: effEnd,
    }
  }

  if (filtros.anio !== undefined && filtros.mes !== undefined) {
    const { start, end } = getMonthDateBounds(filtros.anio, filtros.mes)
    const effStart = maxIsoDate(start, allowedStart) ?? start
    const effEnd = minIsoDate(end, allowedEnd) ?? end
    if (effStart === start && effEnd === end) {
      return filtros
    }
    if (effStart > effEnd) {
      return {
        ...filtros,
        fechaInicio: allowedStart,
        fechaFin: allowedEnd,
        mes: undefined,
        anio: undefined,
      }
    }
    return {
      ...filtros,
      fechaInicio: effStart,
      fechaFin: effEnd,
      mes: undefined,
      anio: undefined,
    }
  }

  if (filtros.anio !== undefined) {
    const start = `${filtros.anio}-01-01`
    const end = `${filtros.anio}-12-31`
    const effStart = maxIsoDate(start, allowedStart) ?? start
    const effEnd = minIsoDate(end, allowedEnd) ?? end
    if (effStart === start && effEnd === end) {
      return filtros
    }
    if (effStart > effEnd) {
      return {
        ...filtros,
        fechaInicio: allowedStart,
        fechaFin: allowedEnd,
        mes: undefined,
        anio: undefined,
      }
    }
    return {
      ...filtros,
      fechaInicio: effStart,
      fechaFin: effEnd,
      mes: undefined,
      anio: undefined,
    }
  }

  return {
    ...filtros,
    fechaInicio: allowedStart,
    fechaFin: allowedEnd,
  }
}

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

export function describePeriodoHumano(filtros: EstadisticasFiltroQuery): string {
  if (filtros.mes !== undefined && filtros.anio === undefined) {
    if (filtros.fechaInicio && filtros.fechaFin) {
      return `${formatMesNombre(filtros.mes)} (del ${formatFechaCompleta(filtros.fechaInicio)} al ${formatFechaCompleta(filtros.fechaFin)})`
    }
    if (filtros.fechaInicio) {
      return `${formatMesNombre(filtros.mes)} (desde ${formatFechaCompleta(filtros.fechaInicio)})`
    }
    if (filtros.fechaFin) {
      return `${formatMesNombre(filtros.mes)} (hasta ${formatFechaCompleta(filtros.fechaFin)})`
    }
    return `${formatMesNombre(filtros.mes)} (todos los años)`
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
  return 'Histórico completo'
}

export function buildExecutiveSummaryText(
  estadisticas: EstadisticasResponse,
  filtros: EstadisticasFiltroQuery,
): string {
  const t = estadisticas.totales
  const periodo = describePeriodoHumano(filtros)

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
