import type { AuthAction, AuthState } from '../models/auth.model'
import { authService } from '../services/auth.service'

export const EMPTY_AUTH_STATE: AuthState = {
  usuario: null,
  token: null,
  isAuthenticated: false,
}

export function createInitialAuthState(): AuthState {
  const storedSession = authService.getStoredSession()

  if (!storedSession) {
    return EMPTY_AUTH_STATE
  }

  return {
    usuario: storedSession.usuario,
    token: storedSession.token,
    isAuthenticated: true,
  }
}

export function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN_SUCCESS':
      return {
        usuario: action.payload.usuario,
        token: action.payload.token,
        isAuthenticated: true,
      }

    case 'LOGOUT':
      return EMPTY_AUTH_STATE

    default:
      return state
  }
}
