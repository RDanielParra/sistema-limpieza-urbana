import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { useAuthController } from '../../auth/hooks/useAuthController'
import { MODULE_KEYS } from '../../auth/models/auth.model'
import { useDemoMode } from '../../demo/demoMode'
import {
  getDemoStoreVersion,
  subscribeDemoStoreVersion,
} from '../../demo/demoStore'
import type {
  ConfirmarReporteResponse,
  RegistroPrevisualizacionDto,
} from '../models/reporte.model'
import {
  INITIAL_REPORTES_STATE,
  reportesReducer,
} from '../reducers/reportes.reducer'
import { reportesService } from '../services/reportes.service'
import {
  ReportesContext,
  type ReportesContextValue,
} from './reportes.context'

interface ReportesProviderProps {
  children: ReactNode
}

export function ReportesProvider({ children }: ReportesProviderProps) {
  const [state, dispatch] = useReducer(reportesReducer, INITIAL_REPORTES_STATE)
  const { state: authState, canAccess } = useAuthController()
  const isDemoMode = useDemoMode()
  const demoStoreVersion = useSyncExternalStore(
    subscribeDemoStoreVersion,
    getDemoStoreVersion,
    () => 0,
  )

  const abortControllerRef = useRef<AbortController | null>(null)
  const cargasAbortRef = useRef<AbortController | null>(null)
  const timerRef = useRef<number | null>(null)

  const canFetchLoads =
    authState.isAuthenticated &&
    (canAccess(MODULE_KEYS.REPORTES) || canAccess(MODULE_KEYS.CARGAS))

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const fetchRecentLoads = useCallback(() => {
    if (!canFetchLoads) {
      dispatch({ type: 'SET_RECENT_LOADS', payload: [] })
      return
    }

    cargasAbortRef.current?.abort()
    const controller = new AbortController()
    cargasAbortRef.current = controller

    reportesService
      .listarCargas(controller.signal)
      .then((cargas) => {
        if (controller.signal.aborted) return
        dispatch({ type: 'SET_RECENT_LOADS', payload: cargas })
      })
      .catch(() => {
        // El historial de cargas recientes es informativo; si falla no bloquea la captura.
      })
  }, [canFetchLoads])

  useEffect(() => {
    fetchRecentLoads()
    return () => {
      abortControllerRef.current?.abort()
      cargasAbortRef.current?.abort()
      stopTimer()
    }
  }, [fetchRecentLoads, stopTimer, isDemoMode, demoStoreVersion, authState.usuario?.id])

  // Proteger ediciones sin confirmar contra recarga o cierre accidental de pestaña
  useEffect(() => {
    if (state.phase !== 'review') return

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [state.phase])

  const startExcelUpload = useCallback(
    (file: File) => {
      abortControllerRef.current?.abort()
      stopTimer()

      const controller = new AbortController()
      abortControllerRef.current = controller

      dispatch({
        type: 'START_UPLOAD',
        payload: { fileName: file.name, fileSizeBytes: file.size },
      })

      timerRef.current = window.setInterval(() => {
        dispatch({ type: 'TICK_ELAPSED' })
      }, 1000)

      reportesService
        .previsualizarExcel(file, {
          signal: controller.signal,
          onProgress: (info) => {
            dispatch({ type: 'UPDATE_PROGRESS', payload: info })
          },
        })
        .then((preview) => {
          stopTimer()
          abortControllerRef.current = null
          dispatch({ type: 'UPLOAD_SUCCESS', payload: preview })
        })
        .catch((err: unknown) => {
          stopTimer()
          abortControllerRef.current = null
          if (err instanceof DOMException && err.name === 'AbortError') {
            return
          }
          const message =
            err instanceof Error
              ? err.message
              : 'Ocurrió un error al procesar el archivo de Excel.'
          dispatch({ type: 'UPLOAD_ERROR', payload: message })
        })
    },
    [stopTimer],
  )

  const cancelUpload = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    stopTimer()
    dispatch({ type: 'CANCEL_UPLOAD' })
  }, [stopTimer])

  const updateRow = useCallback(
    (
      idTemporal: string,
      changes: Partial<Omit<RegistroPrevisualizacionDto, 'idTemporal' | 'kg'>>,
    ) => {
      dispatch({ type: 'UPDATE_ROW', payload: { idTemporal, changes } })
    },
    [],
  )

  const toggleActivity = useCallback((idTemporal: string, code: string) => {
    dispatch({ type: 'TOGGLE_ACTIVITY', payload: { idTemporal, code } })
  }, [])

  const setCustomActivity = useCallback(
    (idTemporal: string, customText: string) => {
      dispatch({
        type: 'SET_CUSTOM_ACTIVITY',
        payload: { idTemporal, customText },
      })
    },
    [],
  )

  const addRow = useCallback((hoja: string) => {
    dispatch({ type: 'ADD_ROW', payload: { hoja } })
  }, [])

  const deleteRow = useCallback((idTemporal: string) => {
    dispatch({ type: 'DELETE_ROW', payload: { idTemporal } })
  }, [])

  const setPeriod = useCallback((mes: number | null, anio: number | null) => {
    dispatch({ type: 'SET_PERIOD', payload: { mes, anio } })
  }, [])

  const completeConfirmation = useCallback(
    (response: ConfirmarReporteResponse) => {
      dispatch({ type: 'CONFIRM_SUCCESS', payload: response })
      fetchRecentLoads()
    },
    [fetchRecentLoads],
  )

  const resetCapture = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    stopTimer()
    dispatch({ type: 'RESET_CAPTURE' })
  }, [stopTimer])

  const value = useMemo<ReportesContextValue>(
    () => ({
      state,
      startExcelUpload,
      cancelUpload,
      updateRow,
      toggleActivity,
      setCustomActivity,
      addRow,
      deleteRow,
      setPeriod,
      completeConfirmation,
      resetCapture,
      refreshRecentLoads: fetchRecentLoads,
    }),
    [
      state,
      startExcelUpload,
      cancelUpload,
      updateRow,
      toggleActivity,
      setCustomActivity,
      addRow,
      deleteRow,
      setPeriod,
      completeConfirmation,
      resetCapture,
      fetchRecentLoads,
    ],
  )

  return (
    <ReportesContext.Provider value={value}>
      {children}
    </ReportesContext.Provider>
  )
}
