import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react'
import {
  buildDisponibilidadTemporal,
  countActiveFilters,
  type EstadisticasFiltroQuery,
  type MetricaEstadistica,
  type SerieTemporalModo,
} from '../models/estadisticas.model'
import {
  estadisticasReducer,
  INITIAL_ESTADISTICAS_STATE,
} from '../reducers/estadisticas.reducer'
import { estadisticasService } from '../services/estadisticas.service'
import {
  EstadisticasContext,
  type EstadisticasContextValue,
} from './estadisticas.context'

interface EstadisticasProviderProps {
  children: ReactNode
}

function formatCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

const CATEGORY_TOGGLE_DEBOUNCE_MS = 180

export function EstadisticasProvider({ children }: EstadisticasProviderProps) {
  const [state, dispatch] = useReducer(
    estadisticasReducer,
    INITIAL_ESTADISTICAS_STATE,
  )

  const dashboardAbortRef = useRef<AbortController | null>(null)
  const registrosAbortRef = useRef<AbortController | null>(null)
  const filterDebounceRef = useRef<number | null>(null)
  const tableSectionRef = useRef<HTMLElement | null>(null)

  const clearFilterDebounce = useCallback(() => {
    if (filterDebounceRef.current !== null) {
      window.clearTimeout(filterDebounceRef.current)
      filterDebounceRef.current = null
    }
  }, [])

  const latestFiltrosRef = useRef<EstadisticasFiltroQuery>(state.filtros)
  const latestPageSizeRef = useRef<number>(state.tamanoPagina)

  useEffect(() => {
    latestFiltrosRef.current = state.filtros
  }, [state.filtros])

  useEffect(() => {
    latestPageSizeRef.current = state.tamanoPagina
  }, [state.tamanoPagina])

  const loadDashboardData = useCallback(
    async (
      filtros: EstadisticasFiltroQuery,
      tamanoPagina: number,
      refreshDisponibilidad = false,
    ) => {
      dashboardAbortRef.current?.abort()
      registrosAbortRef.current?.abort()

      const controller = new AbortController()
      dashboardAbortRef.current = controller

      dispatch({ type: 'FETCH_DASHBOARD_START' })

      try {
        const hasActiveFilters = countActiveFilters(filtros) > 0
        const [estadisticas, registros, estadisticasGlobales] =
          await Promise.all([
            estadisticasService.obtenerEstadisticas(filtros, {
              signal: controller.signal,
            }),
            estadisticasService.listarRegistros(filtros, tamanoPagina, 0, {
              signal: controller.signal,
            }),
            refreshDisponibilidad && hasActiveFilters
              ? estadisticasService.obtenerEstadisticas(
                  {},
                  { signal: controller.signal },
                )
              : Promise.resolve(null),
          ])

        if (controller.signal.aborted) return

        const disponibilidad = !hasActiveFilters
          ? buildDisponibilidadTemporal(estadisticas)
          : estadisticasGlobales
            ? buildDisponibilidadTemporal(estadisticasGlobales)
            : undefined

        dispatch({
          type: 'FETCH_DASHBOARD_SUCCESS',
          payload: {
            filtros,
            estadisticas,
            registros,
            disponibilidad,
            updatedAt: formatCurrentTimeLabel(),
          },
        })
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudieron consultar las estadísticas operativas.'
        dispatch({ type: 'FETCH_DASHBOARD_ERROR', payload: message })
      }
    },
    [],
  )

  useEffect(() => {
    const categoriasController = new AbortController()

    dispatch({ type: 'LOAD_CATEGORIAS_START' })
    estadisticasService
      .obtenerCategorias({ signal: categoriasController.signal })
      .then((categorias) => {
        if (categoriasController.signal.aborted) return
        dispatch({ type: 'LOAD_CATEGORIAS_SUCCESS', payload: categorias })
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        dispatch({
          type: 'LOAD_CATEGORIAS_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo cargar el catálogo de categorías.',
        })
      })

    void loadDashboardData({}, INITIAL_ESTADISTICAS_STATE.tamanoPagina)

    return () => {
      clearFilterDebounce()
      categoriasController.abort()
      dashboardAbortRef.current?.abort()
      registrosAbortRef.current?.abort()
    }
  }, [clearFilterDebounce, loadDashboardData])

  const applyFilters = useCallback(
    async (filtros: EstadisticasFiltroQuery) => {
      clearFilterDebounce()
      latestFiltrosRef.current = filtros
      dispatch({ type: 'APPLY_FILTERS', payload: filtros })
      await loadDashboardData(filtros, latestPageSizeRef.current)
    },
    [clearFilterDebounce, loadDashboardData],
  )

  const resetFilters = useCallback(async () => {
    clearFilterDebounce()
    latestFiltrosRef.current = {}
    dispatch({ type: 'RESET_FILTERS' })
    await loadDashboardData({}, latestPageSizeRef.current)
  }, [clearFilterDebounce, loadDashboardData])

  const toggleCategoryFilter = useCallback(
    async (categoriaId: number) => {
      const currentIds = latestFiltrosRef.current.categoriaIds ?? []
      const exists = currentIds.includes(categoriaId)
      const nextIds = exists
        ? currentIds.filter((id) => id !== categoriaId)
        : [...currentIds, categoriaId].sort((a, b) => a - b)

      const nextFiltros: EstadisticasFiltroQuery = {
        ...latestFiltrosRef.current,
        categoriaIds: nextIds.length > 0 ? nextIds : undefined,
      }

      clearFilterDebounce()
      latestFiltrosRef.current = nextFiltros
      dispatch({ type: 'APPLY_FILTERS', payload: nextFiltros })

      filterDebounceRef.current = window.setTimeout(() => {
        filterDebounceRef.current = null
        void loadDashboardData(nextFiltros, latestPageSizeRef.current)
      }, CATEGORY_TOGGLE_DEBOUNCE_MS)
    },
    [clearFilterDebounce, loadDashboardData],
  )

  const refreshDashboard = useCallback(async () => {
    clearFilterDebounce()
    await loadDashboardData(
      latestFiltrosRef.current,
      latestPageSizeRef.current,
      true,
    )
  }, [clearFilterDebounce, loadDashboardData])

  const scrollToRegistros = useCallback(() => {
    tableSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }, [])

  const fetchRegistrosPage = useCallback(
    async (pagina: number, tamanoPagina: number, shouldScroll = false) => {
      registrosAbortRef.current?.abort()
      const controller = new AbortController()
      registrosAbortRef.current = controller

      const safePage = Math.max(1, pagina)
      const offset = (safePage - 1) * tamanoPagina

      dispatch({
        type: 'FETCH_REGISTROS_START',
        payload: { pagina: safePage, tamanoPagina },
      })

      try {
        const registros = await estadisticasService.listarRegistros(
          latestFiltrosRef.current,
          tamanoPagina,
          offset,
          { signal: controller.signal },
        )

        if (controller.signal.aborted) return

        dispatch({ type: 'FETCH_REGISTROS_SUCCESS', payload: registros })

        if (shouldScroll) {
          scrollToRegistros()
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        dispatch({
          type: 'FETCH_REGISTROS_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo cargar la página de registros.',
        })
      }
    },
    [scrollToRegistros],
  )

  const goToPage = useCallback(
    async (pagina: number, shouldScroll = false) => {
      await fetchRegistrosPage(pagina, latestPageSizeRef.current, shouldScroll)
    },
    [fetchRegistrosPage],
  )

  const changePageSize = useCallback(
    async (tamanoPagina: number) => {
      latestPageSizeRef.current = tamanoPagina
      await fetchRegistrosPage(1, tamanoPagina, false)
    },
    [fetchRegistrosPage],
  )

  const setMetricaActiva = useCallback((metrica: MetricaEstadistica) => {
    dispatch({ type: 'SET_METRICA', payload: metrica })
  }, [])

  const setModoSerie = useCallback((modo: SerieTemporalModo) => {
    dispatch({ type: 'SET_MODO_SERIE', payload: modo })
  }, [])

  const clearErrors = useCallback(() => {
    dispatch({ type: 'CLEAR_ERRORS' })
  }, [])

  const totalRegistrosFiltrados = state.estadisticas?.totales.totalRegistros ?? 0
  const totalPaginas = Math.max(
    1,
    Math.ceil(totalRegistrosFiltrados / state.tamanoPagina),
  )
  const activeFiltersCount = useMemo(
    () => countActiveFilters(state.filtros),
    [state.filtros],
  )

  const value = useMemo<EstadisticasContextValue>(
    () => ({
      state,
      disponibilidad: state.disponibilidad,
      totalRegistrosFiltrados,
      totalPaginas,
      activeFiltersCount,
      tableSectionRef,
      applyFilters,
      resetFilters,
      toggleCategoryFilter,
      refreshDashboard,
      setMetricaActiva,
      setModoSerie,
      goToPage,
      changePageSize,
      scrollToRegistros,
      clearErrors,
    }),
    [
      state,
      totalRegistrosFiltrados,
      totalPaginas,
      activeFiltersCount,
      applyFilters,
      resetFilters,
      toggleCategoryFilter,
      refreshDashboard,
      setMetricaActiva,
      setModoSerie,
      goToPage,
      changePageSize,
      scrollToRegistros,
      clearErrors,
    ],
  )

  return (
    <EstadisticasContext.Provider value={value}>
      {children}
    </EstadisticasContext.Provider>
  )
}
