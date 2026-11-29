import type { UserRole, Usuario } from '../../auth/models/auth.model'

export type { UserRole, Usuario }

export interface CrearUsuarioRequest {
  nombreCompleto: string
  username: string
  password: string
  rol: UserRole
}

export interface ActualizarUsuarioRequest {
  nombreCompleto: string
  username: string
  rol: UserRole
  /** Opcional: si se deja vacío se mantiene la contraseña actual */
  password?: string
}

export interface ActualizarEstadoUsuarioRequest {
  activo: boolean
}

export type RoleFilter = 'ALL' | UserRole
export type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

export interface UsuariosState {
  usuarios: Usuario[]
  isLoading: boolean
  togglingUserId: number | null
  error: string | null
  feedback: string | null
  searchTerm: string
  roleFilter: RoleFilter
  statusFilter: StatusFilter
}

export type UsuariosAction =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; payload: Usuario[] }
  | { type: 'FETCH_ERROR'; payload: string }
  | { type: 'USER_CREATED'; payload: Usuario }
  | { type: 'USER_UPDATED'; payload: Usuario }
  | { type: 'TOGGLE_STATUS_START'; payload: number }
  | { type: 'TOGGLE_STATUS_SUCCESS'; payload: Usuario }
  | { type: 'TOGGLE_STATUS_ERROR'; payload: string }
  | { type: 'SET_SEARCH'; payload: string }
  | { type: 'SET_ROLE_FILTER'; payload: RoleFilter }
  | { type: 'SET_STATUS_FILTER'; payload: StatusFilter }
  | { type: 'CLEAR_FEEDBACK' }

export interface UserFormState {
  status: 'idle' | 'error' | 'success'
  error: string | null
  fieldError: 'nombreCompleto' | 'username' | 'password' | 'rol' | null
  values: {
    nombreCompleto: string
    username: string
    rol: UserRole
  }
}

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  Desarrollador: 'Acceso total: Capturar Reportes, Estadísticas y Usuarios.',
  Coordinador: 'Acceso exclusivo a consulta y análisis de Estadísticas.',
  Capturador: 'Acceso exclusivo a carga y edición de Capturar Reportes.',
}
