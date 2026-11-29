export const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api'

/**
 * Factor exacto de conversión usado por el backend (1650 / 14 kg por m³).
 */
export const DEFAULT_KG_PER_M3 = 1650 / 14

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    ME: '/auth/me',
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
  },
  ESTADISTICAS: {
    BASE: '/estadisticas',
    CATEGORIAS: '/estadisticas/categorias',
    REGISTROS: '/estadisticas/registros',
  },
} as const

export interface ApiErrorResponse {
  mensaje: string
}
