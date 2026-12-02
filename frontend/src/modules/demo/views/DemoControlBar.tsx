import { Check, LogOut, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthController } from '../../auth/hooks/useAuthController'
import {
  DEFAULT_ROUTE_BY_ROLE,
  MODULE_ROUTES,
  type UserRole,
} from '../../auth/models/auth.model'
import { useReportesController } from '../../reportes/hooks/useReportesController'
import {
  DEMO_PERSONAS,
  IS_FORCED_DEMO_BUILD,
  useDemoMode,
} from '../demoMode'
import { resetDemoStore } from '../demoStore'

export function DemoControlBar() {
  const isDemoMode = useDemoMode()
  const { state, switchDemoRole, exitDemoMode } = useAuthController()
  const { resetCapture } = useReportesController()
  const location = useLocation()
  const navigate = useNavigate()
  const [justReset, setJustReset] = useState(false)

  useEffect(() => {
    if (!justReset) return
    const timer = window.setTimeout(() => setJustReset(false), 2200)
    return () => window.clearTimeout(timer)
  }, [justReset])

  if (!isDemoMode || !state.usuario) return null

  const activeRole = state.usuario.rol

  const handleSelectRole = (nextRole: UserRole) => {
    if (nextRole === activeRole) return
    switchDemoRole(nextRole)

    const currentRouteConfig = MODULE_ROUTES.find(
      (route) =>
        location.pathname === route.path ||
        location.pathname.startsWith(`${route.path}/`),
    )
    if (
      !currentRouteConfig ||
      !currentRouteConfig.allowedRoles.includes(nextRole)
    ) {
      navigate(DEFAULT_ROUTE_BY_ROLE[nextRole], { replace: true })
    }
  }

  const handleMobileRoleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    handleSelectRole(event.target.value as UserRole)
  }

  const handleResetDemo = () => {
    resetCapture()
    resetDemoStore()
    setJustReset(true)
  }

  const handleExitDemo = () => {
    resetCapture()
    exitDemoMode()
    navigate('/login', { replace: true })
  }

  return (
    <div
      role="region"
      aria-label="Controles del modo demostración"
      className="no-print bg-dorado-100/85 dark:bg-dark-elevated/95 border-b border-dorado-500/40 dark:border-dorado-400/25 transition-colors duration-200"
    >
      <div className="max-w-[1520px] mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-guindo-900 dark:bg-guindo-700 text-blanco text-[10px] font-bold uppercase tracking-wider shrink-0">
            <Sparkles className="h-3 w-3 text-dorado-300" />
            Modo Demo
          </span>
          <span className="hidden md:inline text-[11px] font-medium text-gris-800 dark:text-dark-muted truncate">
            Datos ficticios en memoria · sin conexión a datos reales
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {/* Selector compacto de rol en móvil */}
          <label className="sm:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-gris-800 dark:text-dark-text">
            <span className="sr-only">Cambiar rol demo</span>
            <select
              value={activeRole}
              onChange={handleMobileRoleChange}
              aria-label="Cambiar rol de demostración"
              className="h-7 rounded-md border border-dorado-500/50 dark:border-dark-border bg-blanco dark:bg-dark-surface px-2 text-[11px] font-semibold text-gris-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-dorado-500/40"
            >
              {DEMO_PERSONAS.map((persona) => (
                <option key={persona.role} value={persona.role}>
                  Rol: {persona.shortLabel}
                </option>
              ))}
            </select>
          </label>

          {/* Pills rápidas de rol en tablet/escritorio */}
          <div className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-blanco/80 dark:bg-dark-surface/80 border border-dorado-500/35 dark:border-dark-border p-0.5">
            <span className="px-2 text-[10px] font-semibold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
              Ver como:
            </span>
            {DEMO_PERSONAS.map((persona) => {
              const isActive = persona.role === activeRole
              return (
                <button
                  key={persona.role}
                  type="button"
                  onClick={() => handleSelectRole(persona.role)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-2xs'
                      : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                  }`}
                >
                  {persona.shortLabel}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            title="Restaurar los datos ficticios iniciales"
            className="inline-flex items-center gap-1 h-7 rounded-md border border-dorado-500/45 dark:border-dark-border bg-blanco/90 dark:bg-dark-surface hover:border-guindo-900 dark:hover:border-dorado-400 px-2 sm:px-2.5 text-[11px] font-semibold text-gris-800 dark:text-dark-text transition-colors cursor-pointer"
          >
            {justReset ? (
              <>
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Reiniciado</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-3 w-3" />
                <span className="hidden sm:inline">Reiniciar</span>
              </>
            )}
          </button>

          {!IS_FORCED_DEMO_BUILD && (
            <button
              type="button"
              onClick={handleExitDemo}
              title="Salir del modo demostración y volver al acceso real"
              className="inline-flex items-center gap-1 h-7 rounded-md bg-guindo-900/10 hover:bg-guindo-900 text-guindo-900 hover:text-blanco dark:bg-guindo-700/25 dark:text-dorado-300 dark:hover:bg-guindo-700 dark:hover:text-blanco px-2 sm:px-2.5 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              <span className="hidden sm:inline">Salir demo</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
