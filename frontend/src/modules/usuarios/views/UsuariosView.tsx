import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { USER_ROLES, type UserRole } from '../../auth/models/auth.model'
import { useUsuariosController } from '../hooks/useUsuariosController'
import type {
  RoleFilter,
  StatusFilter,
  Usuario,
} from '../models/usuario.model'
import { UserFormModal } from './UserFormModal'

const ROLE_FILTER_OPTIONS: readonly { value: RoleFilter; label: string }[] = [
  { value: 'ALL', label: 'Todos los roles' },
  { value: USER_ROLES.DESARROLLADOR, label: 'Desarrollador' },
  { value: USER_ROLES.JEFATURA, label: 'Jefatura' },
  { value: USER_ROLES.COORDINADOR, label: 'Coordinador' },
  { value: USER_ROLES.ANALISTA, label: 'Analista' },
  { value: USER_ROLES.CAPTURADOR, label: 'Capturador' },
]

function getInitials(nombreCompleto: string): string {
  const parts = nombreCompleto.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function getRoleBadgeClass(rol: UserRole): string {
  switch (rol) {
    case USER_ROLES.DESARROLLADOR:
      return 'bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-guindo-100 border-guindo-700/25 dark:border-guindo-600/50'
    case USER_ROLES.JEFATURA:
    case USER_ROLES.COORDINADOR:
      return 'bg-dorado-100/80 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border-dorado-500/40'
    case USER_ROLES.ANALISTA:
      return 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-200 border-cyan-600/25 dark:border-cyan-500/35'
    case USER_ROLES.CAPTURADOR:
      return 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border-gris-300/80 dark:border-dark-border'
  }
}

function getRoleAccessSummary(usuario: Usuario): string {
  switch (usuario.rol) {
    case USER_ROLES.DESARROLLADOR:
      return 'Reportes · Cargas Mensuales · Estadísticas · Usuarios'
    case USER_ROLES.JEFATURA:
    case USER_ROLES.COORDINADOR:
      return 'Estadísticas completas'
    case USER_ROLES.ANALISTA: {
      const parts: string[] = []
      if (
        usuario.categoriasPermitidasIds &&
        usuario.categoriasPermitidasIds.length > 0
      ) {
        parts.push(`${usuario.categoriasPermitidasIds.length} cat.`)
      }
      if (usuario.fechaInicioPermitida && usuario.fechaFinPermitida) {
        parts.push(
          `${usuario.fechaInicioPermitida} a ${usuario.fechaFinPermitida}`,
        )
      } else if (usuario.fechaInicioPermitida) {
        parts.push(`Desde ${usuario.fechaInicioPermitida}`)
      } else if (usuario.fechaFinPermitida) {
        parts.push(`Hasta ${usuario.fechaFinPermitida}`)
      }
      return parts.length > 0
        ? `Estadísticas (${parts.join(' · ')})`
        : 'Estadísticas (sin restricciones)'
    }
    case USER_ROLES.CAPTURADOR:
      return 'Capturar Reportes · Mis Cargas Recientes'
  }
}

export function UsuariosView() {
  const {
    state,
    currentUserId,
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
  } = useUsuariosController()

  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>(
    'closed',
  )
  const [editingUser, setEditingUser] = useState<Usuario | null>(null)

  const openCreateModal = () => {
    setEditingUser(null)
    setModalMode('create')
  }

  const openEditModal = (usuario: Usuario) => {
    if (usuario.id === currentUserId) return
    setEditingUser(usuario)
    setModalMode('edit')
  }

  const closeModal = () => {
    setModalMode('closed')
    setEditingUser(null)
  }

  const handleSavedUser = (usuario: Usuario, isEdit: boolean) => {
    if (isEdit) {
      handleUserUpdated(usuario)
    } else {
      handleUserCreated(usuario)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
            <div className="flex items-start gap-3 sm:gap-3.5">
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
                <Users className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                  Control de acceso por roles
                </span>
                <h1 className="text-lg sm:text-2xl font-bold text-gris-900 dark:text-dark-text leading-tight">
                  Gestión de Usuarios
                </h1>
                <p className="hidden sm:block text-xs sm:text-sm text-gris-500 dark:text-dark-muted mt-0.5">
                  Administra las cuentas autorizadas, edita permisos y controla
                  el estado de acceso al sistema.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2.5 text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              <span>Nuevo usuario</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                  Total de cuentas
                </span>
                <span className="text-lg sm:text-xl font-bold tabular-nums text-gris-900 dark:text-dark-text">
                  {summary.total}
                </span>
              </div>
              <Users className="h-5 w-5 text-gris-500 dark:text-dark-muted/60 shrink-0" />
            </div>

            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                  Activas
                </span>
                <span className="text-lg sm:text-xl font-bold tabular-nums text-gris-900 dark:text-dark-text">
                  {summary.activos}
                </span>
              </div>
              <UserCheck className="h-5 w-5 text-dorado-700 dark:text-dorado-300 shrink-0" />
            </div>

            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                  Inactivas
                </span>
                <span className="text-lg sm:text-xl font-bold tabular-nums text-gris-900 dark:text-dark-text">
                  {summary.inactivos}
                </span>
              </div>
              <UserX className="h-5 w-5 text-guindo-900 dark:text-guindo-100/70 shrink-0" />
            </div>

            <div className="rounded-xl bg-guindo-50 dark:bg-guindo-900/35 border border-guindo-900/15 dark:border-guindo-700/60 px-3.5 sm:px-4 py-3">
              <span className="block text-[10px] sm:text-[11px] font-medium text-guindo-900 dark:text-dorado-300 truncate">
                Distribución por rol
              </span>
              <p className="text-[11px] sm:text-xs font-semibold text-gris-900 dark:text-dark-text mt-1 tabular-nums">
                {summary.desarrolladores} Dev · {summary.coordinadores} Coord ·{' '}
                {summary.capturadores} Cap
              </p>
            </div>
          </div>
        </div>
      </section>

      {(state.feedback || state.error) && (
        <div
          role={state.error ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
            state.error
              ? 'border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 text-guindo-900 dark:text-guindo-100'
              : 'border-dorado-500/45 bg-dorado-100/60 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {state.error ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{state.error ?? state.feedback}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {state.error && (
              <button
                type="button"
                onClick={() => {
                  clearFeedback()
                  reloadUsuarios()
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-guindo-700/35 dark:border-guindo-500/60 bg-blanco dark:bg-dark-surface px-2.5 py-1 text-[11px] font-semibold text-guindo-900 dark:text-guindo-100 hover:bg-guindo-100 dark:hover:bg-guindo-900/50 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Reintentar</span>
              </button>
            )}
            <button
              type="button"
              onClick={clearFeedback}
              aria-label="Cerrar aviso"
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-gris-200 dark:border-dark-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {ROLE_FILTER_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRoleFilter(option.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  state.roleFilter === option.value
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                    : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative w-full sm:min-w-[230px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gris-500 dark:text-dark-muted" />
              <input
                type="text"
                value={state.searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nombre o usuario..."
                className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas pl-8 pr-3 py-2 sm:py-1.5 text-base sm:text-xs text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
              />
            </div>

            <select
              aria-label="Filtrar por estado"
              value={state.statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2 sm:py-1.5 text-base sm:text-xs font-medium text-gris-800 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
            >
              <option value="ALL">Todos los estados</option>
              <option value="ACTIVE">Solo activos</option>
              <option value="INACTIVE">Solo inactivos</option>
            </select>
          </div>
        </div>

        {/* Vista móvil en tarjetas */}
        <div className="md:hidden divide-y divide-gris-200/80 dark:divide-dark-border/70">
          {state.isLoading ? (
            <div className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
                <span>Cargando usuarios...</span>
              </span>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 px-4 text-center text-sm text-gris-500 dark:text-dark-muted">
              No se encontraron usuarios con los filtros aplicados.
            </div>
          ) : (
            filteredUsers.map((usuario) => {
              const isCurrentUser = usuario.id === currentUserId
              const isToggling = state.togglingUserId === usuario.id

              return (
                <article
                  key={usuario.id}
                  className={`p-4 space-y-3 text-xs ${
                    !usuario.activo ? 'opacity-75' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center text-xs font-bold shrink-0">
                        {getInitials(usuario.nombreCompleto)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-gris-900 dark:text-dark-text truncate">
                            {usuario.nombreCompleto}
                          </span>
                          {isCurrentUser && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-dorado-100 dark:bg-dorado-500/20 text-dorado-700 dark:text-dorado-300">
                              Tú
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-gris-500 dark:text-dark-muted font-mono">
                          @{usuario.username}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                        usuario.activo
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                          : 'bg-gris-200/80 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          usuario.activo
                            ? 'bg-emerald-500'
                            : 'bg-gris-500 dark:bg-dark-muted'
                        }`}
                      />
                      <span>{usuario.activo ? 'Activo' : 'Inactivo'}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl bg-gris-100/70 dark:bg-dark-canvas/50 border border-gris-200 dark:border-dark-border px-3 py-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getRoleBadgeClass(
                        usuario.rol,
                      )}`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      <span>{usuario.rol}</span>
                    </span>
                    <span className="text-[11px] text-gris-700 dark:text-dark-muted">
                      {getRoleAccessSummary(usuario)}
                    </span>
                  </div>

                  {isCurrentUser ? (
                    <p className="text-[11px] font-medium text-gris-500 dark:text-dark-muted text-right">
                      Sesión actual
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => openEditModal(usuario)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 py-2.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => void toggleUserStatus(usuario)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${
                          usuario.activo
                            ? 'border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:border-guindo-800 hover:text-guindo-900 dark:hover:text-guindo-100'
                            : 'border-dorado-500/50 bg-dorado-100/50 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 hover:bg-dorado-100 dark:hover:bg-dorado-500/25'
                        }`}
                      >
                        {isToggling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Power className="h-3.5 w-3.5" />
                        )}
                        <span>{usuario.activo ? 'Desactivar' : 'Activar'}</span>
                      </button>
                    </div>
                  )}
                </article>
              )
            })
          )}
        </div>

        {/* Vista escritorio en tabla */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-gris-100/90 dark:bg-dark-elevated/90 text-[10px] font-bold uppercase tracking-wider text-gris-700 dark:text-dorado-300/90 border-b border-gris-200 dark:border-dark-border">
                <th className="py-3 px-5">Usuario</th>
                <th className="py-3 px-4">Rol</th>
                <th className="py-3 px-4">Módulos autorizados</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gris-200/80 dark:divide-dark-border/70 text-xs">
              {state.isLoading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
                      <span>Cargando usuarios...</span>
                    </span>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                  >
                    No se encontraron usuarios con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((usuario) => {
                  const isCurrentUser = usuario.id === currentUserId
                  const isToggling = state.togglingUserId === usuario.id

                  return (
                    <tr
                      key={usuario.id}
                      className={`transition-colors hover:bg-guindo-50/40 dark:hover:bg-dark-elevated/50 ${
                        !usuario.activo ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(usuario.nombreCompleto)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-gris-900 dark:text-dark-text truncate">
                                {usuario.nombreCompleto}
                              </span>
                              {isCurrentUser && (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-dorado-100 dark:bg-dorado-500/20 text-dorado-700 dark:text-dorado-300">
                                  Tú
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-gris-500 dark:text-dark-muted font-mono">
                              @{usuario.username}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getRoleBadgeClass(
                            usuario.rol,
                          )}`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          <span>{usuario.rol}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-gris-700 dark:text-dark-muted">
                        {getRoleAccessSummary(usuario)}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            usuario.activo
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                              : 'bg-gris-200/80 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              usuario.activo
                                ? 'bg-emerald-500'
                                : 'bg-gris-500 dark:bg-dark-muted'
                            }`}
                          />
                          <span>{usuario.activo ? 'Activo' : 'Inactivo'}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        {isCurrentUser ? (
                          <span className="text-[11px] font-medium text-gris-500 dark:text-dark-muted">
                            Sesión actual
                          </span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => openEditModal(usuario)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors disabled:opacity-60 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() => void toggleUserStatus(usuario)}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${
                                usuario.activo
                                  ? 'border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:border-guindo-800 hover:text-guindo-900 dark:hover:text-guindo-100'
                                  : 'border-dorado-500/50 bg-dorado-100/50 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 hover:bg-dorado-100 dark:hover:bg-dorado-500/25'
                              }`}
                            >
                              {isToggling ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Power className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {usuario.activo ? 'Desactivar' : 'Activar'}
                              </span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalMode !== 'closed' && (
        <UserFormModal
          key={editingUser ? `edit-${editingUser.id}` : 'create-user'}
          editingUser={editingUser}
          onClose={closeModal}
          onSaved={handleSavedUser}
        />
      )}
    </div>
  )
}
