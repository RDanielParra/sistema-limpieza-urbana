import { useSyncExternalStore } from 'react'
import { BRAND_CONFIG } from '../core/config/brand.config'
import {
  USER_ROLES,
  type AuthSession,
  type UserRole,
  type Usuario,
} from '../auth/models/auth.model'

export const IS_FORCED_DEMO_BUILD = import.meta.env.VITE_DEMO_MODE === 'true'

const DEMO_MODE_FLAG_KEY = 'slu_demo_mode_v1'
export const DEMO_SESSION_STORAGE_KEY = 'slu_demo_session_v1'
export const DEMO_TOKEN_PREFIX = 'demo-session-token-'

const DEMO_DOCUMENT_TITLE =
  'Sistema de Limpieza Urbana | Demostración Interactiva'

const DEMO_FAVICON_DATA_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M32 4L54 12V30C54 45.2 44.6 55.6 32 60C19.4 55.6 10 45.2 10 30V12L32 4Z' fill='%23721b3a' stroke='%23c89e4f' stroke-width='3'/%3E%3Crect x='21' y='31' width='6' height='13' rx='1' fill='%23ffffff'/%3E%3Crect x='29' y='23' width='6' height='21' rx='1' fill='%23e6cc96'/%3E%3Crect x='37' y='28' width='6' height='16' rx='1' fill='%23ffffff'/%3E%3C/svg%3E"

let originalFaviconHref: string | null = null

export const DEMO_BRAND = {
  department: 'Dirección de Limpieza Urbana',
  subtitle: 'Plataforma de Gestión Operativa · Entorno Demo',
  municipality: 'Municipio Modelo · Entorno de Demostración',
  period: 'Demo Interactiva',
  mobileTag: 'Demo Interactiva · Datos Ficticios',
} as const

export interface DemoPersona {
  role: UserRole
  shortLabel: string
  description: string
  usuario: Usuario
}

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    role: USER_ROLES.DESARROLLADOR,
    shortLabel: 'Administrador',
    description:
      'Acceso completo: estadísticas, captura de Excel, cargas mensuales y gestión de usuarios.',
    usuario: {
      id: 901,
      username: 'admin.demo',
      nombreCompleto: 'Carlos Mendoza Rivera',
      rol: USER_ROLES.DESARROLLADOR,
      activo: true,
    },
  },
  {
    role: USER_ROLES.JEFATURA,
    shortLabel: 'Jefatura',
    description:
      'Vista completa de Estadísticas con todos los indicadores, comparativas y exportaciones.',
    usuario: {
      id: 904,
      username: 'jefatura.demo',
      nombreCompleto: 'Ing. Roberto Garza Salinas',
      rol: USER_ROLES.JEFATURA,
      activo: true,
    },
  },
  {
    role: USER_ROLES.COORDINADOR,
    shortLabel: 'Coordinador',
    description:
      'Vista ejecutiva de solo lectura: KPIs, gráficas, comparativas, buscador y exportación.',
    usuario: {
      id: 902,
      username: 'coord.demo',
      nombreCompleto: 'Laura Torres Salgado',
      rol: USER_ROLES.COORDINADOR,
      activo: true,
    },
  },
  {
    role: USER_ROLES.ANALISTA,
    shortLabel: 'Analista',
    description:
      'Consulta y exportación restringida (demo: solo CIGA y OFICIO hasta Enero 2026).',
    usuario: {
      id: 905,
      username: 'analista.demo',
      nombreCompleto: 'Sofía Hernández Ríos',
      rol: USER_ROLES.ANALISTA,
      activo: true,
      categoriasPermitidasIds: [2, 3],
      fechaInicioPermitida: '2025-01-01',
      fechaFinPermitida: '2026-01-31',
    },
  },
  {
    role: USER_ROLES.CAPTURADOR,
    shortLabel: 'Capturador',
    description:
      'Flujo operativo: subir Excel, ver tus cargas recientes y solicitar eliminación con motivo.',
    usuario: {
      id: 903,
      username: 'captura.demo',
      nombreCompleto: 'Miguel Ángel Ruiz',
      rol: USER_ROLES.CAPTURADOR,
      activo: true,
    },
  },
] as const

const listeners = new Set<() => void>()

function readRuntimeDemoFlag(): boolean {
  if (IS_FORCED_DEMO_BUILD) return true
  try {
    return window.sessionStorage.getItem(DEMO_MODE_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

let cachedDemoActive = readRuntimeDemoFlag()

export function syncDemoDocumentTitle(active: boolean = cachedDemoActive): void {
  if (typeof document === 'undefined') return
  document.title = active ? DEMO_DOCUMENT_TITLE : BRAND_CONFIG.documentTitle

  const iconLink = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
  if (!iconLink) return

  if (originalFaviconHref === null) {
    originalFaviconHref = iconLink.getAttribute('href') ?? ''
  }

  if (active) {
    iconLink.type = 'image/svg+xml'
    iconLink.href = DEMO_FAVICON_DATA_URL
  } else if (originalFaviconHref) {
    iconLink.type = 'image/png'
    iconLink.href = originalFaviconHref
  }
}

if (cachedDemoActive) {
  syncDemoDocumentTitle(true)
}

export function isDemoModeActive(): boolean {
  return cachedDemoActive
}

export function setDemoModeActive(active: boolean): void {
  const nextActive = IS_FORCED_DEMO_BUILD ? true : active
  try {
    if (nextActive) {
      window.sessionStorage.setItem(DEMO_MODE_FLAG_KEY, '1')
    } else {
      window.sessionStorage.removeItem(DEMO_MODE_FLAG_KEY)
      window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY)
    }
  } catch {
    // Si sessionStorage no está disponible, se mantiene en memoria.
  }

  if (cachedDemoActive !== nextActive) {
    cachedDemoActive = nextActive
    syncDemoDocumentTitle(nextActive)
    for (const listener of listeners) {
      listener()
    }
  } else {
    syncDemoDocumentTitle(nextActive)
  }
}

export function subscribeDemoMode(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useDemoMode(): boolean {
  return useSyncExternalStore(
    subscribeDemoMode,
    isDemoModeActive,
    () => IS_FORCED_DEMO_BUILD,
  )
}

export function getDemoPersonaByRole(role: UserRole): DemoPersona {
  return (
    DEMO_PERSONAS.find((persona) => persona.role === role) ?? DEMO_PERSONAS[0]
  )
}

export function buildDemoSession(role: UserRole): AuthSession {
  const persona = getDemoPersonaByRole(role)
  return {
    token: `${DEMO_TOKEN_PREFIX}${role.toLowerCase()}`,
    usuario: { ...persona.usuario },
  }
}

export function parseDemoRoleParam(raw: string | null): UserRole {
  const normalized = raw?.trim().toLowerCase() ?? ''
  if (
    normalized === 'coordinador' ||
    normalized === 'consulta' ||
    normalized === 'jefatura'
  ) {
    return USER_ROLES.COORDINADOR
  }
  if (normalized === 'capturador' || normalized === 'captura') {
    return USER_ROLES.CAPTURADOR
  }
  return USER_ROLES.DESARROLLADOR
}
