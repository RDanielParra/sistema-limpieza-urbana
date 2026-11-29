import type { Usuario } from '../../auth/models/auth.model'
import { API_BASE_URL, API_ENDPOINTS } from '../../core/config/api.config'
import { httpClient } from '../../core/services/http.client'
import type {
  ActualizarEstadoUsuarioRequest,
  ActualizarUsuarioRequest,
  CrearUsuarioRequest,
} from '../models/usuario.model'

export const USUARIOS_BASE_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.USUARIOS.BASE}`

export interface UsuariosRequestOptions {
  signal?: AbortSignal
}

export const usuariosService = {
  async listar(options?: UsuariosRequestOptions): Promise<Usuario[]> {
    return httpClient.get<Usuario[]>(API_ENDPOINTS.USUARIOS.BASE, {
      signal: options?.signal,
    })
  },

  async crear(
    request: CrearUsuarioRequest,
    options?: UsuariosRequestOptions,
  ): Promise<Usuario> {
    const payload: CrearUsuarioRequest = {
      nombreCompleto: request.nombreCompleto.trim(),
      username: request.username.trim().toLowerCase(),
      password: request.password,
      rol: request.rol,
    }

    return httpClient.post<Usuario>(API_ENDPOINTS.USUARIOS.BASE, payload, {
      signal: options?.signal,
    })
  },

  async actualizar(
    id: number,
    request: ActualizarUsuarioRequest,
    options?: UsuariosRequestOptions,
  ): Promise<Usuario> {
    const payload: ActualizarUsuarioRequest = {
      nombreCompleto: request.nombreCompleto.trim(),
      username: request.username.trim().toLowerCase(),
      rol: request.rol,
      ...(request.password ? { password: request.password } : {}),
    }

    return httpClient.put<Usuario>(API_ENDPOINTS.USUARIOS.BY_ID(id), payload, {
      signal: options?.signal,
    })
  },

  async actualizarEstado(
    id: number,
    request: ActualizarEstadoUsuarioRequest,
    options?: UsuariosRequestOptions,
  ): Promise<Usuario> {
    return httpClient.patch<Usuario>(
      API_ENDPOINTS.USUARIOS.ESTADO(id),
      { activo: request.activo },
      { signal: options?.signal },
    )
  },
}
