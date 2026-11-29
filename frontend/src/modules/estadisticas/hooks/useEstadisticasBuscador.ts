import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type {
  EstadisticasBusquedaQuery,
  EstadisticasBusquedaResultado,
} from '../models/estadisticas.model'
import { estadisticasService } from '../services/estadisticas.service'

const SEARCH_DEBOUNCE_MS = 300

interface BuscadorState {
  query: EstadisticasBusquedaQuery
  resultado: EstadisticasBusquedaResultado | null
  paginaActual: number
  tamanoPagina: number
  isLoading: boolean
  error: string | null
}

type BuscadorAction =
  | { type: 'UPDATE_QUERY'; payload: Partial<EstadisticasBusquedaQuery> }
  | { type: 'TOGGLE_CATEGORIA'; payload: number }
  | { type: 'RESET_QUERY' }
  | { type: 'SET_PAGE'; payload: number }
  | { type: 'SET_PAGE_SIZE'; payload: number }
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; payload: EstadisticasBusquedaResultado }
  | { type: 'FETCH_ERROR'; payload: string }

const INITIAL_STATE: BuscadorState = {
  query: {
    texto: '',
    categoriaIds: undefined,
    noCuadrilla: undefined,
    fechaInicio: undefined,
    fechaFin: undefined,
  },
  resultado: null,
  paginaActual: 1,
  tamanoPagina: 10,
  isLoading: true,
  error: null,
}

function buscadorReducer(
  state: BuscadorState,
  action: BuscadorAction,
): BuscadorState {
  switch (action.type) {
    case 'UPDATE_QUERY':
      return {
        ...state,
        query: { ...state.query, ...action.payload },
        paginaActual: 1,
        error: null,
      }
    case 'TOGGLE_CATEGORIA': {
      const current = state.query.categoriaIds ?? []
      const exists = current.includes(action.payload)
      const next = exists
        ? current.filter((id) => id !== action.payload)
        : [...current, action.payload].sort((a, b) => a - b)
      return {
        ...state,
        query: {
          ...state.query,
          categoriaIds: next.length > 0 ? next : undefined,
        },
        paginaActual: 1,
        error: null,
      }
    }
    case 'RESET_QUERY':
      return {
        ...state,
        query: {
          texto: '',
          categoriaIds: undefined,
          noCuadrilla: undefined,
          fechaInicio: undefined,
          fechaFin: undefined,
        },
        paginaActual: 1,
        error: null,
      }
    case 'SET_PAGE':
      return { ...state, paginaActual: Math.max(1, action.payload) }
    case 'SET_PAGE_SIZE':
      return { ...state, tamanoPagina: action.payload, paginaActual: 1 }
    case 'FETCH_START':
      return { ...state, isLoading: true, error: null }
    case 'FETCH_SUCCESS':
      return {
        ...state,
        resultado: action.payload,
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

export function useEstadisticasBuscador() {
  const [state, dispatch] = useReducer(buscadorReducer, INITIAL_STATE)
  const [debouncedTexto, setDebouncedTexto] = useState(state.query.texto ?? '')
  const abortRef = useRef<AbortController | null>(null)

  const rawTexto = state.query.texto ?? ''

  useEffect(() => {
    const delay = rawTexto.trim() === '' ? 0 : SEARCH_DEBOUNCE_MS
    const timer = window.setTimeout(() => {
      setDebouncedTexto(rawTexto)
    }, delay)

    return () => {
      window.clearTimeout(timer)
    }
  }, [rawTexto])

  const effectiveQuery = useMemo<EstadisticasBusquedaQuery>(
    () => ({
      texto: debouncedTexto,
      categoriaIds: state.query.categoriaIds,
      noCuadrilla: state.query.noCuadrilla,
      fechaInicio: state.query.fechaInicio,
      fechaFin: state.query.fechaFin,
    }),
    [
      debouncedTexto,
      state.query.categoriaIds,
      state.query.noCuadrilla,
      state.query.fechaInicio,
      state.query.fechaFin,
    ],
  )

  useEffect(() => {
    const { fechaInicio, fechaFin } = effectiveQuery
    if (fechaInicio && fechaFin && fechaInicio > fechaFin) {
      dispatch({
        type: 'FETCH_ERROR',
        payload: 'La fecha inicial no puede ser mayor que la fecha final.',
      })
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    dispatch({ type: 'FETCH_START' })

    const offset = (state.paginaActual - 1) * state.tamanoPagina

    estadisticasService
      .buscarRegistros(effectiveQuery, state.tamanoPagina, offset, {
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted) return
        dispatch({ type: 'FETCH_SUCCESS', payload: res })
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        dispatch({
          type: 'FETCH_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo realizar la búsqueda de actividades.',
        })
      })

    return () => {
      controller.abort()
    }
  }, [effectiveQuery, state.paginaActual, state.tamanoPagina])

  const updateQuery = useCallback((patch: Partial<EstadisticasBusquedaQuery>) => {
    dispatch({ type: 'UPDATE_QUERY', payload: patch })
  }, [])

  const toggleCategoria = useCallback((categoriaId: number) => {
    dispatch({ type: 'TOGGLE_CATEGORIA', payload: categoriaId })
  }, [])

  const resetQuery = useCallback(() => {
    dispatch({ type: 'RESET_QUERY' })
  }, [])

  const goToPage = useCallback((page: number) => {
    dispatch({ type: 'SET_PAGE', payload: page })
  }, [])

  const changePageSize = useCallback((size: number) => {
    dispatch({ type: 'SET_PAGE_SIZE', payload: size })
  }, [])

  const totalEncontrado = state.resultado?.total ?? 0
  const totalPaginas = Math.max(1, Math.ceil(totalEncontrado / state.tamanoPagina))

  const activeFiltersCount =
    (state.query.texto?.trim() ? 1 : 0) +
    (state.query.categoriaIds?.length ? 1 : 0) +
    (state.query.noCuadrilla !== undefined ? 1 : 0) +
    (state.query.fechaInicio ? 1 : 0) +
    (state.query.fechaFin ? 1 : 0)

  return {
    query: state.query,
    resultado: state.resultado,
    paginaActual: state.paginaActual,
    tamanoPagina: state.tamanoPagina,
    totalEncontrado,
    totalPaginas,
    activeFiltersCount,
    isLoading: state.isLoading,
    error: state.error,
    updateQuery,
    toggleCategoria,
    resetQuery,
    goToPage,
    changePageSize,
  }
}
