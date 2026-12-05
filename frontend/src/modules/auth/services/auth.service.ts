import { API_BASE_URL, API_ENDPOINTS } from '../../core/config/api.config'
import {
  httpClient,
  registerAuthTokenProvider,
} from '../../core/services/http.client'
import {
  DEMO_SESSION_STORAGE_KEY,
  isDemoModeActive,
} from '../../demo/demoMode'
import {
  USER_ROLES,
  type AuthSession,
  type LoginCredentials,
  type UserRole,
  type Usuario,
} from '../models/auth.model'

const SESSION_STORAGE_KEY = 'slu_auth_session_v1'
const VALID_ROLES = new Set<string>(Object.values(USER_ROLES))

function getActiveStorage(): { storage: Storage; key: string } {
  if (isDemoModeActive()) {
    return {
      storage: window.sessionStorage,
      key: DEMO_SESSION_STORAGE_KEY,
    }
  }
  return {
    storage: window.localStorage,
    key: SESSION_STORAGE_KEY,
  }
}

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

  async cambiarPassword(
    passwordActual: string,
    passwordNueva: string,
  ): Promise<{ mensaje: string; token: string }> {
    const response = await httpClient.patch<{ mensaje: string; token: string }>(
      API_ENDPOINTS.AUTH.PASSWORD,
      { passwordActual, passwordNueva },
    )
    if (response.token) {
      const current = this.getStoredSession()
      if (current) {
        this.saveSession({ ...current, token: response.token })
      }
    }
    return response
  },

  pingHealth(): void {
    if (isDemoModeActive()) return
    void httpClient
      .get<unknown>(API_ENDPOINTS.HEALTH, {
        skipAuth: true,
        handleUnauthorized: false,
        timeoutMs: 65_000,
      })
      .catch(() => {
        // Ping silencioso para despertar Render durante el login
      })
  },

  saveSession(session: AuthSession): void {
    try {
      const { storage, key } = getActiveStorage()
      storage.setItem(key, JSON.stringify(session))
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
      const { storage, key } = getActiveStorage()
      const raw = storage.getItem(key)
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
      const { storage, key } = getActiveStorage()
      storage.removeItem(key)
    } catch {
      // Ignorar si el almacenamiento no está disponible
    }
  },
}

registerAuthTokenProvider(() => authService.getStoredToken())
