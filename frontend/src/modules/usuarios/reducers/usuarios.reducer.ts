import type { UsuariosAction, UsuariosState } from '../models/usuario.model'

export const INITIAL_USUARIOS_STATE: UsuariosState = {
  usuarios: [],
  isLoading: true,
  togglingUserId: null,
  error: null,
  feedback: null,
  searchTerm: '',
  roleFilter: 'ALL',
  statusFilter: 'ALL',
}

export function usuariosReducer(
  state: UsuariosState,
  action: UsuariosAction,
): UsuariosState {
  switch (action.type) {
    case 'FETCH_START':
      return {
        ...state,
        isLoading: true,
        error: null,
      }

    case 'FETCH_SUCCESS':
      return {
        ...state,
        usuarios: action.payload,
        isLoading: false,
        error: null,
      }

    case 'FETCH_ERROR':
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      }

    case 'USER_CREATED':
      return {
        ...state,
        usuarios: [...state.usuarios, action.payload],
        error: null,
        feedback: `Usuario "${action.payload.username}" creado correctamente.`,
      }

    case 'USER_UPDATED':
      return {
        ...state,
        usuarios: state.usuarios.map((user) =>
          user.id === action.payload.id ? action.payload : user,
        ),
        error: null,
        feedback: `Usuario "${action.payload.username}" actualizado correctamente.`,
      }

    case 'TOGGLE_STATUS_START':
      return {
        ...state,
        togglingUserId: action.payload,
        error: null,
      }

    case 'TOGGLE_STATUS_SUCCESS':
      return {
        ...state,
        togglingUserId: null,
        usuarios: state.usuarios.map((user) =>
          user.id === action.payload.id ? action.payload : user,
        ),
        feedback: action.payload.activo
          ? `Cuenta "${action.payload.username}" activada.`
          : `Cuenta "${action.payload.username}" desactivada.`,
      }

    case 'TOGGLE_STATUS_ERROR':
      return {
        ...state,
        togglingUserId: null,
        error: action.payload,
      }

    case 'SET_SEARCH':
      return { ...state, searchTerm: action.payload }

    case 'SET_ROLE_FILTER':
      return { ...state, roleFilter: action.payload }

    case 'SET_STATUS_FILTER':
      return { ...state, statusFilter: action.payload }

    case 'CLEAR_FEEDBACK':
      return { ...state, feedback: null, error: null }

    default:
      return state
  }
}
