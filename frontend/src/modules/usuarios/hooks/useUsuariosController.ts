import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import { useAuthController } from '../../auth/hooks/useAuthController'
import { USER_ROLES } from '../../auth/models/auth.model'
import type {
  RoleFilter,
  StatusFilter,
  Usuario,
} from '../models/usuario.model'
import {
  INITIAL_USUARIOS_STATE,
  usuariosReducer,
} from '../reducers/usuarios.reducer'
import { usuariosService } from '../services/usuarios.service'

export function useUsuariosController() {
  const { state: authState } = useAuthController()
  const [state, dispatch] = useReducer(usuariosReducer, INITIAL_USUARIOS_STATE)
  const feedbackTimerRef = useRef<number | null>(null)

  const scheduleFeedbackClear = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current)
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      dispatch({ type: 'CLEAR_FEEDBACK' })
      feedbackTimerRef.current = null
    }, 4500)
  }, [])

  const fetchAbortRef = useRef<AbortController | null>(null)

  const reloadUsuarios = useCallback(() => {
    fetchAbortRef.current?.abort()
    const controller = new AbortController()
    fetchAbortRef.current = controller

    dispatch({ type: 'FETCH_START' })
    usuariosService
      .listar({ signal: controller.signal })
      .then((usuarios) => {
        if (controller.signal.aborted) return
        dispatch({ type: 'FETCH_SUCCESS', payload: usuarios })
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return
        }
        dispatch({
          type: 'FETCH_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo cargar la lista de usuarios.',
        })
      })
  }, [])

  useEffect(() => {
    reloadUsuarios()

    return () => {
      fetchAbortRef.current?.abort()
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
      }
    }
  }, [reloadUsuarios])

  const handleUserCreated = useCallback(
    (usuario: Usuario) => {
      dispatch({ type: 'USER_CREATED', payload: usuario })
      scheduleFeedbackClear()
    },
    [scheduleFeedbackClear],
  )

  const handleUserUpdated = useCallback(
    (usuario: Usuario) => {
      dispatch({ type: 'USER_UPDATED', payload: usuario })
      scheduleFeedbackClear()
    },
    [scheduleFeedbackClear],
  )

  const toggleUserStatus = useCallback(
    async (usuario: Usuario) => {
      if (authState.usuario?.id === usuario.id) {
        dispatch({
          type: 'TOGGLE_STATUS_ERROR',
          payload:
            'No puedes modificar tu propia cuenta mientras tienes sesión activa.',
        })
        scheduleFeedbackClear()
        return
      }

      dispatch({ type: 'TOGGLE_STATUS_START', payload: usuario.id })
      try {
        const updated = await usuariosService.actualizarEstado(usuario.id, {
          activo: !usuario.activo,
        })
        dispatch({ type: 'TOGGLE_STATUS_SUCCESS', payload: updated })
        scheduleFeedbackClear()
      } catch (err) {
        dispatch({
          type: 'TOGGLE_STATUS_ERROR',
          payload:
            err instanceof Error
              ? err.message
              : 'No se pudo actualizar el estado del usuario.',
        })
      }
    },
    [authState.usuario?.id, scheduleFeedbackClear],
  )

  const setSearchTerm = useCallback((value: string) => {
    dispatch({ type: 'SET_SEARCH', payload: value })
  }, [])

  const setRoleFilter = useCallback((role: RoleFilter) => {
    dispatch({ type: 'SET_ROLE_FILTER', payload: role })
  }, [])

  const setStatusFilter = useCallback((status: StatusFilter) => {
    dispatch({ type: 'SET_STATUS_FILTER', payload: status })
  }, [])

  const clearFeedback = useCallback(() => {
    dispatch({ type: 'CLEAR_FEEDBACK' })
  }, [])

  const filteredUsers = useMemo(() => {
    const query = state.searchTerm.trim().toLowerCase()
    return state.usuarios.filter((user) => {
      if (state.roleFilter !== 'ALL' && user.rol !== state.roleFilter) {
        return false
      }
      if (state.statusFilter === 'ACTIVE' && !user.activo) return false
      if (state.statusFilter === 'INACTIVE' && user.activo) return false
      if (!query) return true

      return (
        user.nombreCompleto.toLowerCase().includes(query) ||
        user.username.toLowerCase().includes(query) ||
        user.rol.toLowerCase().includes(query)
      )
    })
  }, [state.usuarios, state.roleFilter, state.statusFilter, state.searchTerm])

  const summary = useMemo(() => {
    const total = state.usuarios.length
    const activos = state.usuarios.filter((u) => u.activo).length
    const inactivos = total - activos
    const desarrolladores = state.usuarios.filter(
      (u) => u.rol === USER_ROLES.DESARROLLADOR,
    ).length
    const coordinadores = state.usuarios.filter(
      (u) =>
        u.rol === USER_ROLES.COORDINADOR ||
        u.rol === USER_ROLES.JEFATURA ||
        u.rol === USER_ROLES.ANALISTA,
    ).length
    const capturadores = state.usuarios.filter(
      (u) => u.rol === USER_ROLES.CAPTURADOR,
    ).length

    return {
      total,
      activos,
      inactivos,
      desarrolladores,
      coordinadores,
      capturadores,
    }
  }, [state.usuarios])

  return {
    state,
    currentUserId: authState.usuario?.id ?? null,
    filteredUsers,
    summary,
    handleUserCreated,
    handleUserUpdated,
    toggleUserStatus,
    setSearchTerm,
    setRoleFilter,
    setStatusFilter,
    clearFeedback,
    reloadUsuarios,
  }
}
