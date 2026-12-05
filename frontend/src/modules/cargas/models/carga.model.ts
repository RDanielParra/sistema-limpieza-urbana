import { MONTHS_ES } from '../../reportes/models/reporte.model'

export interface SolicitudEliminacionResumenDto {
  id: number
  motivo: string
  usuarioId: number
  usuarioNombre: string
  creadoEn: string
}

export interface SolicitudEliminacionCargaDto {
  id: number
  cargaId: number
  mes: number
  anio: number
  nombreArchivo: string
  usuarioId: number
  usuarioNombre: string
  motivo: string
  estado: 'Pendiente' | 'Rechazada'
  creadoEn: string
  resueltoPor?: number | null
  resueltoPorNombre?: string | null
  resueltoEn?: string | null
  comentarioResolucion?: string | null
}

export interface CargaMensualAdminDto {
  id: number
  mes: number
  anio: number
  nombreArchivo: string
  usuarioId: number
  usuarioNombre?: string
  fechaCarga: string
  totalRegistros: number
  totalMl?: number
  totalM2?: number
  totalM3?: number
  totalKg?: number
  solicitudPendiente?: SolicitudEliminacionResumenDto | null
}

export interface EliminarCargaResponse {
  id: number
  mes: number
  anio: number
  nombreArchivo: string
  registrosEliminados: number
  mensaje: string
}

export interface CargasAdminState {
  cargas: CargaMensualAdminDto[]
  solicitudes: SolicitudEliminacionCargaDto[]
  isLoading: boolean
  deletingCargaId: number | null
  submittingSolicitudCargaId: number | null
  resolvingSolicitudId: number | null
  yearFilter: number | 'ALL'
  searchTerm: string
  error: string | null
  feedback: string | null
}

export type CargasAdminAction =
  | { type: 'FETCH_START' }
  | {
      type: 'FETCH_SUCCESS'
      payload: {
        cargas: CargaMensualAdminDto[]
        solicitudes: SolicitudEliminacionCargaDto[]
        partialError?: string | null
      }
    }
  | { type: 'FETCH_PARTIAL'; payload: CargaMensualAdminDto[] }
  | { type: 'FETCH_ERROR'; payload: string }
  | { type: 'SET_YEAR_FILTER'; payload: number | 'ALL' }
  | { type: 'SET_SEARCH'; payload: string }
  | { type: 'DELETE_START'; payload: number }
  | { type: 'DELETE_SUCCESS'; payload: { id: number; message: string } }
  | { type: 'DELETE_ERROR'; payload: string }
  | { type: 'SOLICITUD_START'; payload: number }
  | {
      type: 'SOLICITUD_SUCCESS'
      payload: { solicitud: SolicitudEliminacionCargaDto; message: string }
    }
  | { type: 'SOLICITUD_ERROR'; payload: string }
  | { type: 'RESOLVER_START'; payload: number }
  | {
      type: 'RESOLVER_APROBADA'
      payload: { solicitudId: number; cargaId: number; message: string }
    }
  | {
      type: 'RESOLVER_RECHAZADA'
      payload: { solicitud: SolicitudEliminacionCargaDto; message: string }
    }
  | { type: 'RESOLVER_ERROR'; payload: string }
  | { type: 'CLEAR_FEEDBACK' }

export function getMonthLabelEs(mes: number): string {
  return MONTHS_ES.find((item) => item.value === mes)?.label ?? `Mes ${mes}`
}

export function formatPeriodoCarga(mes: number, anio: number): string {
  return `${getMonthLabelEs(mes)} ${anio}`
}

export function formatFechaCarga(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
