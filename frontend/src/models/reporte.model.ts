import { DEFAULT_KG_PER_M3 } from './api.model'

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
}

export interface ConfirmarReporteResponse {
  cargaId: number
  mes: number
  anio: number
  nombreArchivo: string
  totalRegistrosGuardados: number
  totalKgCalculado: number
}

export interface CargaMensualDto {
  id: number
  mes: number
  anio: number
  nombreArchivo: string
  usuarioId: number
  fechaCarga: string
  totalRegistros: number
}

export function calcularKgDesdeM3(
  m3: number,
  factorKgPorM3: number = DEFAULT_KG_PER_M3,
): number {
  if (m3 <= 0 || Number.isNaN(m3)) return 0
  return Math.round(m3 * factorKgPorM3 * 100) / 100
}
