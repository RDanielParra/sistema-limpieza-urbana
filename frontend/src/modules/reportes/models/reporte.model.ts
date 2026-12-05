import { DEFAULT_KG_PER_M3 } from '../../core/config/api.config'

export const STANDARD_ACTIVITY_CODES = [
  { code: 'BM', label: 'Barrido Manual' },
  { code: 'CZ', label: 'Chapoleo / Deshierbe' },
  { code: 'PB', label: 'Papeleo / Basura' },
  { code: 'LB', label: 'Levantamiento de Basura' },
  { code: 'LE', label: 'Levantamiento de Escombro' },
  { code: 'LT', label: 'Levantamiento de Tierra' },
  { code: 'LR', label: 'Levantamiento de Rama' },
  { code: 'LM', label: 'Lavado de Muros' },
  { code: 'LA', label: 'Levantamiento de Árboles' },
] as const

export const COMMON_SPECIAL_ACTIVITIES = [
  'ANIMAL MUERTO',
  'CACHARROS',
  'LLANTAS',
  'DESAZOLVE',
  'MUEBLES',
  'PODA',
  'RESIDUOS VEGETALES',
  'BASURA CLANDESTINA',
] as const

export type StandardActivityCode =
  (typeof STANDARD_ACTIVITY_CODES)[number]['code']

export const REPORT_CATEGORIES = [
  'Recorrido Diario',
  'CIGA',
  'OFICIO',
  'Escuelas',
  'Panteones',
  'Puentes',
  'Feria / Expomex',
  'Descacharrizacion',
  'Otros',
] as const

export type ReportCategory = (typeof REPORT_CATEGORIES)[number]

export const MONTHS_ES = [
  { value: 1, label: 'Enero' },
  { value: 2, label: 'Febrero' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Mayo' },
  { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' },
  { value: 11, label: 'Noviembre' },
  { value: 12, label: 'Diciembre' },
] as const

export interface RegistroPrevisualizacionDto {
  idTemporal: string
  hoja: string
  fecha: string | null
  noCuadrilla: number | null
  ubicacion: string
  actividades: string[]
  solicitadoRaw: string
  numeroOficio: string | null
  categoria: string
  ml: number
  m2: number
  m3: number
  kg: number
  editado?: boolean
}

export interface PrevisualizarReporteResponse {
  nombreArchivo: string
  mes: number | null
  anio: number | null
  totalHojasLeidas: number
  totalRegistros: number
  factorKgPorM3: number
  advertencias: string[]
  registros: RegistroPrevisualizacionDto[]
}

export interface RegistroConfirmarDto {
  fecha: string
  noCuadrilla: number | null
  ubicacion: string
  actividades: string[]
  solicitadoRaw: string
  numeroOficio: string | null
  categoria: string
  ml: number
  m2: number
  m3: number
}

export interface ConfirmarReporteRequest {
  mes: number | null
  anio: number | null
  nombreArchivo: string
  registros: RegistroConfirmarDto[]
  reemplazarExistente?: boolean
}

export interface ConfirmarReporteResponse {
  cargaId: number
  mes: number
  anio: number
  nombreArchivo: string
  totalRegistrosGuardados: number
  totalKgCalculado: number
  reemplazoCargaPrevia?: boolean
}

export interface CargaMensualDto {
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
}

export type CapturePhase =
  | 'idle'
  | 'processing'
  | 'review'
  | 'confirmed'
  | 'error'

export interface ProcessingStepInfo {
  progress: number
  stageLabel: string
  detail: string
}

export interface ReportesCaptureState {
  phase: CapturePhase
  fileName: string | null
  fileSizeBytes: number
  progress: number
  stageLabel: string
  stageDetail: string
  elapsedSeconds: number
  error: string | null
  preview: PrevisualizarReporteResponse | null
  editedCount: number
  lastConfirmation: ConfirmarReporteResponse | null
  recentLoads: CargaMensualDto[]
}

export type ReportesCaptureAction =
  | { type: 'START_UPLOAD'; payload: { fileName: string; fileSizeBytes: number } }
  | { type: 'UPDATE_PROGRESS'; payload: ProcessingStepInfo }
  | { type: 'TICK_ELAPSED' }
  | { type: 'UPLOAD_SUCCESS'; payload: PrevisualizarReporteResponse }
  | { type: 'UPLOAD_ERROR'; payload: string }
  | { type: 'CANCEL_UPLOAD' }
  | {
      type: 'UPDATE_ROW'
      payload: {
        idTemporal: string
        changes: Partial<Omit<RegistroPrevisualizacionDto, 'idTemporal' | 'kg'>>
      }
    }
  | {
      type: 'TOGGLE_ACTIVITY'
      payload: { idTemporal: string; code: string }
    }
  | {
      type: 'SET_CUSTOM_ACTIVITY'
      payload: { idTemporal: string; customText: string }
    }
  | { type: 'ADD_ROW'; payload: { hoja: string } }
  | { type: 'DELETE_ROW'; payload: { idTemporal: string } }
  | { type: 'SET_PERIOD'; payload: { mes: number | null; anio: number | null } }
  | { type: 'SET_RECENT_LOADS'; payload: CargaMensualDto[] }
  | { type: 'CONFIRM_SUCCESS'; payload: ConfirmarReporteResponse }
  | { type: 'RESET_CAPTURE' }

export function calcularKgDesdeM3(
  m3: number,
  factorKgPorM3: number = DEFAULT_KG_PER_M3,
): number {
  if (m3 <= 0 || Number.isNaN(m3)) return 0
  return Math.round(m3 * factorKgPorM3 * 100) / 100
}

export function extraerFolioDesdeSolicitado(solicitado: string): string | null {
  if (!solicitado.trim()) return null
  const match = solicitado.match(/(?:CIGA|OFICIO)\s*[:#-]?\s*([A-Za-z0-9\-/]+)/i)
  return match?.[1]?.trim() ?? null
}

export function clasificarCategoriaDesdeSolicitado(solicitado: string): ReportCategory {
  const norm = solicitado.trim().toLowerCase()
  if (norm.includes('ciga')) return 'CIGA'
  if (norm.includes('oficio')) return 'OFICIO'
  if (norm.includes('lic') || norm.includes('recorrido') || norm.length > 0) {
    return 'Recorrido Diario'
  }
  return 'Otros'
}
