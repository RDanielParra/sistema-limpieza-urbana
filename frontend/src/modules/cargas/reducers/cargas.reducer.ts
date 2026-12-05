import type {
  CargasAdminAction,
  CargasAdminState,
} from '../models/carga.model'

export const INITIAL_CARGAS_STATE: CargasAdminState = {
  cargas: [],
  solicitudes: [],
  isLoading: true,
  deletingCargaId: null,
  submittingSolicitudCargaId: null,
  resolvingSolicitudId: null,
  yearFilter: 'ALL',
  searchTerm: '',
  error: null,
  feedback: null,
}

export function cargasReducer(
  state: CargasAdminState,
  action: CargasAdminAction,
): CargasAdminState {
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
        isLoading: false,
        cargas: action.payload.cargas,
        solicitudes: action.payload.solicitudes,
        error: action.payload.partialError ?? null,
      }

    case 'FETCH_PARTIAL':
      return { ...state, cargas: action.payload, isLoading: false, error: 'Se cargó el historial, pero no se pudieron actualizar las solicitudes.' }

    case 'FETCH_ERROR':
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      }

    case 'SET_YEAR_FILTER':
      return {
        ...state,
        yearFilter: action.payload,
      }

    case 'SET_SEARCH':
      return {
        ...state,
        searchTerm: action.payload,
      }

    case 'DELETE_START':
      return {
        ...state,
        deletingCargaId: action.payload,
        error: null,
        feedback: null,
      }

    case 'DELETE_SUCCESS':
      return {
        ...state,
        deletingCargaId: null,
        cargas: state.cargas.filter((item) => item.id !== action.payload.id),
        solicitudes: state.solicitudes.filter(
          (item) => item.cargaId !== action.payload.id,
        ),
        feedback: action.payload.message,
        error: null,
      }

    case 'DELETE_ERROR':
      return {
        ...state,
        deletingCargaId: null,
        error: action.payload,
      }

    case 'SOLICITUD_START':
      return {
        ...state,
        submittingSolicitudCargaId: action.payload,
        error: null,
        feedback: null,
      }

    case 'SOLICITUD_SUCCESS': {
      const sol = action.payload.solicitud
      return {
        ...state,
        submittingSolicitudCargaId: null,
        cargas: state.cargas.map((carga) =>
          carga.id === sol.cargaId
            ? {
                ...carga,
                solicitudPendiente: {
                  id: sol.id,
                  motivo: sol.motivo,
                  usuarioId: sol.usuarioId,
                  usuarioNombre: sol.usuarioNombre,
                  creadoEn: sol.creadoEn,
                },
              }
            : carga,
        ),
        solicitudes: [sol, ...state.solicitudes],
        feedback: action.payload.message,
        error: null,
      }
    }

    case 'SOLICITUD_ERROR':
      return {
        ...state,
        submittingSolicitudCargaId: null,
        error: action.payload,
      }

    case 'RESOLVER_START':
      return {
        ...state,
        resolvingSolicitudId: action.payload,
        error: null,
        feedback: null,
      }

    case 'RESOLVER_APROBADA':
      return {
        ...state,
        resolvingSolicitudId: null,
        cargas: state.cargas.filter((c) => c.id !== action.payload.cargaId),
        solicitudes: state.solicitudes.filter(
          (s) => s.cargaId !== action.payload.cargaId,
        ),
        feedback: action.payload.message,
        error: null,
      }

    case 'RESOLVER_RECHAZADA': {
      const updated = action.payload.solicitud
      return {
        ...state,
        resolvingSolicitudId: null,
        cargas: state.cargas.map((carga) =>
          carga.id === updated.cargaId
            ? { ...carga, solicitudPendiente: null }
            : carga,
        ),
        solicitudes: state.solicitudes.map((s) =>
          s.id === updated.id ? updated : s,
        ),
        feedback: action.payload.message,
        error: null,
      }
    }

    case 'RESOLVER_ERROR':
      return {
        ...state,
        resolvingSolicitudId: null,
        error: action.payload,
      }

    case 'CLEAR_FEEDBACK':
      return {
        ...state,
        error: null,
        feedback: null,
      }

    default:
      return state
  }
}
