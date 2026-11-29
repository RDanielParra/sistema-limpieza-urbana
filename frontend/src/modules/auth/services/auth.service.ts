import { API_BASE_URL, API_ENDPOINTS } from '../../core/config/api.config'
import { loadStoredUsers } from '../../usuarios/services/usuarios.service'
import type { AuthSession, LoginCredentials, Usuario } from '../models/auth.model'

const SESSION_STORAGE_KEY = 'slu_auth_session_v1'

export const AUTH_LOGIN_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.AUTH.LOGIN}`

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

export const authService = {
  async login(credentials: LoginCredentials): Promise<AuthSession> {
    await delay(400)

    const normalizedUsername = credentials.username.trim().toLowerCase()
    const password = credentials.password
    const users = loadStoredUsers()

    const match = users.find(
      (user) =>
        user.username.toLowerCase() === normalizedUsername &&
        user.password === password,
    )

    if (!match) {
      throw new Error('Nombre de usuario o contraseña incorrectos.')
    }

    if (!match.activo) {
      throw new Error(
        'Esta cuenta se encuentra desactivada. Contacta al administrador.',
      )
    }

    const usuario: Usuario = {
      id: match.id,
      username: match.username,
      nombreCompleto: match.nombreCompleto,
      rol: match.rol,
      activo: match.activo,
    }

    const session: AuthSession = {
      token: `mock-jwt-${match.rol.toLowerCase()}-${Date.now()}`,
      usuario,
    }

    this.saveSession(session)
    return session
  },

  saveSession(session: AuthSession): void {
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    } catch {
      // Si el almacenamiento no está disponible, se mantiene solo en memoria
    }
  },

  getStoredSession(): AuthSession | null {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
      if (!raw) return null

      const parsed = JSON.parse(raw) as Partial<AuthSession>
      if (!parsed.token || !parsed.usuario?.rol) return null

      return parsed as AuthSession
    } catch {
      return null
    }
  },

  clearSession(): void {
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY)
    } catch {
      // Ignorar si localStorage no está disponible
    }
  },
}
