import type { AuthAction, AuthState } from '../models/auth.model'
import { authService } from '../services/auth.service'

export const EMPTY_AUTH_STATE: AuthState = {
  usuario: null,
  token: null,
  isAuthenticated: false,
  sessionNotice: null,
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
    sessionNotice: null,
  }
}

export function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN_SUCCESS':
      return {
        usuario: action.payload.usuario,
        token: action.payload.token,
        isAuthenticated: true,
        sessionNotice: null,
      }

    case 'UPDATE_USER':
      if (!state.isAuthenticated) return state
      return {
        ...state,
        usuario: action.payload,
      }

    case 'LOGOUT':
      return {
        ...EMPTY_AUTH_STATE,
        sessionNotice: action.payload?.reason ?? null,
      }

    case 'CLEAR_SESSION_NOTICE':
      if (state.sessionNotice === null) return state
      return {
        ...state,
        sessionNotice: null,
      }

    default:
      return state
  }
}
