import { createContext } from 'react'
import type {
  AuthSession,
  AuthState,
  ModuleKey,
  ModuleRouteConfig,
} from '../models/auth.model'

export interface AuthContextValue {
  state: AuthState
  loginSuccess: (session: AuthSession) => void
  logout: () => void
  clearSessionNotice: () => void
  canAccess: (moduleKey: ModuleKey) => boolean
  allowedModules: readonly ModuleRouteConfig[]
  defaultRoute: string
}

export const AuthContext = createContext<AuthContextValue | null>(null)
