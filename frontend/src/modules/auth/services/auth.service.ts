import { API_BASE_URL, API_ENDPOINTS } from '../../core/config/api.config'
import {
  httpClient,
  registerAuthTokenProvider,
} from '../../core/services/http.client'
import {
  USER_ROLES,
  type AuthSession,
  type LoginCredentials,
  type UserRole,
  type Usuario,
} from '../models/auth.model'

const SESSION_STORAGE_KEY = 'slu_auth_session_v1'
const VALID_ROLES = new Set<string>(Object.values(USER_ROLES))

export const AUTH_LOGIN_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.AUTH.LOGIN}`
export const AUTH_ME_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.AUTH.ME}`

function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && VALID_ROLES.has(value)
}

function isValidUsuario(value: unknown): value is Usuario {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return (
    typeof record.id === 'number' &&
    typeof record.username === 'string' &&
    typeof record.nombreCompleto === 'string' &&
    isValidRole(record.rol) &&
    typeof record.activo === 'boolean'
  )
}

export interface AuthRequestOptions {
  signal?: AbortSignal
}

export const authService = {
  async login(
    credentials: LoginCredentials,
    options?: AuthRequestOptions,
  ): Promise<AuthSession> {
    const payload: LoginCredentials = {
      username: credentials.username.trim(),
      password: credentials.password,
    }

    const session = await httpClient.post<AuthSession>(
      API_ENDPOINTS.AUTH.LOGIN,
      payload,
      {
        skipAuth: true,
        handleUnauthorized: false,
        signal: options?.signal,
      },
    )

    if (
      !session ||
      typeof session.token !== 'string' ||
      !session.token.trim() ||
      !isValidUsuario(session.usuario)
    ) {
      throw new Error('La respuesta de autenticación del servidor no es válida.')
    }

    this.saveSession(session)
    return session
  },

  async me(options?: AuthRequestOptions): Promise<Usuario> {
    const usuario = await httpClient.get<Usuario>(API_ENDPOINTS.AUTH.ME, {
      signal: options?.signal,
    })

    if (!isValidUsuario(usuario)) {
      throw new Error('No se pudo validar la información de tu cuenta.')
    }

    return usuario
  },

  saveSession(session: AuthSession): void {
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    } catch {
      // Si el almacenamiento no está disponible, se mantiene solo en memoria
    }
  },

  updateStoredUser(usuario: Usuario): void {
    const current = this.getStoredSession()
    if (!current) return
    this.saveSession({ ...current, usuario })
  },

  getStoredSession(): AuthSession | null {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
      if (!raw) return null

      const parsed = JSON.parse(raw) as Partial<AuthSession>
      if (
        typeof parsed.token !== 'string' ||
        !parsed.token.trim() ||
        parsed.token.startsWith('mock-jwt-') ||
        !isValidUsuario(parsed.usuario)
      ) {
        this.clearSession()
        return null
      }

      return {
        token: parsed.token,
        usuario: parsed.usuario,
      }
    } catch {
      return null
    }
  },

  getStoredToken(): string | null {
    return this.getStoredSession()?.token ?? null
  },

  clearSession(): void {
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY)
    } catch {
      // Ignorar si localStorage no está disponible
    }
  },
}

registerAuthTokenProvider(() => authService.getStoredToken())
