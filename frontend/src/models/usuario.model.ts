import type { UserRole, Usuario } from './auth.model'

export type { UserRole, Usuario }

export interface CrearUsuarioRequest {
  nombreCompleto: string
  username: string
  password: string
  rol: UserRole
}

export interface ActualizarEstadoUsuarioRequest {
  activo: boolean
}
