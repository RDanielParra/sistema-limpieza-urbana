import {
  BarChart3,
  Database,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  Users,
} from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthController } from '../../../auth/hooks/useAuthController'
import { MODULE_KEYS, type ModuleKey } from '../../../auth/models/auth.model'
import { ChangePasswordModal } from '../../../auth/views/ChangePasswordModal'
import { DEMO_BRAND, useDemoMode } from '../../../demo/demoMode'
import {
  getDemoStoreVersion,
  subscribeDemoStoreVersion,
} from '../../../demo/demoStore'
import { DemoBrandMark } from '../../../demo/views/DemoBrandMark'
import { DemoControlBar } from '../../../demo/views/DemoControlBar'
import { useReportesController } from '../../../reportes/hooks/useReportesController'
import { BRAND_CONFIG } from '../../config/brand.config'
import { useSlidingIndicator } from '../../hooks/useSlidingIndicator'
import { BackgroundUploadBanner } from '../components/BackgroundUploadBanner'
import { ThemeToggleButton } from '../components/ThemeToggleButton'

function renderModuleIcon(moduleKey: ModuleKey) {
  switch (moduleKey) {
    case MODULE_KEYS.REPORTES:
      return <FileSpreadsheet className="h-4 w-4" />
    case MODULE_KEYS.CARGAS:
      return <Database className="h-4 w-4" />
    case MODULE_KEYS.ESTADISTICAS:
      return <BarChart3 className="h-4 w-4" />
    case MODULE_KEYS.USUARIOS:
      return <Users className="h-4 w-4" />
  }
}

function getMobileModuleLabel(moduleKey: ModuleKey, fallback: string): string {
  switch (moduleKey) {
    case MODULE_KEYS.REPORTES:
      return 'Reportes'
    case MODULE_KEYS.CARGAS:
      return 'Cargas'
    case MODULE_KEYS.ESTADISTICAS:
      return 'Estadísticas'
    case MODULE_KEYS.USUARIOS:
      return 'Usuarios'
    default:
      return fallback
  }
}

export function AppLayout() {
  const { state, allowedModules, logout } = useAuthController()
  const { resetCapture } = useReportesController()
  const isDemoMode = useDemoMode()
  const demoVersion = useSyncExternalStore(
    subscribeDemoStoreVersion,
    getDemoStoreVersion,
    () => 0,
  )
  const navigate = useNavigate()
  const location = useLocation()
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false)

  const activeModuleKey =
    allowedModules.find(
      (item) =>
        location.pathname === item.path ||
        location.pathname.startsWith(`${item.path}/`),
    )?.key ?? null

  const modulesDepsKey = allowedModules.map((m) => m.key).join('|')

  const {
    containerRef: desktopNavRef,
    registerItem: registerDesktopItem,
    metrics: desktopIndicator,
  } = useSlidingIndicator<ModuleKey>(activeModuleKey, modulesDepsKey)

  const {
    containerRef: mobileNavRef,
    registerItem: registerMobileItem,
    metrics: mobileIndicator,
  } = useSlidingIndicator<ModuleKey>(activeModuleKey, modulesDepsKey)

  const hasMobileBottomNav = allowedModules.length > 1

  const handleLogout = () => {
    resetCapture()
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh bg-gris-100 dark:bg-dark-canvas flex flex-col transition-colors duration-200">
      <header className="sticky top-0 z-30 bg-blanco/95 dark:bg-dark-surface/95 backdrop-blur-md border-b-2 border-dorado-500 dark:border-dorado-400/35 shadow-xs transition-colors duration-200">
        <div className="h-1 sm:h-1.5 w-full bg-guindo-900 dark:bg-guindo-700" />

        <div className="max-w-[1520px] mx-auto px-3 sm:px-6">
          <div className="min-h-13 sm:min-h-18 py-1.5 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-6">
            <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
              {isDemoMode ? (
                <DemoBrandMark variant="horizontal" compact />
              ) : (
                <img
                  src={BRAND_CONFIG.logoHorizontal}
                  alt={BRAND_CONFIG.logoAlt}
                  className="h-7.5 sm:h-11 w-auto object-contain shrink-0 select-none dark:brightness-0 dark:invert dark:opacity-95"
                />
              )}
              {state.usuario && (
                <span className="sm:hidden truncate px-2 py-0.5 rounded-full text-[10px] font-semibold bg-guindo-100/90 dark:bg-guindo-900/45 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/50">
                  {state.usuario.rol}
                </span>
              )}
              <div className="hidden md:block leading-tight truncate border-l-2 border-dorado-500/60 dark:border-dorado-400/40 pl-4">
                <span className="block text-sm font-bold text-gris-900 dark:text-dark-text truncate">
                  {isDemoMode
                    ? DEMO_BRAND.department
                    : BRAND_CONFIG.department}
                </span>
                <span className="block text-[11px] font-medium text-dorado-700 dark:text-dorado-300">
                  {isDemoMode
                    ? DEMO_BRAND.subtitle
                    : BRAND_CONFIG.secretariat}
                </span>
              </div>
            </div>

            <nav aria-label="Navegación principal" className="hidden lg:flex">
              <div
                ref={desktopNavRef}
                className="relative inline-flex items-center gap-1 rounded-xl bg-gris-100/90 dark:bg-dark-canvas/65 border border-gris-300/80 dark:border-dark-border p-1 shadow-2xs"
              >
                {desktopIndicator.visible && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-0 rounded-lg bg-guindo-900 dark:bg-guindo-700 shadow-xs ${
                      desktopIndicator.animated
                        ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                        : ''
                    }`}
                    style={{
                      width: `${desktopIndicator.width}px`,
                      height: `${desktopIndicator.height}px`,
                      transform: `translate3d(${desktopIndicator.left}px, ${desktopIndicator.top}px, 0)`,
                    }}
                  />
                )}

                {allowedModules.map((moduleItem) => {
                  const isActive = activeModuleKey === moduleItem.key
                  return (
                    <NavLink
                      key={moduleItem.key}
                      ref={registerDesktopItem(moduleItem.key)}
                      to={moduleItem.path}
                      className={`relative z-10 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors duration-200 whitespace-nowrap ${
                        isActive
                          ? 'text-blanco'
                          : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                      }`}
                    >
                      {renderModuleIcon(moduleItem.key)}
                      <span>{moduleItem.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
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
                onClick={() => setIsPasswordModalOpen(true)}
                title="Cambiar mi contraseña"
                aria-label="Cambiar mi contraseña"
                className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-dorado-500 text-gris-700 dark:text-dark-text hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Cerrar sesión"
                className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:bg-guindo-900 dark:hover:bg-guindo-700 hover:text-blanco hover:border-guindo-900 dark:hover:border-guindo-600 px-2.5 sm:px-3 text-xs font-semibold text-gris-800 dark:text-dark-text transition-all duration-150 active:scale-[0.98] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          </div>

          {/* Navegación tablet (sm a lg): barra compacta debajo del logo */}
          <nav
            aria-label="Navegación tablet"
            className="hidden sm:block lg:hidden pb-2.5 pt-1.5 border-t border-gris-200 dark:border-dark-border"
          >
            <div
              ref={mobileNavRef}
              className="relative inline-flex items-center gap-1 rounded-xl bg-gris-100/90 dark:bg-dark-canvas/65 border border-gris-300/80 dark:border-dark-border p-1"
            >
              {mobileIndicator.visible && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 rounded-lg bg-guindo-900 dark:bg-guindo-700 shadow-xs ${
                    mobileIndicator.animated
                      ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                      : ''
                  }`}
                  style={{
                    width: `${mobileIndicator.width}px`,
                    height: `${mobileIndicator.height}px`,
                    transform: `translate3d(${mobileIndicator.left}px, ${mobileIndicator.top}px, 0)`,
                  }}
                />
              )}

              {allowedModules.map((moduleItem) => {
                const isActive = activeModuleKey === moduleItem.key
                return (
                  <NavLink
                    key={moduleItem.key}
                    ref={registerMobileItem(moduleItem.key)}
                    to={moduleItem.path}
                    className={`relative z-10 inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 whitespace-nowrap ${
                      isActive
                        ? 'text-blanco'
                        : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                    }`}
                  >
                    {renderModuleIcon(moduleItem.key)}
                    <span>{moduleItem.label}</span>
                  </NavLink>
                )
              })}
            </div>
          </nav>
        </div>
      </header>

      <DemoControlBar />
      <BackgroundUploadBanner />

      <main
        className={`flex-1 max-w-[1520px] w-full mx-auto px-3 sm:px-6 py-3.5 sm:py-6 ${
          hasMobileBottomNav ? 'pb-24 sm:pb-8' : 'pb-8'
        }`}
      >
        <div
          key={`${location.pathname}-${demoVersion}`}
          className="animate-slu-panel-in"
        >
          <Outlet />
        </div>
      </main>

      {/* Barra de navegación inferior fija en celulares (estilo app nativa) */}
      {hasMobileBottomNav && (
        <nav
          aria-label="Navegación móvil"
          className="no-print sm:hidden fixed bottom-0 inset-x-0 z-30 bg-blanco/95 dark:bg-dark-surface/95 backdrop-blur-md border-t border-gris-300 dark:border-dark-border shadow-[0_-4px_18px_rgba(0,0,0,0.08)] pb-safe transition-colors duration-200"
        >
          <div className="grid grid-flow-col auto-cols-fr px-1.5 pt-1.5">
            {allowedModules.map((moduleItem) => {
              const isActive = activeModuleKey === moduleItem.key
              return (
                <NavLink
                  key={`bottom-${moduleItem.key}`}
                  to={moduleItem.path}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl text-[10px] font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'text-guindo-900 dark:text-dorado-300'
                      : 'text-gris-500 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center h-7 w-11 rounded-full transition-all duration-200 ${
                      isActive
                        ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                        : 'bg-transparent'
                    }`}
                  >
                    {renderModuleIcon(moduleItem.key)}
                  </span>
                  <span className="truncate max-w-full leading-tight">
                    {getMobileModuleLabel(moduleItem.key, moduleItem.label)}
                  </span>
                </NavLink>
              )
            })}
          </div>
        </nav>
      )}

      {isPasswordModalOpen && (
        <ChangePasswordModal onClose={() => setIsPasswordModalOpen(false)} />
      )}
    </div>
  )
}
