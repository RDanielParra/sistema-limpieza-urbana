import { USER_ROLES, type Usuario } from '../../auth/models/auth.model'
import { API_BASE_URL, API_ENDPOINTS } from '../../core/config/api.config'
import type {
  ActualizarEstadoUsuarioRequest,
  ActualizarUsuarioRequest,
  CrearUsuarioRequest,
} from '../models/usuario.model'

export const USUARIOS_BASE_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.USUARIOS.BASE}`

export interface StoredMockUser extends Usuario {
  password: string
}

const USERS_STORAGE_KEY = 'slu_mock_users_v1'

export const SEED_MOCK_USERS: readonly StoredMockUser[] = [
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
  {
    id: 4,
    username: 'mlopez',
    nombreCompleto: 'María Elena López Garza',
    password: 'cap123',
    rol: USER_ROLES.CAPTURADOR,
    activo: true,
  },
  {
    id: 5,
    username: 'rgarcia',
    nombreCompleto: 'Roberto García Villarreal',
    password: 'coord123',
    rol: USER_ROLES.COORDINADOR,
    activo: false,
  },
] as const

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function toPublicUsuario(record: StoredMockUser): Usuario {
  return {
    id: record.id,
    username: record.username,
    nombreCompleto: record.nombreCompleto,
    rol: record.rol,
    activo: record.activo,
  }
}

export function loadStoredUsers(): StoredMockUser[] {
  try {
    const raw = window.localStorage.getItem(USERS_STORAGE_KEY)
    if (!raw) return [...SEED_MOCK_USERS]

    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...SEED_MOCK_USERS]
    }
    return parsed as StoredMockUser[]
  } catch {
    return [...SEED_MOCK_USERS]
  }
}

function saveStoredUsers(users: readonly StoredMockUser[]): void {
  try {
    window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
  } catch {
    // Si localStorage no está disponible, se continúa en memoria
  }
}

export const usuariosService = {
  async listar(): Promise<Usuario[]> {
    await delay(250)
    return loadStoredUsers().map(toPublicUsuario)
  },

  async crear(request: CrearUsuarioRequest): Promise<Usuario> {
    await delay(450)

    const currentUsers = loadStoredUsers()
    const normalizedUsername = request.username.trim().toLowerCase()

    const alreadyExists = currentUsers.some(
      (user) => user.username.toLowerCase() === normalizedUsername,
    )
    if (alreadyExists) {
      throw new Error(
        `Ya existe un usuario registrado con el nombre "${normalizedUsername}".`,
      )
    }

    const nextId =
      currentUsers.reduce((maxId, user) => Math.max(maxId, user.id), 0) + 1

    const createdRecord: StoredMockUser = {
      id: nextId,
      username: normalizedUsername,
      nombreCompleto: request.nombreCompleto.trim(),
      password: request.password,
      rol: request.rol,
      activo: true,
    }

    saveStoredUsers([...currentUsers, createdRecord])
    return toPublicUsuario(createdRecord)
  },

  async actualizar(
    id: number,
    request: ActualizarUsuarioRequest,
  ): Promise<Usuario> {
    await delay(400)

    const currentUsers = loadStoredUsers()
    const normalizedUsername = request.username.trim().toLowerCase()

    const duplicate = currentUsers.some(
      (user) =>
        user.id !== id && user.username.toLowerCase() === normalizedUsername,
    )
    if (duplicate) {
      throw new Error(
        `Ya existe otro usuario registrado con el nombre "${normalizedUsername}".`,
      )
    }

    let updatedRecord: StoredMockUser | null = null

    const nextUsers = currentUsers.map((user) => {
      if (user.id !== id) return user
      updatedRecord = {
        ...user,
        nombreCompleto: request.nombreCompleto.trim(),
        username: normalizedUsername,
        rol: request.rol,
        password: request.password ? request.password : user.password,
      }
      return updatedRecord
    })

    if (!updatedRecord) {
      throw new Error(`No se encontró el usuario con id ${id}.`)
    }

    saveStoredUsers(nextUsers)
    return toPublicUsuario(updatedRecord)
  },

  async actualizarEstado(
    id: number,
    request: ActualizarEstadoUsuarioRequest,
  ): Promise<Usuario> {
    await delay(300)

    const currentUsers = loadStoredUsers()
    let updatedRecord: StoredMockUser | null = null

    const nextUsers = currentUsers.map((user) => {
      if (user.id !== id) return user
      updatedRecord = { ...user, activo: request.activo }
      return updatedRecord
    })

    if (!updatedRecord) {
      throw new Error(`No se encontró el usuario con id ${id}.`)
    }

    saveStoredUsers(nextUsers)
    return toPublicUsuario(updatedRecord)
  },
}
