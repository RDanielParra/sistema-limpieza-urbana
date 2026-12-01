import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import { useReportesController } from '../../reportes/hooks/useReportesController'
import {
  formatPeriodoCarga,
  type CargaMensualAdminDto,
} from '../models/carga.model'
import { cargasReducer, INITIAL_CARGAS_STATE } from '../reducers/cargas.reducer'
import { cargasService } from '../services/cargas.service'

export interface CargasSummary {
  totalCargas: number
  totalRegistros: number
  totalKg: number
  totalM3: number
  aniosCubiertos: number
}

export function useCargasController() {
  const [state, dispatch] = useReducer(cargasReducer, INITIAL_CARGAS_STATE)
  const { refreshRecentLoads } = useReportesController()
  const fetchAbortRef = useRef<AbortController | null>(null)

  const loadCargas = useCallback(async () => {
    fetchAbortRef.current?.abort()
    const controller = new AbortController()
    fetchAbortRef.current = controller

    dispatch({ type: 'FETCH_START' })

    try {
      const cargas = await cargasService.listarCargas(controller.signal)
      if (controller.signal.aborted) return
      dispatch({ type: 'FETCH_SUCCESS', payload: cargas })
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el historial de cargas mensuales.'
      dispatch({ type: 'FETCH_ERROR', payload: message })
    }
  }, [])

  useEffect(() => {
    void loadCargas()
    return () => {
      fetchAbortRef.current?.abort()
    }
  }, [loadCargas])

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(state.cargas.map((item) => item.anio)))
    return years.sort((a, b) => b - a)
  }, [state.cargas])

  const filteredCargas = useMemo(() => {
    const query = state.searchTerm.trim().toLowerCase()

    return state.cargas.filter((carga) => {
      if (state.yearFilter !== 'ALL' && carga.anio !== state.yearFilter) {
        return false
      }
      if (!query) return true

      const periodo = formatPeriodoCarga(carga.mes, carga.anio).toLowerCase()
      const usuario = (carga.usuarioNombre ?? '').toLowerCase()
      return (
        carga.nombreArchivo.toLowerCase().includes(query) ||
        periodo.includes(query) ||
        usuario.includes(query) ||
        String(carga.id).includes(query)
      )
    })
  }, [state.cargas, state.yearFilter, state.searchTerm])

  const summary = useMemo<CargasSummary>(() => {
    let totalRegistros = 0
    let totalKg = 0
    let totalM3 = 0

    for (const carga of state.cargas) {
      totalRegistros += carga.totalRegistros
      totalKg += carga.totalKg ?? 0
      totalM3 += carga.totalM3 ?? 0
    }

    return {
      totalCargas: state.cargas.length,
      totalRegistros,
      totalKg,
      totalM3,
      aniosCubiertos: availableYears.length,
    }
  }, [state.cargas, availableYears.length])

  const deleteCarga = useCallback(
    async (carga: CargaMensualAdminDto): Promise<boolean> => {
      dispatch({ type: 'DELETE_START', payload: carga.id })

      try {
        const response = await cargasService.eliminarCarga(carga.id)
        const message =
          response.mensaje ||
          `Se eliminó la carga de ${formatPeriodoCarga(carga.mes, carga.anio)} (${carga.totalRegistros.toLocaleString('es-MX')} registros).`

        dispatch({
          type: 'DELETE_SUCCESS',
          payload: { id: carga.id, message },
        })
        refreshRecentLoads()
        return true
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudo eliminar la carga mensual.'
        dispatch({ type: 'DELETE_ERROR', payload: message })
        return false
      }
    },
    [refreshRecentLoads],
  )

  const setYearFilter = useCallback((year: number | 'ALL') => {
    dispatch({ type: 'SET_YEAR_FILTER', payload: year })
  }, [])

  const setSearchTerm = useCallback((value: string) => {
    dispatch({ type: 'SET_SEARCH', payload: value })
  }, [])

  const clearFeedback = useCallback(() => {
    dispatch({ type: 'CLEAR_FEEDBACK' })
  }, [])

  return {
    state,
    availableYears,
    filteredCargas,
    summary,
    loadCargas,
    deleteCarga,
    setYearFilter,
    setSearchTerm,
    clearFeedback,
  }
}
