import { DEFAULT_KG_PER_M3 } from '../../core/config/api.config'
import {
  calcularKgDesdeM3,
  STANDARD_ACTIVITY_CODES,
  type RegistroPrevisualizacionDto,
  type ReportesCaptureAction,
  type ReportesCaptureState,
} from '../models/reporte.model'

const STANDARD_CODES_SET = new Set<string>(
  STANDARD_ACTIVITY_CODES.map((item) => item.code),
)

export const INITIAL_REPORTES_STATE: ReportesCaptureState = {
  phase: 'idle',
  fileName: null,
  fileSizeBytes: 0,
  progress: 0,
  stageLabel: '',
  stageDetail: '',
  elapsedSeconds: 0,
  error: null,
  preview: null,
  editedCount: 0,
  lastConfirmation: null,
  recentLoads: [],
}

function countEditedRows(registros: readonly RegistroPrevisualizacionDto[]): number {
  return registros.filter((row) => row.editado).length
}

function getDaysInMonth(anio: number, mes: number): number {
  return new Date(anio, mes, 0).getDate()
}

function syncFechaToPeriod(
  fecha: string | null,
  hoja: string,
  anio: number,
  mes: number,
): string {
  const maxDay = getDaysInMonth(anio, mes)
  let day = Number(hoja)

  if (fecha) {
    const parts = fecha.split('-')
    const parsedDay = Number(parts[2])
    if (Number.isInteger(parsedDay) && parsedDay >= 1 && parsedDay <= 31) {
      day = parsedDay
    }
  }

  const safeDay =
    Number.isInteger(day) && day >= 1 ? Math.min(day, maxDay) : 1

  return `${anio}-${String(mes).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
}

export function reportesReducer(
  state: ReportesCaptureState,
  action: ReportesCaptureAction,
): ReportesCaptureState {
  switch (action.type) {
    case 'START_UPLOAD':
      return {
        ...state,
        phase: 'processing',
        fileName: action.payload.fileName,
        fileSizeBytes: action.payload.fileSizeBytes,
        progress: 8,
        stageLabel: 'Preparando envío',
        stageDetail: `Validando ${action.payload.fileName}...`,
        elapsedSeconds: 0,
        error: null,
        lastConfirmation: null,
      }

    case 'UPDATE_PROGRESS':
      if (state.phase !== 'processing') return state
      return {
        ...state,
        progress: action.payload.progress,
        stageLabel: action.payload.stageLabel,
        stageDetail: action.payload.detail,
      }

    case 'TICK_ELAPSED':
      if (state.phase !== 'processing') return state
      return {
        ...state,
        elapsedSeconds: state.elapsedSeconds + 1,
      }

    case 'UPLOAD_SUCCESS':
      return {
        ...state,
        phase: 'review',
        progress: 100,
        stageLabel: 'Procesamiento completado',
        stageDetail: 'Tabla lista para revisión y edición.',
        error: null,
        preview: action.payload,
        editedCount: 0,
      }

    case 'UPLOAD_ERROR':
      return {
        ...state,
        phase: 'error',
        error: action.payload,
      }

    case 'CANCEL_UPLOAD':
      return {
        ...state,
        phase: state.preview ? 'review' : 'idle',
        progress: 0,
        stageLabel: '',
        stageDetail: '',
        elapsedSeconds: 0,
        error: null,
      }

    case 'UPDATE_ROW': {
      if (!state.preview) return state
      const factor = state.preview.factorKgPorM3 || DEFAULT_KG_PER_M3
      const nextRegistros = state.preview.registros.map((row) => {
        if (row.idTemporal !== action.payload.idTemporal) return row
        const merged: RegistroPrevisualizacionDto = {
          ...row,
          ...action.payload.changes,
          editado: true,
        }
        merged.kg = calcularKgDesdeM3(merged.m3, factor)
        return merged
      })

      return {
        ...state,
        preview: {
          ...state.preview,
          registros: nextRegistros,
          totalRegistros: nextRegistros.length,
        },
        editedCount: countEditedRows(nextRegistros),
      }
    }

    case 'TOGGLE_ACTIVITY': {
      if (!state.preview) return state
      const { idTemporal, code } = action.payload
      const upperCode = code.toUpperCase()
      const nextRegistros = state.preview.registros.map((row) => {
        if (row.idTemporal !== idTemporal) return row
        const exists = row.actividades.some(
          (item) => item.trim().toUpperCase() === upperCode,
        )
        const nextActividades = exists
          ? row.actividades.filter(
              (item) => item.trim().toUpperCase() !== upperCode,
            )
          : [...row.actividades, upperCode]

        return {
          ...row,
          actividades: nextActividades,
          editado: true,
        }
      })

      return {
        ...state,
        preview: {
          ...state.preview,
          registros: nextRegistros,
        },
        editedCount: countEditedRows(nextRegistros),
      }
    }

    case 'SET_CUSTOM_ACTIVITY': {
      if (!state.preview) return state
      const { idTemporal, customText } = action.payload
      const customParts = customText
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)

      const nextRegistros = state.preview.registros.map((row) => {
        if (row.idTemporal !== idTemporal) return row
        const standardOnly = row.actividades
          .map((code) => code.trim())
          .filter((code) => STANDARD_CODES_SET.has(code.toUpperCase()))
          .map((code) => code.toUpperCase())

        const merged = [...standardOnly]
        for (const part of customParts) {
          const upper = part.toUpperCase()
          const normalized = STANDARD_CODES_SET.has(upper) ? upper : part
          if (
            !merged.some(
              (existing) => existing.toUpperCase() === normalized.toUpperCase(),
            )
          ) {
            merged.push(normalized)
          }
        }

        return {
          ...row,
          actividades: merged,
          editado: true,
        }
      })

      return {
        ...state,
        preview: {
          ...state.preview,
          registros: nextRegistros,
        },
        editedCount: countEditedRows(nextRegistros),
      }
    }

    case 'ADD_ROW': {
      if (!state.preview) return state
      const hoja = action.payload.hoja || '1'
      const mes = state.preview.mes ?? new Date().getMonth() + 1
      const anio = state.preview.anio ?? new Date().getFullYear()
      const maxDay = getDaysInMonth(anio, mes)
      const dayNumber = Math.min(Math.max(Number(hoja) || 1, 1), maxDay)
      const fecha = `${anio}-${String(mes).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`

      const newRow: RegistroPrevisualizacionDto = {
        idTemporal: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hoja,
        fecha,
        noCuadrilla: 1,
        ubicacion: '',
        actividades: ['BM'],
        solicitadoRaw: 'Lic. Patricio Cantú Benavidez',
        numeroOficio: null,
        categoria: 'Recorrido Diario',
        ml: 0,
        m2: 0,
        m3: 0,
        kg: 0,
        editado: true,
      }

      const nextRegistros = [...state.preview.registros, newRow]

      return {
        ...state,
        preview: {
          ...state.preview,
          registros: nextRegistros,
          totalRegistros: nextRegistros.length,
        },
        editedCount: countEditedRows(nextRegistros),
      }
    }

    case 'DELETE_ROW': {
      if (!state.preview) return state
      const nextRegistros = state.preview.registros.filter(
        (row) => row.idTemporal !== action.payload.idTemporal,
      )

      return {
        ...state,
        preview: {
          ...state.preview,
          registros: nextRegistros,
          totalRegistros: nextRegistros.length,
        },
        editedCount: countEditedRows(nextRegistros),
      }
    }

    case 'SET_PERIOD': {
      if (!state.preview) return state
      const nextMes = action.payload.mes
      const nextAnio = action.payload.anio

      let nextRegistros = state.preview.registros
      if (
        nextMes !== null &&
        nextMes >= 1 &&
        nextMes <= 12 &&
        nextAnio !== null &&
        nextAnio >= 2020 &&
        nextAnio <= 2100
      ) {
        const validAnio: number = nextAnio
        const validMes: number = nextMes
        nextRegistros = state.preview.registros.map((row) => ({
          ...row,
          fecha: syncFechaToPeriod(row.fecha, row.hoja, validAnio, validMes),
        }))
      }

      return {
        ...state,
        preview: {
          ...state.preview,
          mes: nextMes,
          anio: nextAnio,
          registros: nextRegistros,
        },
      }
    }

    case 'SET_RECENT_LOADS':
      return {
        ...state,
        recentLoads: action.payload,
      }

    case 'CONFIRM_SUCCESS': {
      const confirmation = action.payload
      const newLoad = {
        id: confirmation.cargaId,
        mes: confirmation.mes,
        anio: confirmation.anio,
        nombreArchivo: confirmation.nombreArchivo,
        usuarioId: 0,
        fechaCarga: new Date().toISOString(),
        totalRegistros: confirmation.totalRegistrosGuardados,
      }

      return {
        ...state,
        phase: 'confirmed',
        preview: null,
        editedCount: 0,
        lastConfirmation: confirmation,
        recentLoads: [
          newLoad,
          ...state.recentLoads.filter((item) => item.id !== confirmation.cargaId),
        ],
      }
    }

    case 'RESET_CAPTURE':
      return {
        ...INITIAL_REPORTES_STATE,
        recentLoads: state.recentLoads,
      }

    default:
      return state
  }
}
