import { useCallback, useMemo, useReducer, type ReactNode } from 'react'
import {
  canRoleAccessModule,
  DEFAULT_ROUTE_BY_ROLE,
  MODULE_ROUTES,
  type AuthSession,
  type ModuleKey,
} from '../models/auth.model'
import { authReducer, createInitialAuthState } from '../reducers/auth.reducer'
import { authService } from '../services/auth.service'
import { AuthContext, type AuthContextValue } from './auth.context'

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, dispatch] = useReducer(authReducer, undefined, createInitialAuthState)

  const loginSuccess = useCallback((session: AuthSession) => {
    authService.saveSession(session)
    dispatch({ type: 'LOGIN_SUCCESS', payload: session })
  }, [])

  const logout = useCallback(() => {
    authService.clearSession()
    dispatch({ type: 'LOGOUT' })
  }, [])

  const canAccess = useCallback(
    (moduleKey: ModuleKey): boolean => {
      if (!state.usuario) return false
      return canRoleAccessModule(state.usuario.rol, moduleKey)
    },
    [state.usuario],
  )

  const allowedModules = useMemo(() => {
    if (!state.usuario) return []
    return MODULE_ROUTES.filter((route) => route.allowedRoles.includes(state.usuario!.rol))
  }, [state.usuario])

  const defaultRoute = state.usuario
    ? DEFAULT_ROUTE_BY_ROLE[state.usuario.rol]
    : '/login'

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      loginSuccess,
      logout,
      canAccess,
      allowedModules,
      defaultRoute,
    }),
    [state, loginSuccess, logout, canAccess, allowedModules, defaultRoute],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
