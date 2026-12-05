import {
  AlertCircle,
  Calendar,
  Eye,
  EyeOff,
  Filter,
  Loader2,
  Lock,
  Pencil,
  RefreshCw,
  Save,
  Shield,
  User,
  UserPlus,
  X,
} from 'lucide-react'
import { useActionState, useEffect, useRef, useState } from 'react'
import { USER_ROLES, type UserRole } from '../../auth/models/auth.model'
import type { CategoriaCatalogoDto } from '../../estadisticas/models/estadisticas.model'
import { estadisticasService } from '../../estadisticas/services/estadisticas.service'
import {
  ROLE_DESCRIPTIONS,
  type UserFormState,
  type Usuario,
} from '../models/usuario.model'
import { usuariosService } from '../services/usuarios.service'

const AVAILABLE_ROLES: readonly UserRole[] = [
  USER_ROLES.CAPTURADOR,
  USER_ROLES.ANALISTA,
  USER_ROLES.COORDINADOR,
  USER_ROLES.JEFATURA,
  USER_ROLES.DESARROLLADOR,
]

interface UserFormModalProps {
  editingUser?: Usuario | null
  onClose: () => void
  onSaved: (usuario: Usuario, isEdit: boolean) => void
}

export function UserFormModal({
  editingUser = null,
  onClose,
  onSaved,
}: UserFormModalProps) {
  const isEditMode = Boolean(editingUser)

  const nombreInputRef = useRef<HTMLInputElement>(null)
  const usernameInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)

  const [selectedRole, setSelectedRole] = useState<UserRole>(
    editingUser?.rol ?? USER_ROLES.CAPTURADOR,
  )
  const [showPassword, setShowPassword] = useState(false)
  const [categoriasCatalogo, setCategoriasCatalogo] = useState<
    CategoriaCatalogoDto[]
  >([])
  const [categoriasStatus, setCategoriasStatus] = useState<
    'loading' | 'loaded' | 'error'
  >('loading')
  const [categoriasError, setCategoriasError] = useState<string | null>(null)
  const [categoriasReloadKey, setCategoriasReloadKey] = useState(0)
  const [confirmSinRestriccionCategorias, setConfirmSinRestriccionCategorias] =
    useState(false)
  const [selectedCategorias, setSelectedCategorias] = useState<number[]>(
    editingUser?.categoriasPermitidasIds ?? [],
  )
  const [fechaInicioPermitida, setFechaInicioPermitida] = useState<string>(
    editingUser?.fechaInicioPermitida ?? '',
  )
  const [fechaFinPermitida, setFechaFinPermitida] = useState<string>(
    editingUser?.fechaFinPermitida ?? '',
  )

  const [catalogAttempt, setCatalogAttempt] = useState(0)
  const [catalogFailed, setCatalogFailed] = useState(false)
  const [allowAll, setAllowAll] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    estadisticasService
      .obtenerCategorias({ signal: controller.signal })
      .then((cats) => {
        if (!controller.signal.aborted) {
          setCategoriasCatalogo(cats)
          setCategoriasStatus('loaded')
          setCategoriasError(null)
          setConfirmSinRestriccionCategorias(false)
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setCategoriasStatus('error')
        setCategoriasError(
          err instanceof Error && err.message
            ? err.message
            : 'No se pudo cargar el catálogo de categorías.',
        )
      })
    return () => controller.abort()
  }, [categoriasReloadKey])

  const handleRetryCategorias = () => {
    setCategoriasStatus('loading')
    setCategoriasError(null)
    setCategoriasReloadKey((prev) => prev + 1)
  }

  const toggleCategoriaPermitida = (id: number) => {
    setSelectedCategorias((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  useEffect(() => {
    nombreInputRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const initialFormState: UserFormState = {
    status: 'idle',
    error: null,
    fieldError: null,
    values: {
      nombreCompleto: editingUser?.nombreCompleto ?? '',
      username: editingUser?.username ?? '',
      rol: editingUser?.rol ?? USER_ROLES.CAPTURADOR,
    },
  }

  const submitUserAction = async (
    _prevState: UserFormState,
    formData: FormData,
  ): Promise<UserFormState> => {
    const nombreCompleto = String(formData.get('nombreCompleto') ?? '').trim()
    const username = String(formData.get('username') ?? '').trim()
    const password = String(formData.get('password') ?? '')
    const rol = (String(formData.get('rol') ?? selectedRole) ||
      USER_ROLES.CAPTURADOR) as UserRole

    const preserved = { nombreCompleto, username, rol }

    if (nombreCompleto.length < 3) {
      nombreInputRef.current?.focus()
      return {
        status: 'error',
        error: 'Ingresa el nombre completo (mínimo 3 caracteres).',
        fieldError: 'nombreCompleto',
        values: preserved,
      }
    }

    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
      usernameInputRef.current?.focus()
      return {
        status: 'error',
        error:
          'El nombre de usuario debe tener entre 3 y 30 caracteres (solo letras, números, punto, guion o guion bajo, sin espacios).',
        fieldError: 'username',
        values: preserved,
      }
    }

    if (!isEditMode && password.length < 8) {
      passwordInputRef.current?.focus()
      return {
        status: 'error',
        error: 'La contraseña debe tener al menos 8 caracteres.',
        fieldError: 'password',
        values: preserved,
      }
    }

    if (isEditMode && password.length > 0 && password.length < 8) {
      passwordInputRef.current?.focus()
      return {
        status: 'error',
        error:
          'Si deseas cambiar la contraseña, debe tener al menos 8 caracteres.',
        fieldError: 'password',
        values: preserved,
      }
    }

    if (rol === USER_ROLES.ANALISTA && categoriasStatus === 'loading') {
      return {
        status: 'error',
        error:
          'Espera un momento mientras termina de cargar el catálogo de categorías.',
        fieldError: 'rol',
        values: preserved,
      }
    }

    if (
      rol === USER_ROLES.ANALISTA &&
      categoriasStatus === 'error' &&
      !confirmSinRestriccionCategorias
    ) {
      return {
        status: 'error',
        error:
          selectedCategorias.length > 0
            ? 'No se pudo cargar el catálogo de categorías. Reintenta la carga o marca la confirmación para conservar las restricciones actuales.'
            : 'No se pudo cargar el catálogo de categorías. Reintenta la carga o marca la confirmación explícita para guardar sin restricción de categorías.',
        fieldError: 'rol',
        values: preserved,
      }
    }

    if (
      rol === USER_ROLES.ANALISTA &&
      fechaInicioPermitida &&
      fechaFinPermitida &&
      fechaInicioPermitida > fechaFinPermitida
    ) {
      return {
        status: 'error',
        error:
          'La fecha inicial permitida no puede ser mayor que la fecha final permitida.',
        fieldError: 'rol',
        values: preserved,
      }
    }

    const analistaScopePayload =
      rol === USER_ROLES.ANALISTA
        ? {
            categoriasPermitidasIds:
              selectedCategorias.length > 0 ? selectedCategorias : null,
            fechaInicioPermitida: fechaInicioPermitida || null,
            fechaFinPermitida: fechaFinPermitida || null,
          }
        : {
            categoriasPermitidasIds: null,
            fechaInicioPermitida: null,
            fechaFinPermitida: null,
          }

    try {
      const saved =
        isEditMode && editingUser
          ? await usuariosService.actualizar(editingUser.id, {
              nombreCompleto,
              username,
              rol,
              password: password || undefined,
              ...analistaScopePayload,
            })
          : await usuariosService.crear({
              nombreCompleto,
              username,
              password,
              rol,
              ...analistaScopePayload,
            })

      onSaved(saved, isEditMode)
      onClose()

      return {
        status: 'success',
        error: null,
        fieldError: null,
        values: preserved,
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la información del usuario.'
      usernameInputRef.current?.focus()
      return {
        status: 'error',
        error: message,
        fieldError: 'username',
        values: preserved,
      }
    }
  }

  const [formState, formAction, isPending] = useActionState(
    submitUserAction,
    initialFormState,
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-gris-950/60 dark:bg-black/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose()
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-blanco dark:bg-dark-surface rounded-t-2xl sm:rounded-2xl border-t sm:border border-gris-200 dark:border-dark-border shadow-2xl overflow-hidden transition-colors duration-200 animate-slu-sheet-up sm:animate-slu-panel-in">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400 dark:to-guindo-700 shrink-0" />

        <div className="px-5 pt-4 pb-3.5 sm:px-7 sm:pt-6 sm:pb-4 border-b border-gris-200 dark:border-dark-border flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
              {isEditMode ? (
                <Pencil className="h-5 w-5" />
              ) : (
                <UserPlus className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="user-form-modal-title"
                className="text-base sm:text-lg font-bold text-gris-900 dark:text-dark-text"
              >
                {isEditMode ? 'Editar usuario' : 'Nuevo usuario'}
              </h2>
              <p className="text-xs text-gris-500 dark:text-dark-muted">
                {isEditMode
                  ? 'Modifica nombre, usuario, rol o asigna una nueva contraseña opcional.'
                  : 'Asigna nombre de usuario, contraseña y rol de acceso.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Cerrar ventana"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-gris-500 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text hover:bg-gris-100 dark:hover:bg-dark-elevated transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form action={formAction} className="flex-1 flex flex-col min-h-0" noValidate>
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-7 sm:py-5 space-y-4">
            {formState.error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-3.5 py-2.5 text-xs text-guindo-900 dark:text-guindo-100"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-guindo-900 dark:text-dorado-300" />
                <span>{formState.error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="usuario-nombre-completo"
                className="block text-xs font-semibold text-gris-800 dark:text-dark-text/90"
              >
                Nombre completo
              </label>
              <input
                ref={nombreInputRef}
                id="usuario-nombre-completo"
                name="nombreCompleto"
                type="text"
                defaultValue={formState.values.nombreCompleto}
                disabled={isPending}
                placeholder="Ej. Juan Carlos Martínez"
                aria-invalid={formState.fieldError === 'nombreCompleto'}
                className={`w-full rounded-lg border bg-blanco dark:bg-dark-canvas px-3.5 py-2.5 sm:py-2 text-base sm:text-sm text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:ring-2 focus:ring-dorado-500/35 focus:border-guindo-900 dark:focus:border-dorado-400 ${
                  formState.fieldError === 'nombreCompleto'
                    ? 'border-guindo-800 dark:border-guindo-600'
                    : 'border-gris-300 dark:border-dark-border'
                }`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="usuario-username"
                  className="block text-xs font-semibold text-gris-800 dark:text-dark-text/90"
                >
                  Nombre de usuario
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gris-500 dark:text-dark-muted" />
                  <input
                    ref={usernameInputRef}
                    id="usuario-username"
                    name="username"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    defaultValue={formState.values.username}
                    disabled={isPending}
                    placeholder="Ej. jmartinez"
                    aria-invalid={formState.fieldError === 'username'}
                    className={`w-full rounded-lg border bg-blanco dark:bg-dark-canvas pl-9 pr-3 py-2.5 sm:py-2 text-base sm:text-sm text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:ring-2 focus:ring-dorado-500/35 focus:border-guindo-900 dark:focus:border-dorado-400 ${
                      formState.fieldError === 'username'
                        ? 'border-guindo-800 dark:border-guindo-600'
                        : 'border-gris-300 dark:border-dark-border'
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="usuario-password"
                  className="block text-xs font-semibold text-gris-800 dark:text-dark-text/90"
                >
                  {isEditMode ? 'Nueva contraseña (opcional)' : 'Contraseña'}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gris-500 dark:text-dark-muted" />
                  <input
                    ref={passwordInputRef}
                    id="usuario-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    disabled={isPending}
                    placeholder={
                      isEditMode
                        ? 'Dejar vacío para conservar'
                        : 'Mínimo 8 caracteres'
                    }
                    aria-invalid={formState.fieldError === 'password'}
                    className={`w-full rounded-lg border bg-blanco dark:bg-dark-canvas pl-9 pr-11 py-2.5 sm:py-2 text-base sm:text-sm text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:ring-2 focus:ring-dorado-500/35 focus:border-guindo-900 dark:focus:border-dorado-400 ${
                      formState.fieldError === 'password'
                        ? 'border-guindo-800 dark:border-guindo-600'
                        : 'border-gris-300 dark:border-dark-border'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowPassword((prev) => !prev)
                      passwordInputRef.current?.focus()
                    }}
                    disabled={isPending}
                    aria-label={
                      showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-md text-gris-500 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="flex items-center gap-1.5 text-xs font-semibold text-gris-800 dark:text-dark-text/90">
                <Shield className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
                <span>Rol y permisos</span>
              </legend>
              <input type="hidden" name="rol" value={selectedRole} />

              <div className="grid grid-cols-1 gap-2">
                {AVAILABLE_ROLES.map((role) => {
                  const isSelected = selectedRole === role
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={isPending}
                      onClick={() => setSelectedRole(role)}
                      className={`text-left rounded-xl border px-3.5 py-2.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-guindo-900 dark:border-dorado-400 bg-guindo-50 dark:bg-guindo-900/35'
                          : 'border-gris-200 dark:border-dark-border bg-blanco dark:bg-dark-canvas hover:border-dorado-500/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${
                            isSelected
                              ? 'text-guindo-900 dark:text-dorado-300'
                              : 'text-gris-900 dark:text-dark-text'
                          }`}
                        >
                          {role}
                        </span>
                        <span
                          className={`h-3.5 w-3.5 rounded-full border-2 flex items-center justify-center ${
                            isSelected
                              ? 'border-guindo-900 dark:border-dorado-400'
                              : 'border-gris-300 dark:border-dark-border'
                          }`}
                        >
                          {isSelected && (
                            <span className="h-1.5 w-1.5 rounded-full bg-guindo-900 dark:bg-dorado-400" />
                          )}
                        </span>
                      </div>
                      <p className="text-[11px] text-gris-500 dark:text-dark-muted mt-0.5">
                        {ROLE_DESCRIPTIONS[role]}
                      </p>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            {selectedRole === USER_ROLES.ANALISTA && (
              <div className="rounded-xl border border-dorado-500/45 bg-dorado-100/35 dark:bg-dorado-500/10 p-3.5 sm:p-4 space-y-3.5">
                <div className="flex items-start gap-2">
                  <Filter className="h-4 w-4 text-dorado-700 dark:text-dorado-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-gris-900 dark:text-dark-text">
                      Restricciones del Analista en Estadísticas
                    </p>
                    <p className="text-[11px] text-gris-600 dark:text-dark-muted">
                      Opcional: limita qué categorías o hasta qué fecha puede consultar y exportar. Si dejas un campo vacío, no tendrá restricción en ese criterio.
                    </p>
                  </div>
                </div>

                {categoriasStatus === 'loading' ? (
                  <div className="flex items-center gap-2 rounded-lg border border-gris-200 dark:border-dark-border bg-blanco/70 dark:bg-dark-surface/70 px-3 py-2 text-[11px] text-gris-600 dark:text-dark-muted">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-guindo-900 dark:text-dorado-300 shrink-0" />
                    <span>Cargando catálogo de categorías...</span>
                  </div>
                ) : categoriasStatus === 'error' ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-guindo-700/35 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 p-3 space-y-2.5 text-[11px] text-guindo-900 dark:text-guindo-100"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-guindo-900 dark:text-dorado-300" />
                        <span>
                          No se pudo cargar el catálogo de categorías
                          {categoriasError ? ` (${categoriasError})` : ''}. Reintenta para restringir categorías o confirma continuar explícitamente.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRetryCategorias}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-md border border-guindo-700/35 dark:border-guindo-500/60 bg-blanco dark:bg-dark-surface px-2.5 py-1 text-[11px] font-semibold text-guindo-900 dark:text-guindo-100 hover:bg-guindo-100 dark:hover:bg-guindo-900/50 cursor-pointer shrink-0"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Reintentar</span>
                      </button>
                    </div>
                    <label className="flex items-start gap-2 cursor-pointer font-semibold text-gris-900 dark:text-dark-text bg-blanco/85 dark:bg-dark-surface/80 px-2.5 py-2 rounded-md border border-guindo-700/20 dark:border-guindo-700/50">
                      <input
                        type="checkbox"
                        checked={confirmSinRestriccionCategorias}
                        disabled={isPending}
                        onChange={(e) =>
                          setConfirmSinRestriccionCategorias(e.target.checked)
                        }
                        className="mt-0.5 h-3.5 w-3.5 accent-guindo-900 cursor-pointer shrink-0"
                      />
                      <span>
                        {selectedCategorias.length > 0
                          ? `Confirmo guardar conservando las ${selectedCategorias.length} categoría(s) asignadas sin modificar el catálogo`
                          : 'Confirmo guardar sin restricción de categorías (acceso a todas)'}
                      </span>
                    </label>
                  </div>
                ) : categoriasCatalogo.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-gris-800 dark:text-dark-text">
                        Categorías permitidas{' '}
                        <span className="font-normal text-gris-500 dark:text-dark-muted">
                          ({selectedCategorias.length === 0 ? 'Todas' : `${selectedCategorias.length} seleccionada(s)`})
                        </span>
                      </span>
                      {selectedCategorias.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategorias([])}
                          className="text-[11px] font-semibold text-guindo-900 dark:text-dorado-300 hover:underline cursor-pointer"
                        >
                          Ver todas
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {categoriasCatalogo.map((cat) => {
                        const checked = selectedCategorias.includes(cat.id)
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            disabled={isPending}
                            onClick={() => toggleCategoriaPermitida(cat.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco border-guindo-900 dark:border-guindo-600'
                                : 'bg-blanco dark:bg-dark-surface text-gris-700 dark:text-dark-muted border-gris-300 dark:border-dark-border hover:border-dorado-500'
                            }`}
                          >
                            {cat.nombre}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label
                      htmlFor="analista-fecha-inicio"
                      className="flex items-center gap-1 text-[11px] font-semibold text-gris-800 dark:text-dark-text"
                    >
                      <Calendar className="h-3 w-3 text-dorado-700 dark:text-dorado-300" />
                      <span>Desde fecha (opcional)</span>
                    </label>
                    <input
                      id="analista-fecha-inicio"
                      type="date"
                      value={fechaInicioPermitida}
                      disabled={isPending}
                      onChange={(e) => setFechaInicioPermitida(e.target.value)}
                      className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-2.5 py-1.5 text-xs text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="analista-fecha-fin"
                      className="flex items-center gap-1 text-[11px] font-semibold text-gris-800 dark:text-dark-text"
                    >
                      <Calendar className="h-3 w-3 text-dorado-700 dark:text-dorado-300" />
                      <span>Hasta fecha (opcional)</span>
                    </label>
                    <input
                      id="analista-fecha-fin"
                      type="date"
                      value={fechaFinPermitida}
                      disabled={isPending}
                      onChange={(e) => setFechaFinPermitida(e.target.value)}
                      className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-2.5 py-1.5 text-xs text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 pb-safe sm:px-7 sm:py-4 border-t border-gris-200 dark:border-dark-border bg-gris-100/50 dark:bg-dark-elevated/40 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="w-full sm:w-auto rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-4 py-2.5 sm:py-2 text-xs font-semibold text-gris-700 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || (selectedRole === USER_ROLES.ANALISTA && !categoriasCatalogo.length && !selectedCategorias.length && !allowAll)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2.5 sm:py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{isEditMode ? 'Guardando...' : 'Creando cuenta...'}</span>
                </>
              ) : isEditMode ? (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>Guardar cambios</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Crear usuario</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
