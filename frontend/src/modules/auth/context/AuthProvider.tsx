import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react'
import { subscribeUnauthorized } from '../../core/services/http.client'
import {
  buildDemoSession,
  IS_FORCED_DEMO_BUILD,
  isDemoModeActive,
  setDemoModeActive,
} from '../../demo/demoMode'
import { resetDemoStore } from '../../demo/demoStore'
import {
  canRoleAccessModule,
  DEFAULT_ROUTE_BY_ROLE,
  MODULE_ROUTES,
  USER_ROLES,
  type AuthSession,
  type ModuleKey,
  type UserRole,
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
    if (isDemoModeActive() && !IS_FORCED_DEMO_BUILD) {
      setDemoModeActive(false)
      resetDemoStore()
    }
    dispatch({ type: 'LOGOUT' })
  }, [])

  const enterDemoMode = useCallback(
    (role: UserRole = USER_ROLES.DESARROLLADOR) => {
      setDemoModeActive(true)
      const session = buildDemoSession(role)
      authService.saveSession(session)
      dispatch({ type: 'LOGIN_SUCCESS', payload: session })
    },
    [],
  )

  const switchDemoRole = useCallback((role: UserRole) => {
    if (!isDemoModeActive()) return
    const session = buildDemoSession(role)
    authService.saveSession(session)
    dispatch({ type: 'LOGIN_SUCCESS', payload: session })
  }, [])

  const exitDemoMode = useCallback(() => {
    authService.clearSession()
    if (!IS_FORCED_DEMO_BUILD) {
      setDemoModeActive(false)
      resetDemoStore()
    }
    dispatch({ type: 'LOGOUT' })
  }, [])

  const clearSessionNotice = useCallback(() => {
    dispatch({ type: 'CLEAR_SESSION_NOTICE' })
  }, [])

  useEffect(() => {
    return subscribeUnauthorized((message) => {
      authService.clearSession()
      dispatch({
        type: 'LOGOUT',
        payload: {
          reason:
            message ||
            'Tu sesión ha expirado o tu cuenta fue desactivada. Inicia sesión nuevamente.',
        },
      })
    })
  }, [])

  useEffect(() => {
    if (!state.token) return

    const controller = new AbortController()

    authService
      .me({ signal: controller.signal })
      .then((usuario) => {
        if (controller.signal.aborted) return
        authService.updateStoredUser(usuario)
        dispatch({ type: 'UPDATE_USER', payload: usuario })
      })
      .catch(() => {
        // Si es 401, el cliente HTTP ya cierra la sesión vía subscribeUnauthorized.
        // Si es un error de red/timeout transitorio (ej. cold start), conservamos la sesión local.
      })

    return () => {
      controller.abort()
    }
  }, [state.token])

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
      enterDemoMode,
      switchDemoRole,
      exitDemoMode,
      clearSessionNotice,
      canAccess,
      allowedModules,
      defaultRoute,
    }),
    [
      state,
      loginSuccess,
      logout,
      enterDemoMode,
      switchDemoRole,
      exitDemoMode,
      clearSessionNotice,
      canAccess,
      allowedModules,
      defaultRoute,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
