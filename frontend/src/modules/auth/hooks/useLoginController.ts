import { useActionState, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { RENDER_COLD_START_HINT_MS } from '../../core/config/api.config'
import {
  DEFAULT_ROUTE_BY_ROLE,
  type LoginFormState,
} from '../models/auth.model'
import { authService } from '../services/auth.service'
import { useAuthController } from './useAuthController'

const INITIAL_LOGIN_FORM_STATE: LoginFormState = {
  status: 'idle',
  error: null,
  fieldError: null,
  lastUsername: '',
}

interface LocationState {
  from?: {
    pathname: string
  }
}

export function useLoginController() {
  const { state: authState, loginSuccess, clearSessionNotice } = useAuthController()
  const navigate = useNavigate()
  const location = useLocation()

  const usernameInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [isSlowRequest, setIsSlowRequest] = useState(false)

  useEffect(() => {
    usernameInputRef.current?.focus()
  }, [])

  const loginAction = async (
    _previousState: LoginFormState,
    formData: FormData,
  ): Promise<LoginFormState> => {
    clearSessionNotice()
    setIsSlowRequest(false)

    const username = String(formData.get('username') ?? '').trim()
    const password = String(formData.get('password') ?? '')

    if (!username) {
      usernameInputRef.current?.focus()
      return {
        status: 'error',
        error: 'Ingresa tu nombre de usuario.',
        fieldError: 'username',
        lastUsername: '',
      }
    }

    if (!password) {
      passwordInputRef.current?.focus()
      return {
        status: 'error',
        error: 'Ingresa tu contraseña para continuar.',
        fieldError: 'password',
        lastUsername: username,
      }
    }

    try {
      const session = await authService.login({ username, password })
      loginSuccess(session)

      const routeState = location.state as LocationState | null
      const requestedPath = routeState?.from?.pathname
      const targetPath =
        requestedPath && requestedPath !== '/login'
          ? requestedPath
          : DEFAULT_ROUTE_BY_ROLE[session.usuario.rol]

      navigate(targetPath, { replace: true })

      return {
        status: 'success',
        error: null,
        fieldError: null,
        lastUsername: username,
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión. Intenta nuevamente.'

      passwordInputRef.current?.focus()
      passwordInputRef.current?.select()

      return {
        status: 'error',
        error: message,
        fieldError: 'password',
        lastUsername: username,
      }
    }
  }

  const [formState, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_LOGIN_FORM_STATE,
  )

  useEffect(() => {
    if (!isPending) return

    const timer = window.setTimeout(() => {
      setIsSlowRequest(true)
    }, RENDER_COLD_START_HINT_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [isPending])

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => !prev)
    passwordInputRef.current?.focus()
  }

  return {
    formState,
    formAction,
    isPending,
    showColdStartHint: isPending && isSlowRequest,
    sessionNotice: authState.sessionNotice,
    showPassword,
    togglePasswordVisibility,
    usernameInputRef,
    passwordInputRef,
  }
}
