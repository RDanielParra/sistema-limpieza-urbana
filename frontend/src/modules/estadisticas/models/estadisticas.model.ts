export interface EstadisticasFiltroQuery {
  fechaInicio?: string
  fechaFin?: string
  mes?: number
  anio?: number
  categoriaIds?: number[]
}

export interface EstadisticasBusquedaQuery {
  texto?: string
  categoriaIds?: number[]
  noCuadrilla?: number
  fechaInicio?: string
  fechaFin?: string
}

export interface EstadisticasBusquedaResultado {
  items: RegistroOperativoConsultaDto[]
  total: number
  totales: TotalesAcumuladosDto
}

export interface RegistrosPaginadosResponse extends EstadisticasBusquedaResultado {
  limite: number
  offset: number
}

export interface TotalesAcumuladosDto {
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface EstadisticaCategoriaDto {
  categoriaId: number
  categoria: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface EstadisticaActividadDto {
  actividadId: number
  clave: string
  actividad: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface SerieFechaDto {
  fecha: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface SerieMesDto {
  anio: number
  mes: number
  periodo: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface CategoriaCatalogoDto {
  id: number
  nombre: string
  descripcion: string | null
}

export interface EstadisticasResponse {
  totales: TotalesAcumuladosDto
  porCategoria: EstadisticaCategoriaDto[]
  porActividad: EstadisticaActividadDto[]
  seriesPorFecha: SerieFechaDto[]
  seriesPorMes: SerieMesDto[]
}

export interface RegistroOperativoConsultaDto {
  id: number
  cargaId: number
  fecha: string
  noCuadrilla: number | null
  ubicacion: string
  solicitadoRaw: string
  numeroOficio: string | null
  categoria: string
  actividades: string[]
  ml: number
  m2: number
  m3: number
  kg: number
}

export type MetricaEstadistica = 'kg' | 'm3' | 'ml' | 'm2' | 'totalRegistros'

export type SerieTemporalModo = 'mes' | 'semana' | 'fecha'

export type FiltroTemporalModo = 'mes' | 'rango' | 'anio'

export type TipoComparativa = 'mes' | 'semana' | 'anio'

export interface SerieSemanaDto {
  semanaKey: string
  label: string
  fullLabel: string
  fechaInicio: string
  fechaFin: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface PeriodoComparativo {
  label: string
  subLabel: string
  filtro: EstadisticasFiltroQuery
}

export type EstadisticasFilterField =
  | 'fechaInicio'
  | 'fechaFin'
  | 'mes'
  | 'anio'
  | null

export interface EstadisticasFilterFormValues {
  fechaInicio: string
  fechaFin: string
  mes: string
  anio: string
  categoriaIds: number[]
}

export interface EstadisticasFilterFormState {
  status: 'idle' | 'applied' | 'error'
  error: string | null
  fieldError: EstadisticasFilterField
  values: EstadisticasFilterFormValues
}

export interface EstadisticasState {
  filtros: EstadisticasFiltroQuery
  filtrosCargados: EstadisticasFiltroQuery | null
  categorias: CategoriaCatalogoDto[]
  disponibilidad: DisponibilidadTemporal
  estadisticas: EstadisticasResponse | null
  porCategoriaPeriodo: EstadisticaCategoriaDto[]
  registros: RegistroOperativoConsultaDto[]
  metricaActiva: MetricaEstadistica
  modoSerie: SerieTemporalModo
  paginaActual: number
  tamanoPagina: number
  isLoadingDashboard: boolean
  isLoadingRegistros: boolean
  isLoadingCategorias: boolean
  errorDashboard: string | null
  errorRegistros: string | null
  ultimaActualizacion: string | null
}

export type EstadisticasAction =
  | { type: 'LOAD_CATEGORIAS_START' }
  | { type: 'LOAD_CATEGORIAS_SUCCESS'; payload: CategoriaCatalogoDto[] }
  | { type: 'LOAD_CATEGORIAS_ERROR'; payload: string }
  | { type: 'APPLY_FILTERS'; payload: EstadisticasFiltroQuery }
  | { type: 'RESET_FILTERS' }
  | { type: 'FETCH_DASHBOARD_START' }
  | {
      type: 'FETCH_DASHBOARD_SUCCESS'
      payload: {
        filtros: EstadisticasFiltroQuery
        estadisticas: EstadisticasResponse
        porCategoriaPeriodo?: EstadisticaCategoriaDto[]
        registros: RegistroOperativoConsultaDto[]
        disponibilidad?: DisponibilidadTemporal
        updatedAt: string
      }
    }
  | { type: 'FETCH_DASHBOARD_ERROR'; payload: string }
  | { type: 'FETCH_REGISTROS_START'; payload: { pagina: number; tamanoPagina: number } }
  | { type: 'FETCH_REGISTROS_SUCCESS'; payload: RegistroOperativoConsultaDto[] }
  | { type: 'FETCH_REGISTROS_ERROR'; payload: string }
  | { type: 'SET_METRICA'; payload: MetricaEstadistica }
  | { type: 'SET_MODO_SERIE'; payload: SerieTemporalModo }
  | { type: 'CLEAR_ERRORS' }

export interface MetricaConfig {
  key: MetricaEstadistica
  label: string
  shortLabel: string
  unit: string
  description: string
  decimals: number
}

export const METRICAS_CONFIG: readonly MetricaConfig[] = [
  {
    key: 'kg',
    label: 'Basura recolectada',
    shortLabel: 'Kilogramos',
    unit: 'kg',
    description: 'Peso total de residuos retirados',
    decimals: 1,
  },
  {
    key: 'm3',
    label: 'Volumen retirado',
    shortLabel: 'Metros cúbicos',
    unit: 'm³',
    description: 'Residuos, ramas y escombro',
    decimals: 1,
  },
  {
    key: 'ml',
    label: 'Barrido de calles',
    shortLabel: 'Metros lineales',
    unit: 'ml',
    description: 'Vialidades y camellones barridos',
    decimals: 0,
  },
  {
    key: 'm2',
    label: 'Área atendida',
    shortLabel: 'Metros cuadrados',
    unit: 'm²',
    description: 'Chapoleo y deshierbe',
    decimals: 0,
  },
  {
    key: 'totalRegistros',
    label: 'Trabajos realizados',
    shortLabel: 'Trabajos realizados',
    unit: 'act.',
    description: 'Ubicaciones atendidas',
    decimals: 0,
  },
] as const

export const PAGE_SIZE_OPTIONS = [10, 25, 50] as const

export const ANIOS_DISPONIBLES = [2026, 2025] as const

export const MESES_CATALOGO = [
  { value: 1, label: 'Enero', short: 'Ene' },
  { value: 2, label: 'Febrero', short: 'Feb' },
  { value: 3, label: 'Marzo', short: 'Mar' },
  { value: 4, label: 'Abril', short: 'Abr' },
  { value: 5, label: 'Mayo', short: 'May' },
  { value: 6, label: 'Junio', short: 'Jun' },
  { value: 7, label: 'Julio', short: 'Jul' },
  { value: 8, label: 'Agosto', short: 'Ago' },
  { value: 9, label: 'Septiembre', short: 'Sep' },
  { value: 10, label: 'Octubre', short: 'Oct' },
  { value: 11, label: 'Noviembre', short: 'Nov' },
  { value: 12, label: 'Diciembre', short: 'Dic' },
] as const

export const ACTIVIDADES_CATALOGO = [
  { id: 1, clave: 'BM', nombre: 'Barrido Manual' },
  { id: 2, clave: 'CZ', nombre: 'Chapoleo / Deshierbe' },
  { id: 3, clave: 'PB', nombre: 'Papeleo / Basura' },
  { id: 4, clave: 'LB', nombre: 'Levantamiento de Basura' },
  { id: 5, clave: 'LE', nombre: 'Levantamiento de Escombro' },
  { id: 6, clave: 'LT', nombre: 'Levantamiento de Tierra' },
  { id: 7, clave: 'LR', nombre: 'Levantamiento de Rama' },
  { id: 8, clave: 'LM', nombre: 'Lavado de Muros' },
  { id: 9, clave: 'LA', nombre: 'Levantamiento de Árboles' },
] as const

export const ACCIONES_CATALOGO = ACTIVIDADES_CATALOGO

export function getMetricaConfig(metrica: MetricaEstadistica): MetricaConfig {
  return (
    METRICAS_CONFIG.find((item) => item.key === metrica) ?? METRICAS_CONFIG[0]
  )
}

export function formatNumberEs(value: number, maxDecimals = 2): string {
  return value.toLocaleString('es-MX', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  })
}

export function formatCompactEs(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString('es-MX', { maximumFractionDigits: 1 })}M`
  }
  if (Math.abs(value) >= 10_000) {
    return `${(value / 1_000).toLocaleString('es-MX', { maximumFractionDigits: 1 })}k`
  }
  return value.toLocaleString('es-MX', { maximumFractionDigits: 1 })
}

export function formatMetricaValue(
  value: number,
  metrica: MetricaEstadistica,
): string {
  const config = getMetricaConfig(metrica)
  return `${formatNumberEs(value, config.decimals)} ${config.unit}`
}

export function formatPeriodoLabel(periodo: string): string {
  const [anioStr, mesStr] = periodo.split('-')
  const mesNum = Number(mesStr)
  const mesItem = MESES_CATALOGO.find((m) => m.value === mesNum)
  if (!mesItem || !anioStr) return periodo
  return `${mesItem.short} ${anioStr.slice(-2)}`
}

export function formatMesNombre(mes: number): string {
  return MESES_CATALOGO.find((m) => m.value === mes)?.label ?? String(mes)
}

export function formatFechaCorta(fechaIso: string): string {
  const [anioStr, mesStr, diaStr] = fechaIso.split('-')
  const mesItem = MESES_CATALOGO.find((m) => m.value === Number(mesStr))
  if (!mesItem || !diaStr || !anioStr) return fechaIso
  return `${diaStr} ${mesItem.short}`
}

export function formatFechaCompleta(fechaIso: string): string {
  const [anioStr, mesStr, diaStr] = fechaIso.split('-')
  const mesItem = MESES_CATALOGO.find((m) => m.value === Number(mesStr))
  if (!mesItem || !diaStr || !anioStr) return fechaIso
  return `${diaStr} ${mesItem.short} ${anioStr}`
}

export function parseIsoDate(fechaIso: string): Date | null {
  const parts = fechaIso.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) {
    return null
  }
  const [anio, mes, dia] = parts
  const date = new Date(anio, mes - 1, dia)
  if (
    date.getFullYear() !== anio ||
    date.getMonth() !== mes - 1 ||
    date.getDate() !== dia
  ) {
    return null
  }
  return date
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Devuelve el rango lunes-domingo y el número de semana ISO para una fecha YYYY-MM-DD.
 */
export function getWeekBoundsFromIso(fechaIso: string): {
  fechaInicio: string
  fechaFin: string
  semanaIso: number
  anioIso: number
  semanaKey: string
} {
  const base = parseIsoDate(fechaIso) ?? new Date(2026, 9, 1)
  const day = base.getDay()
  const diffToMonday = day === 0 ? -6 : 1 - day

  const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diffToMonday)
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)

  // Número de semana ISO 8601
  const thursday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3)
  const anioIso = thursday.getFullYear()
  const jan4 = new Date(anioIso, 0, 4)
  const jan4Day = jan4.getDay() === 0 ? 7 : jan4.getDay()
  const week1Monday = new Date(anioIso, 0, 4 - (jan4Day - 1))
  const diffDays = Math.round(
    (monday.getTime() - week1Monday.getTime()) / (24 * 60 * 60 * 1000),
  )
  const semanaIso = Math.floor(diffDays / 7) + 1
  const semanaKey = `${anioIso}-W${String(semanaIso).padStart(2, '0')}`

  return {
    fechaInicio: toIsoDate(monday),
    fechaFin: toIsoDate(sunday),
    semanaIso,
    anioIso,
    semanaKey,
  }
}

export function formatWeekRangeLabel(fechaInicio: string, fechaFin: string): string {
  const [y1, m1, d1] = fechaInicio.split('-')
  const [y2, m2, d2] = fechaFin.split('-')
  const mes1 = MESES_CATALOGO.find((m) => m.value === Number(m1))?.short ?? m1
  const mes2 = MESES_CATALOGO.find((m) => m.value === Number(m2))?.short ?? m2
  if (y1 === y2 && m1 === m2) {
    return `${Number(d1)}–${Number(d2)} ${mes1} ${y1}`
  }
  if (y1 === y2) {
    return `${Number(d1)} ${mes1} – ${Number(d2)} ${mes2} ${y1}`
  }
  return `${Number(d1)} ${mes1} ${y1} – ${Number(d2)} ${mes2} ${y2}`
}

export function agruparSeriesPorSemana(
  seriesPorFecha: readonly SerieFechaDto[],
): SerieSemanaDto[] {
  const weekMap = new Map<string, SerieSemanaDto>()

  for (const item of seriesPorFecha) {
    const bounds = getWeekBoundsFromIso(item.fecha)
    const existing = weekMap.get(bounds.semanaKey)
    if (existing) {
      existing.totalRegistros += item.totalRegistros
      existing.ml = Math.round((existing.ml + item.ml) * 100) / 100
      existing.m2 = Math.round((existing.m2 + item.m2) * 100) / 100
      existing.m3 = Math.round((existing.m3 + item.m3) * 100) / 100
      existing.kg = Math.round((existing.kg + item.kg) * 100) / 100
    } else {
      weekMap.set(bounds.semanaKey, {
        semanaKey: bounds.semanaKey,
        label: `S${bounds.semanaIso} (${formatFechaCorta(bounds.fechaInicio)})`,
        fullLabel: `Semana ${bounds.semanaIso} · ${formatWeekRangeLabel(bounds.fechaInicio, bounds.fechaFin)}`,
        fechaInicio: bounds.fechaInicio,
        fechaFin: bounds.fechaFin,
        totalRegistros: item.totalRegistros,
        ml: item.ml,
        m2: item.m2,
        m3: item.m3,
        kg: item.kg,
      })
    }
  }

  return Array.from(weekMap.values()).sort((a, b) =>
    a.fechaInicio.localeCompare(b.fechaInicio),
  )
}

export function countActiveFilters(filtros: EstadisticasFiltroQuery): number {
  let count = 0
  if (filtros.fechaInicio) count += 1
  if (filtros.fechaFin) count += 1
  if (filtros.mes !== undefined) count += 1
  if (filtros.anio !== undefined) count += 1
  if (filtros.categoriaIds && filtros.categoriaIds.length > 0) count += 1
  return count
}

export function inferFiltroTemporalModo(
  filtros: EstadisticasFiltroQuery,
): FiltroTemporalModo {
  if (filtros.fechaInicio || filtros.fechaFin) return 'rango'
  if (filtros.mes !== undefined) return 'mes'
  if (filtros.anio !== undefined) return 'anio'
  return 'mes'
}

export function calculatePercentDelta(
  current: number,
  previous: number,
): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null
  }
  return ((current - previous) / Math.abs(previous)) * 100
}

export interface MesDisponible {
  anio: number
  mes: number
  periodo: string
}

export interface DisponibilidadTemporal {
  isLoaded: boolean
  fechas: readonly string[]
  fechasSet: ReadonlySet<string>
  semanas: readonly SerieSemanaDto[]
  semanasKeysSet: ReadonlySet<string>
  meses: readonly MesDisponible[]
  mesesByAnio: ReadonlyMap<number, readonly number[]>
  anios: readonly number[]
  minFecha: string | null
  maxFecha: string | null
}

export const EMPTY_DISPONIBILIDAD_TEMPORAL: DisponibilidadTemporal = {
  isLoaded: false,
  fechas: [],
  fechasSet: new Set<string>(),
  semanas: [],
  semanasKeysSet: new Set<string>(),
  meses: [],
  mesesByAnio: new Map<number, readonly number[]>(),
  anios: [],
  minFecha: null,
  maxFecha: null,
}

export function buildDisponibilidadTemporal(
  estadisticas: EstadisticasResponse,
): DisponibilidadTemporal {
  const fechas = Array.from(
    new Set(
      estadisticas.seriesPorFecha
        .filter((item) => item.totalRegistros > 0)
        .map((item) => item.fecha),
    ),
  ).sort((a, b) => a.localeCompare(b))

  const fechasSet = new Set<string>(fechas)

  const semanas = agruparSeriesPorSemana(
    estadisticas.seriesPorFecha.filter((item) => item.totalRegistros > 0),
  ).sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio))

  const semanasKeysSet = new Set<string>(semanas.map((s) => s.semanaKey))

  const mesesMap = new Map<string, MesDisponible>()
  for (const item of estadisticas.seriesPorMes) {
    if (item.totalRegistros <= 0) continue
    const periodo =
      item.periodo || `${item.anio}-${String(item.mes).padStart(2, '0')}`
    mesesMap.set(periodo, { anio: item.anio, mes: item.mes, periodo })
  }

  if (mesesMap.size === 0 && fechas.length > 0) {
    for (const fecha of fechas) {
      const [anioStr, mesStr] = fecha.split('-')
      const anio = Number(anioStr)
      const mes = Number(mesStr)
      if (!Number.isInteger(anio) || !Number.isInteger(mes)) continue
      const periodo = `${anioStr}-${mesStr}`
      if (!mesesMap.has(periodo)) {
        mesesMap.set(periodo, { anio, mes, periodo })
      }
    }
  }

  const meses = Array.from(mesesMap.values()).sort((a, b) =>
    b.periodo.localeCompare(a.periodo),
  )

  const mesesByAnioRaw = new Map<number, number[]>()
  for (const item of meses) {
    const list = mesesByAnioRaw.get(item.anio) ?? []
    if (!list.includes(item.mes)) {
      list.push(item.mes)
    }
    mesesByAnioRaw.set(item.anio, list)
  }

  const mesesByAnio = new Map<number, readonly number[]>()
  for (const [anio, list] of mesesByAnioRaw.entries()) {
    mesesByAnio.set(
      anio,
      list.sort((a, b) => a - b),
    )
  }

  const anios = Array.from(mesesByAnio.keys()).sort((a, b) => b - a)

  return {
    isLoaded: true,
    fechas,
    fechasSet,
    semanas,
    semanasKeysSet,
    meses,
    mesesByAnio,
    anios,
    minFecha: fechas[0] ?? null,
    maxFecha: fechas[fechas.length - 1] ?? null,
  }
}

export function formatMesesRangeForAnio(
  mesesDelAnio: readonly number[],
  anio: number,
): string {
  if (mesesDelAnio.length === 0) return `Sin registros en ${anio}`
  const sorted = [...mesesDelAnio].sort((a, b) => a - b)
  if (sorted.length === 1) {
    return `${formatMesNombre(sorted[0])} ${anio}`
  }
  return `${formatMesNombre(sorted[0])} a ${formatMesNombre(sorted[sorted.length - 1])} ${anio} (${sorted.length} meses)`
}

export interface AdaptiveSeriesConfig {
  recommendedModo: SerieTemporalModo
  availableModos: SerieTemporalModo[]
  spanDays: number
}

/**
 * Determina la agrupación temporal óptima (día, semana o mes) y las opciones
 * relevantes según la amplitud del periodo consultado.
 */
export function getAdaptiveSeriesConfig(
  filtros: EstadisticasFiltroQuery,
  estadisticas: EstadisticasResponse | null,
): AdaptiveSeriesConfig {
  const seriesFecha = estadisticas?.seriesPorFecha ?? []
  const seriesMes = estadisticas?.seriesPorMes ?? []
  const uniqueWeeks = agruparSeriesPorSemana(seriesFecha).length

  let spanDays = 0

  if (filtros.fechaInicio && filtros.fechaFin) {
    const start = parseIsoDate(filtros.fechaInicio)
    const end = parseIsoDate(filtros.fechaFin)
    if (start && end && end >= start) {
      spanDays =
        Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1
    }
  } else if (filtros.mes !== undefined && filtros.anio !== undefined) {
    spanDays = new Date(filtros.anio, filtros.mes, 0).getDate()
  } else if (seriesFecha.length >= 2) {
    const first = parseIsoDate(seriesFecha[0].fecha)
    const last = parseIsoDate(seriesFecha[seriesFecha.length - 1].fecha)
    if (first && last && last >= first) {
      spanDays =
        Math.round((last.getTime() - first.getTime()) / (24 * 60 * 60 * 1000)) + 1
    }
  } else if (seriesFecha.length === 1) {
    spanDays = 1
  }

  const canShowMes = seriesMes.length >= 2 && spanDays > 35
  const canShowSemana = uniqueWeeks >= 2 && spanDays > 10
  const canShowFecha =
    (spanDays <= 120 && seriesFecha.length <= 90) ||
    (!canShowMes && !canShowSemana)

  const availableModos: SerieTemporalModo[] = []
  if (canShowMes) availableModos.push('mes')
  if (canShowSemana) availableModos.push('semana')
  if (canShowFecha) availableModos.push('fecha')

  const recommendedModo: SerieTemporalModo =
    spanDays > 90 && canShowMes
      ? 'mes'
      : spanDays > 35 && canShowSemana
        ? 'semana'
        : canShowFecha
          ? 'fecha'
          : (availableModos[0] ?? 'mes')

  return {
    recommendedModo,
    availableModos,
    spanDays,
  }
}
