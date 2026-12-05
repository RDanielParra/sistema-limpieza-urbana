import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import { useAuthController } from '../../auth/hooks/useAuthController'
import { USER_ROLES } from '../../auth/models/auth.model'
import { HttpError } from '../../core/services/http.client'
import { useReportesController } from '../../reportes/hooks/useReportesController'
import {
  formatPeriodoCarga,
  type CargaMensualAdminDto,
  type SolicitudEliminacionCargaDto,
} from '../models/carga.model'
import { cargasReducer, INITIAL_CARGAS_STATE } from '../reducers/cargas.reducer'
import { cargasService } from '../services/cargas.service'

export interface CargasSummary {
  totalCargas: number
  totalRegistros: number
  totalKg: number
  totalM3: number
  aniosCubiertos: number
  solicitudesPendientes: number
}

export function useCargasController() {
  const { state: authState } = useAuthController()
  const [state, dispatch] = useReducer(cargasReducer, INITIAL_CARGAS_STATE)
  const { refreshRecentLoads } = useReportesController()
  const fetchAbortRef = useRef<AbortController | null>(null)

  const isDesarrollador = authState.usuario?.rol === USER_ROLES.DESARROLLADOR
  const isCapturador = authState.usuario?.rol === USER_ROLES.CAPTURADOR

  const loadCargas = useCallback(async () => {
    fetchAbortRef.current?.abort()
    const controller = new AbortController()
    fetchAbortRef.current = controller

    dispatch({ type: 'FETCH_START' })

    try {
      const [cargasResult, solicitudesResult] = await Promise.allSettled([
        cargasService.listarCargas(controller.signal),
        cargasService.listarSolicitudesEliminacion(controller.signal),
      ])
      if (controller.signal.aborted) return

      if (cargasResult.status === 'rejected') {
        throw cargasResult.reason
      }

      let solicitudes: SolicitudEliminacionCargaDto[] = []
      let partialError: string | null = null

      if (solicitudesResult.status === 'fulfilled') {
        solicitudes = solicitudesResult.value
      } else {
        const reason: unknown = solicitudesResult.reason
        if (reason instanceof DOMException && reason.name === 'AbortError') {
          return
        }
        const isExpectedRoleDenial =
          reason instanceof HttpError &&
          (reason.status === 403 || reason.status === 404)
        if (!isExpectedRoleDenial) {
          partialError =
            reason instanceof Error && reason.message
              ? `No se pudieron cargar las solicitudes de eliminación pendientes: ${reason.message}`
              : 'No se pudieron cargar las solicitudes de eliminación pendientes. Usa "Reintentar" para intentarlo de nuevo.'
        }
      }

      dispatch({
        type: 'FETCH_SUCCESS',
        payload: { cargas: cargasResult.value, solicitudes, partialError },
      })
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el historial de cargas mensuales.'
      dispatch({ type: 'FETCH_ERROR', payload: message })
    }
  }, [isCapturador, isDesarrollador])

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

  const pendingSolicitudes = useMemo(
    () => state.solicitudes.filter((s) => s.estado === 'Pendiente'),
    [state.solicitudes],
  )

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
      solicitudesPendientes: pendingSolicitudes.length,
    }
  }, [state.cargas, availableYears.length, pendingSolicitudes.length])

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

  const solicitarEliminacion = useCallback(
    async (carga: CargaMensualAdminDto, motivo: string): Promise<boolean> => {
      dispatch({ type: 'SOLICITUD_START', payload: carga.id })
      try {
        const solicitud = await cargasService.solicitarEliminacion(
          carga.id,
          motivo,
        )
        dispatch({
          type: 'SOLICITUD_SUCCESS',
          payload: {
            solicitud,
            message: `Solicitud enviada para eliminar ${formatPeriodoCarga(carga.mes, carga.anio)}. El Desarrollador la revisará.`,
          },
        })
        return true
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudo enviar la solicitud de eliminación.'
        dispatch({ type: 'SOLICITUD_ERROR', payload: message })
        return false
      }
    },
    [],
  )

  const aprobarSolicitud = useCallback(
    async (solicitud: SolicitudEliminacionCargaDto): Promise<boolean> => {
      dispatch({ type: 'RESOLVER_START', payload: solicitud.id })
      try {
        const res = await cargasService.aprobarSolicitud(solicitud.id)
        dispatch({
          type: 'RESOLVER_APROBADA',
          payload: {
            solicitudId: solicitud.id,
            cargaId: solicitud.cargaId,
            message:
              res.mensaje ||
              `Solicitud aprobada: se eliminó ${formatPeriodoCarga(solicitud.mes, solicitud.anio)}.`,
          },
        })
        refreshRecentLoads()
        return true
      } catch (err: unknown) {
        dispatch({
          type: 'RESOLVER_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo aprobar la solicitud.',
        })
        return false
      }
    },
    [refreshRecentLoads],
  )

  const rechazarSolicitud = useCallback(
    async (
      solicitud: SolicitudEliminacionCargaDto,
      comentario?: string,
    ): Promise<boolean> => {
      dispatch({ type: 'RESOLVER_START', payload: solicitud.id })
      try {
        const updated = await cargasService.rechazarSolicitud(
          solicitud.id,
          comentario,
        )
        dispatch({
          type: 'RESOLVER_RECHAZADA',
          payload: {
            solicitud: updated,
            message: `Solicitud #${solicitud.id} marcada como rechazada.`,
          },
        })
        return true
      } catch (err: unknown) {
        dispatch({
          type: 'RESOLVER_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo rechazar la solicitud.',
        })
        return false
      }
    },
    [],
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
    isDesarrollador,
    isCapturador,
    availableYears,
    filteredCargas,
    pendingSolicitudes,
    summary,
    loadCargas,
    deleteCarga,
    solicitarEliminacion,
    aprobarSolicitud,
    rechazarSolicitud,
    setYearFilter,
    setSearchTerm,
    clearFeedback,
  }
}
