import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  formatMesesRangeForAnio,
  formatMesNombre,
  formatWeekRangeLabel,
  getWeekBoundsFromIso,
  toIsoDate,
  type DisponibilidadTemporal,
  type EstadisticasFiltroQuery,
  type EstadisticasResponse,
  type PeriodoComparativo,
  type TipoComparativa,
} from '../models/estadisticas.model'
import { estadisticasService } from '../services/estadisticas.service'

export interface ComparativaConfig {
  tipo: TipoComparativa
  mesA: number
  anioMesA: number
  mesB: number
  anioMesB: number
  semanaA: string // ISO date inside week A
  semanaB: string // ISO date inside week B
  anioA: number
  anioB: number
}

interface ComparativaState {
  config: ComparativaConfig
  syncedWithData: boolean
  resultadoA: EstadisticasResponse | null
  resultadoB: EstadisticasResponse | null
  isLoading: boolean
  error: string | null
}

type ComparativaAction =
  | { type: 'SYNC_FROM_AVAILABILITY'; payload: ComparativaConfig }
  | { type: 'SET_TIPO'; payload: TipoComparativa }
  | { type: 'UPDATE_CONFIG'; payload: Partial<ComparativaConfig> }
  | { type: 'SWAP_PERIODS' }
  | { type: 'FETCH_START' }
  | {
      type: 'FETCH_SUCCESS'
      payload: { a: EstadisticasResponse; b: EstadisticasResponse }
    }
  | { type: 'FETCH_ERROR'; payload: string }
  | { type: 'SET_EMPTY' }

function buildDefaultConfig(
  disponibilidad: DisponibilidadTemporal,
): ComparativaConfig {
  const now = new Date()
  const fallbackYear = now.getFullYear()
  const fallbackMonth = now.getMonth() + 1
  const fallbackIso = toIsoDate(now)

  const latestMonth = disponibilidad.meses[0]
  const prevMonth = disponibilidad.meses[1] ?? latestMonth

  const latestWeek = disponibilidad.semanas[0]
  const prevWeek = disponibilidad.semanas[1] ?? latestWeek

  const latestYear = disponibilidad.anios[0] ?? fallbackYear
  const prevYear = disponibilidad.anios[1] ?? latestYear

  return {
    tipo: 'mes',
    mesA: latestMonth?.mes ?? fallbackMonth,
    anioMesA: latestMonth?.anio ?? fallbackYear,
    mesB: prevMonth?.mes ?? fallbackMonth,
    anioMesB: prevMonth?.anio ?? fallbackYear,
    semanaA: latestWeek?.fechaInicio ?? fallbackIso,
    semanaB: prevWeek?.fechaInicio ?? fallbackIso,
    anioA: latestYear,
    anioB: prevYear,
  }
}

function comparativaReducer(
  state: ComparativaState,
  action: ComparativaAction,
): ComparativaState {
  switch (action.type) {
    case 'SYNC_FROM_AVAILABILITY':
      return {
        ...state,
        config: {
          ...action.payload,
          tipo: state.config.tipo,
        },
        syncedWithData: true,
      }
    case 'SET_TIPO':
      return {
        ...state,
        config: { ...state.config, tipo: action.payload },
      }
    case 'UPDATE_CONFIG':
      return {
        ...state,
        config: { ...state.config, ...action.payload },
      }
    case 'SWAP_PERIODS': {
      const c = state.config
      return {
        ...state,
        config: {
          ...c,
          mesA: c.mesB,
          anioMesA: c.anioMesB,
          mesB: c.mesA,
          anioMesB: c.anioMesA,
          semanaA: c.semanaB,
          semanaB: c.semanaA,
          anioA: c.anioB,
          anioB: c.anioA,
        },
      }
    }
    case 'FETCH_START':
      return { ...state, isLoading: true, error: null }
    case 'FETCH_SUCCESS':
      return {
        ...state,
        resultadoA: action.payload.a,
        resultadoB: action.payload.b,
        isLoading: false,
        error: null,
      }
    case 'FETCH_ERROR':
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      }
    case 'SET_EMPTY':
      return {
        ...state,
        resultadoA: null,
        resultadoB: null,
        isLoading: false,
        error: null,
      }
    default:
      return state
  }
}

function buildPeriodo(
  config: ComparativaConfig,
  slot: 'A' | 'B',
  disponibilidad: DisponibilidadTemporal,
  categoriaIds?: number[],
): PeriodoComparativo {
  const categorias =
    categoriaIds && categoriaIds.length > 0 ? categoriaIds : undefined

  if (config.tipo === 'mes') {
    const mes = slot === 'A' ? config.mesA : config.mesB
    const anio = slot === 'A' ? config.anioMesA : config.anioMesB
    const filtro: EstadisticasFiltroQuery = {
      mes,
      anio,
      categoriaIds: categorias,
    }
    return {
      label: `${formatMesNombre(mes)} ${anio}`,
      subLabel: 'Mes completo',
      filtro,
    }
  }

  if (config.tipo === 'semana') {
    const iso = slot === 'A' ? config.semanaA : config.semanaB
    const bounds = getWeekBoundsFromIso(iso)
    const filtro: EstadisticasFiltroQuery = {
      fechaInicio: bounds.fechaInicio,
      fechaFin: bounds.fechaFin,
      categoriaIds: categorias,
    }
    return {
      label: `Semana ${bounds.semanaIso} (${bounds.anioIso})`,
      subLabel: formatWeekRangeLabel(bounds.fechaInicio, bounds.fechaFin),
      filtro,
    }
  }

  const anio = slot === 'A' ? config.anioA : config.anioB
  const monthsOfYear = disponibilidad.mesesByAnio.get(anio) ?? []
  const filtro: EstadisticasFiltroQuery = { anio, categoriaIds: categorias }
  return {
    label: `Año ${anio}`,
    subLabel: formatMesesRangeForAnio(monthsOfYear, anio),
    filtro,
  }
}

export function useEstadisticasComparativa(
  categoriaIds: number[] | undefined,
  disponibilidad: DisponibilidadTemporal,
) {
  const [state, dispatch] = useReducer(
    comparativaReducer,
    disponibilidad,
    (initialDisp): ComparativaState => ({
      config: buildDefaultConfig(initialDisp),
      syncedWithData: initialDisp.isLoaded,
      resultadoA: null,
      resultadoB: null,
      isLoading: true,
      error: null,
    }),
  )
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!disponibilidad.isLoaded || state.syncedWithData) return
    dispatch({
      type: 'SYNC_FROM_AVAILABILITY',
      payload: buildDefaultConfig(disponibilidad),
    })
  }, [disponibilidad, state.syncedWithData])

  const periodoA = useMemo(
    () => buildPeriodo(state.config, 'A', disponibilidad, categoriaIds),
    [state.config, disponibilidad, categoriaIds],
  )
  const periodoB = useMemo(
    () => buildPeriodo(state.config, 'B', disponibilidad, categoriaIds),
    [state.config, disponibilidad, categoriaIds],
  )

  const hasAvailableData =
    disponibilidad.isLoaded && disponibilidad.fechas.length > 0

  useEffect(() => {
    if (!disponibilidad.isLoaded) return

    if (!hasAvailableData) {
      dispatch({ type: 'SET_EMPTY' })
      return
    }

    if (!state.syncedWithData) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    dispatch({ type: 'FETCH_START' })

    Promise.all([
      estadisticasService.obtenerEstadisticas(periodoA.filtro, {
        signal: controller.signal,
      }),
      estadisticasService.obtenerEstadisticas(periodoB.filtro, {
        signal: controller.signal,
      }),
    ])
      .then(([a, b]) => {
        if (controller.signal.aborted) return
        dispatch({ type: 'FETCH_SUCCESS', payload: { a, b } })
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        dispatch({
          type: 'FETCH_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo generar la comparativa de periodos.',
        })
      })

    return () => {
      controller.abort()
    }
  }, [
    disponibilidad.isLoaded,
    hasAvailableData,
    state.syncedWithData,
    periodoA.filtro,
    periodoB.filtro,
  ])

  const setTipo = useCallback((tipo: TipoComparativa) => {
    dispatch({ type: 'SET_TIPO', payload: tipo })
  }, [])

  const updateConfig = useCallback((patch: Partial<ComparativaConfig>) => {
    dispatch({ type: 'UPDATE_CONFIG', payload: patch })
  }, [])

  const swapPeriods = useCallback(() => {
    dispatch({ type: 'SWAP_PERIODS' })
  }, [])

  return {
    config: state.config,
    periodoA,
    periodoB,
    resultadoA: state.resultadoA,
    resultadoB: state.resultadoB,
    isLoading: state.isLoading,
    error: state.error,
    hasAvailableData,
    setTipo,
    updateConfig,
    swapPeriods,
  }
}
