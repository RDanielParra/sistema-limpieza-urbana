import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  formatMesNombre,
  formatWeekRangeLabel,
  getWeekBoundsFromIso,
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
  resultadoA: EstadisticasResponse | null
  resultadoB: EstadisticasResponse | null
  isLoading: boolean
  error: string | null
}

type ComparativaAction =
  | { type: 'SET_TIPO'; payload: TipoComparativa }
  | { type: 'UPDATE_CONFIG'; payload: Partial<ComparativaConfig> }
  | { type: 'SWAP_PERIODS' }
  | { type: 'FETCH_START' }
  | {
      type: 'FETCH_SUCCESS'
      payload: { a: EstadisticasResponse; b: EstadisticasResponse }
    }
  | { type: 'FETCH_ERROR'; payload: string }

const INITIAL_CONFIG: ComparativaConfig = {
  tipo: 'mes',
  mesA: 10,
  anioMesA: 2026,
  mesB: 9,
  anioMesB: 2026,
  semanaA: '2026-10-19',
  semanaB: '2026-10-12',
  anioA: 2026,
  anioB: 2025,
}

const INITIAL_STATE: ComparativaState = {
  config: INITIAL_CONFIG,
  resultadoA: null,
  resultadoB: null,
  isLoading: true,
  error: null,
}

function comparativaReducer(
  state: ComparativaState,
  action: ComparativaAction,
): ComparativaState {
  switch (action.type) {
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
    default:
      return state
  }
}

function buildPeriodo(
  config: ComparativaConfig,
  slot: 'A' | 'B',
  categoriaIds?: number[],
): PeriodoComparativo {
  const categorias =
    categoriaIds && categoriaIds.length > 0 ? categoriaIds : undefined

  if (config.tipo === 'mes') {
    const mes = slot === 'A' ? config.mesA : config.mesB
    const anio = slot === 'A' ? config.anioMesA : config.anioMesB
    const filtro: EstadisticasFiltroQuery = { mes, anio, categoriaIds: categorias }
    return {
      label: `${formatMesNombre(mes)} ${anio}`,
      subLabel: `Mes completo`,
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
  const filtro: EstadisticasFiltroQuery = { anio, categoriaIds: categorias }
  return {
    label: `Año ${anio}`,
    subLabel: anio === 2026 ? 'Ene – Oct 2026' : 'Jul – Dic 2025',
    filtro,
  }
}

export function useEstadisticasComparativa(categoriaIds?: number[]) {
  const [state, dispatch] = useReducer(comparativaReducer, INITIAL_STATE)
  const abortRef = useRef<AbortController | null>(null)

  const periodoA = useMemo(
    () => buildPeriodo(state.config, 'A', categoriaIds),
    [state.config, categoriaIds],
  )
  const periodoB = useMemo(
    () => buildPeriodo(state.config, 'B', categoriaIds),
    [state.config, categoriaIds],
  )

  useEffect(() => {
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
  }, [periodoA.filtro, periodoB.filtro])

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
    setTipo,
    updateConfig,
    swapPeriods,
  }
}
