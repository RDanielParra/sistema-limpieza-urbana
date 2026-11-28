import {
  BarChart3,
  FileSpreadsheet,
  LogOut,
  Users,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import logoHorizontal from '../../assets/logonld.png'
import { useAuthController } from '../../controllers/useAuthController'
import { MODULE_KEYS, type ModuleKey } from '../../models/auth.model'
import { ThemeToggleButton } from '../components/ThemeToggleButton'

function renderModuleIcon(moduleKey: ModuleKey) {
  switch (moduleKey) {
    case MODULE_KEYS.REPORTES:
      return <FileSpreadsheet className="h-4 w-4" />
    case MODULE_KEYS.ESTADISTICAS:
      return <BarChart3 className="h-4 w-4" />
    case MODULE_KEYS.USUARIOS:
      return <Users className="h-4 w-4" />
  }
}

export function AppLayout() {
  const { state, allowedModules, logout } = useAuthController()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-gris-100 dark:bg-dark-canvas flex flex-col transition-colors duration-200">
      <header className="bg-blanco dark:bg-dark-surface border-b-2 border-dorado-500 dark:border-dorado-400/35 shadow-xs transition-colors duration-200">
        {/* Franja superior institucional guindo */}
        <div className="h-1.5 w-full bg-guindo-900 dark:bg-guindo-700" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="min-h-18 py-2.5 flex items-center justify-between gap-6">
            {/* Identidad con logo transparente (blanco institucional en modo oscuro) */}
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={logoHorizontal}
                alt="Gobierno de Nuevo Laredo 2024 - 2027"
                className="h-10 sm:h-11 w-auto object-contain shrink-0 select-none dark:brightness-0 dark:invert dark:opacity-95"
              />
              <div className="hidden md:block leading-tight truncate border-l-2 border-dorado-500/60 dark:border-dorado-400/40 pl-4">
                <span className="block text-sm font-bold text-gris-900 dark:text-dark-text truncate">
                  Limpieza de Calles y Descacharrización
                </span>
                <span className="block text-[11px] font-medium text-dorado-700 dark:text-dorado-300">
                  Secretaría de Servicios Públicos Primarios
                </span>
              </div>
            </div>

            {/* Navegación principal integrada en una sola fila (escritorio) */}
            <nav
              aria-label="Navegación principal"
              className="hidden lg:flex items-center gap-1.5"
            >
              {allowedModules.map((moduleItem) => (
                <NavLink
                  key={moduleItem.key}
                  to={moduleItem.path}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                        : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text hover:bg-guindo-50 dark:hover:bg-dark-elevated'
                    }`
                  }
                >
                  {renderModuleIcon(moduleItem.key)}
                  <span>{moduleItem.label}</span>
                </NavLink>
              ))}
            </nav>

            {/* Perfil, modo oscuro y cierre de sesión */}
            <div className="flex items-center gap-2.5 shrink-0">
              {state.usuario && (
                <div className="hidden sm:flex flex-col items-end leading-tight mr-1">
                  <span className="text-xs font-semibold text-gris-900 dark:text-dark-text">
                    {state.usuario.nombreCompleto}
                  </span>
                  <span className="text-[11px] font-semibold text-guindo-900 dark:text-dorado-300">
                    {state.usuario.rol}
                  </span>
                </div>
              )}

              <ThemeToggleButton />

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:bg-guindo-900 dark:hover:bg-guindo-700 hover:text-blanco hover:border-guindo-900 dark:hover:border-guindo-600 px-3 text-xs font-semibold text-gris-800 dark:text-dark-text transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            </div>
          </div>

          {/* Navegación móvil/tablet */}
          <nav
            aria-label="Navegación móvil"
            className="lg:hidden flex items-center gap-1.5 pb-2.5 pt-1 border-t border-gris-200 dark:border-dark-border overflow-x-auto"
          >
            {allowedModules.map((moduleItem) => (
              <NavLink
                key={moduleItem.key}
                to={moduleItem.path}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco'
                      : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text hover:bg-guindo-50 dark:hover:bg-dark-elevated'
                  }`
                }
              >
                {renderModuleIcon(moduleItem.key)}
                <span>{moduleItem.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  )
}
