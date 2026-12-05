export const USER_ROLES = {
  DESARROLLADOR: 'Desarrollador',
  JEFATURA: 'Jefatura',
  COORDINADOR: 'Coordinador',
  ANALISTA: 'Analista',
  CAPTURADOR: 'Capturador',
} as const

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES]

export const MODULE_KEYS = {
  REPORTES: 'reportes',
  CARGAS: 'cargas',
  ESTADISTICAS: 'estadisticas',
  USUARIOS: 'usuarios',
} as const

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS]

export interface Usuario {
  id: number
  username: string
  nombreCompleto: string
  rol: UserRole
  activo: boolean
  categoriasPermitidasIds?: number[] | null
  fechaInicioPermitida?: string | null
  fechaFinPermitida?: string | null
}

export interface LoginCredentials {
  username: string
  password: string
}

export interface AuthSession {
  token: string
  usuario: Usuario
}

export interface AuthState {
  usuario: Usuario | null
  token: string | null
  isAuthenticated: boolean
  sessionNotice: string | null
}

export type AuthAction =
  | { type: 'LOGIN_SUCCESS'; payload: AuthSession }
  | { type: 'UPDATE_USER'; payload: Usuario }
  | { type: 'LOGOUT'; payload?: { reason?: string } }
  | { type: 'CLEAR_SESSION_NOTICE' }

export interface LoginFormState {
  status: 'idle' | 'error' | 'success'
  error: string | null
  fieldError?: 'username' | 'password' | null
  lastUsername: string
}

export interface ModuleRouteConfig {
  key: ModuleKey
  path: string
  label: string
  description: string
  allowedRoles: readonly UserRole[]
}

export const MODULE_ROUTES: readonly ModuleRouteConfig[] = [
  {
    key: MODULE_KEYS.REPORTES,
    path: '/reportes',
    label: 'Capturar Reportes',
    description: 'Carga mensual de archivos Excel y validación de registros de cuadrillas.',
    allowedRoles: [USER_ROLES.DESARROLLADOR, USER_ROLES.CAPTURADOR],
  },
  {
    key: MODULE_KEYS.CARGAS,
    path: '/cargas',
    label: 'Cargas Mensuales',
    description: 'Consulta de cargas recientes, solicitudes de eliminación y mantenimiento.',
    allowedRoles: [USER_ROLES.DESARROLLADOR, USER_ROLES.CAPTURADOR],
  },
  {
    key: MODULE_KEYS.ESTADISTICAS,
    path: '/estadisticas',
    label: 'Estadísticas',
    description: 'Análisis de recorridos diarios, CIGA, oficios e indicadores operativos.',
    allowedRoles: [
      USER_ROLES.DESARROLLADOR,
      USER_ROLES.JEFATURA,
      USER_ROLES.COORDINADOR,
      USER_ROLES.ANALISTA,
    ],
  },
  {
    key: MODULE_KEYS.USUARIOS,
    path: '/usuarios',
    label: 'Usuarios',
    description: 'Administración de cuentas, roles, alcances y estados de acceso.',
    allowedRoles: [USER_ROLES.DESARROLLADOR],
  },
] as const

export const ROLE_PERMISSIONS: Record<UserRole, readonly ModuleKey[]> = {
  [USER_ROLES.DESARROLLADOR]: [
    MODULE_KEYS.REPORTES,
    MODULE_KEYS.CARGAS,
    MODULE_KEYS.ESTADISTICAS,
    MODULE_KEYS.USUARIOS,
  ],
  [USER_ROLES.JEFATURA]: [MODULE_KEYS.ESTADISTICAS],
  [USER_ROLES.COORDINADOR]: [MODULE_KEYS.ESTADISTICAS],
  [USER_ROLES.ANALISTA]: [MODULE_KEYS.ESTADISTICAS],
  [USER_ROLES.CAPTURADOR]: [MODULE_KEYS.REPORTES, MODULE_KEYS.CARGAS],
}

export const DEFAULT_ROUTE_BY_ROLE: Record<UserRole, string> = {
  [USER_ROLES.DESARROLLADOR]: '/reportes',
  [USER_ROLES.JEFATURA]: '/estadisticas',
  [USER_ROLES.COORDINADOR]: '/estadisticas',
  [USER_ROLES.ANALISTA]: '/estadisticas',
  [USER_ROLES.CAPTURADOR]: '/reportes',
}

export function canRoleAccessModule(rol: UserRole, moduleKey: ModuleKey): boolean {
  return ROLE_PERMISSIONS[rol]?.includes(moduleKey) ?? false
}
