export const PRODUCTION_API_BASE_URL =
  'https://sistema-limpieza-urbana.onrender.com/api'
export const LOCAL_API_BASE_URL = 'http://localhost:5000/api'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

export const API_BASE_URL = (
  configuredApiUrl ||
  (import.meta.env.PROD ? PRODUCTION_API_BASE_URL : LOCAL_API_BASE_URL)
).replace(/\/+$/, '')

/**
 * Timeouts contemplando cold start del plan gratuito de Render (45–60 s).
 */
export const HTTP_TIMEOUT_MS = 75_000
export const HTTP_UPLOAD_TIMEOUT_MS = 120_000
export const RENDER_COLD_START_HINT_MS = 5_000

/**
 * Factor exacto de conversión usado por el backend (1650 / 14 kg por m³).
 */
export const DEFAULT_KG_PER_M3 = 1650 / 14

export const API_ENDPOINTS = {
  HEALTH: '/health',
  AUTH: {
    LOGIN: '/auth/login',
    ME: '/auth/me',
    PASSWORD: '/auth/password',
  },
  USUARIOS: {
    BASE: '/usuarios',
    BY_ID: (id: number) => `/usuarios/${id}`,
    ESTADO: (id: number) => `/usuarios/${id}/estado`,
  },
  REPORTES: {
    PREVISUALIZAR: '/reportes/previsualizar',
    CONFIRMAR: '/reportes/confirmar',
    CARGAS: '/reportes/cargas',
    CARGA_BY_ID: (id: number) => `/reportes/cargas/${id}`,
    SOLICITAR_ELIMINACION: (cargaId: number) =>
      `/reportes/cargas/${cargaId}/solicitar-eliminacion`,
    SOLICITUDES_ELIMINACION: '/reportes/solicitudes-eliminacion',
    APROBAR_SOLICITUD: (solicitudId: number) =>
      `/reportes/solicitudes-eliminacion/${solicitudId}/aprobar`,
    RECHAZAR_SOLICITUD: (solicitudId: number) =>
      `/reportes/solicitudes-eliminacion/${solicitudId}/rechazar`,
  },
  ESTADISTICAS: {
    BASE: '/estadisticas',
    CATEGORIAS: '/estadisticas/categorias',
    REGISTROS: '/estadisticas/registros',
    EXPORTAR_EXCEL: '/estadisticas/exportar/excel',
    EXPORTAR_COMPARATIVA_EXCEL: '/estadisticas/exportar/comparativa-excel',
    EXPORTAR_BUSCADOR_EXCEL: '/estadisticas/exportar/buscador-excel',
  },
} as const

export interface ApiErrorResponse {
  mensaje: string
}
