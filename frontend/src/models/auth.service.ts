import { API_BASE_URL, API_ENDPOINTS } from './api.model'
import {
  USER_ROLES,
  type AuthSession,
  type LoginCredentials,
  type Usuario,
} from './auth.model'

interface MockUserRecord extends Usuario {
  password: string
}

const SESSION_STORAGE_KEY = 'slu_auth_session_v1'

/**
 * Endpoint objetivo cuando se conecte el backend.
 */
export const AUTH_LOGIN_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.AUTH.LOGIN}`

/**
 * Usuarios simulados para pruebas locales por nombre de usuario y contraseña.
 */
export const MOCK_USERS: readonly MockUserRecord[] = [
  {
    id: 1,
    username: 'desarrollador',
    nombreCompleto: 'Administrador Desarrollador',
    password: 'dev123',
    rol: USER_ROLES.DESARROLLADOR,
    activo: true,
  },
  {
    id: 2,
    username: 'coordinador',
    nombreCompleto: 'Coordinación de Operaciones',
    password: 'coord123',
    rol: USER_ROLES.COORDINADOR,
    activo: true,
  },
  {
    id: 3,
    username: 'capturador',
    nombreCompleto: 'Capturista de Reportes',
    password: 'cap123',
    rol: USER_ROLES.CAPTURADOR,
    activo: true,
  },
] as const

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

    const match = MOCK_USERS.find(
      (user) =>
        user.username.toLowerCase() === normalizedUsername &&
        user.password === password,
    )

    if (!match || !match.activo) {
      throw new Error('Nombre de usuario o contraseña incorrectos.')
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
