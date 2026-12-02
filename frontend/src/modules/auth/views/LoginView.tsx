import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Sparkles,
  User,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import logoHorizontal from '../../../assets/logonld.png'
import logoVertical from '../../../assets/logonldvertical.png'
import { ThemeToggleButton } from '../../core/views/components/ThemeToggleButton'
import {
  DEMO_BRAND,
  DEMO_PERSONAS,
  useDemoMode,
} from '../../demo/demoMode'
import { DemoBrandMark } from '../../demo/views/DemoBrandMark'
import { useAuthController } from '../hooks/useAuthController'
import { useLoginController } from '../hooks/useLoginController'
import { USER_ROLES, type UserRole } from '../models/auth.model'

export function LoginView() {
  const {
    formState,
    formAction,
    isPending,
    showColdStartHint,
    sessionNotice,
    showPassword,
    togglePasswordVisibility,
    usernameInputRef,
    passwordInputRef,
  } = useLoginController()
  const { enterDemoMode } = useAuthController()
  const isDemoMode = useDemoMode()
  const navigate = useNavigate()

  const handleQuickDemoAccess = (role: UserRole) => {
    enterDemoMode(role)
    const targetPath =
      role === USER_ROLES.CAPTURADOR ? '/reportes' : '/estadisticas'
    navigate(targetPath, { replace: true })
  }

  return (
    <div className="min-h-dvh flex flex-col bg-blanco dark:bg-dark-canvas transition-colors duration-200">
      <div className="h-1.5 w-full bg-guindo-900 dark:bg-guindo-800" />
      <div className="h-0.5 w-full bg-dorado-500 dark:bg-dorado-500/60" />

      <div className="flex-1 flex flex-col lg:flex-row">
        <aside className="hidden lg:flex lg:w-[46%] bg-blanco dark:bg-dark-canvas flex-col justify-between px-14 py-12 transition-colors duration-200">
          <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-gris-500 dark:text-dorado-300">
            <span className="h-2 w-2 rotate-45 bg-dorado-500 dark:bg-dorado-400 inline-block" />
            <span>
              {isDemoMode
                ? DEMO_BRAND.subtitle
                : 'Secretaría de Servicios Públicos Primarios'}
            </span>
          </div>

          <div className="my-auto flex flex-col items-center text-center gap-7 max-w-md mx-auto">
            {isDemoMode ? (
              <DemoBrandMark variant="vertical" />
            ) : (
              <>
                <img
                  src={logoVertical}
                  alt="Gobierno de Nuevo Laredo 2024 - 2027"
                  className="block dark:hidden h-48 w-auto object-contain select-none"
                />
                <img
                  src={logoHorizontal}
                  alt="Gobierno de Nuevo Laredo 2024 - 2027"
                  className="hidden dark:block h-28 w-auto object-contain select-none brightness-0 invert opacity-95"
                />
              </>
            )}

            <div className="h-0.5 w-20 bg-dorado-500 dark:bg-dorado-400/70" />

            <div className="space-y-3">
              <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-guindo-900 dark:text-dark-text leading-tight">
                {isDemoMode
                  ? DEMO_BRAND.department
                  : 'Limpieza de Calles y Descacharrización'}
              </h1>
              <p className="text-sm xl:text-base text-gris-700 dark:text-dark-muted leading-relaxed">
                {isDemoMode
                  ? 'Explora la plataforma de gestión operativa, carga de reportes en Excel y analítica estadística con datos 100% ficticios.'
                  : 'Sistema de gestión operativa para el control de reportes mensuales de cuadrillas y consulta estadística.'}
              </p>
            </div>
          </div>

          <footer className="pt-6 border-t border-gris-200 dark:border-dark-border flex items-center justify-between text-xs text-gris-500 dark:text-dark-muted">
            <span>
              {isDemoMode
                ? DEMO_BRAND.municipality
                : 'Gobierno Municipal de Nuevo Laredo'}
            </span>
            <span className="font-semibold text-dorado-700 dark:text-dorado-300">
              {isDemoMode ? DEMO_BRAND.period : '2024 – 2027'}
            </span>
          </footer>
        </aside>

        <main className="relative flex-1 bg-gradient-to-br from-guindo-900 via-guindo-900 to-guindo-950 dark:from-[#5d1530] dark:via-[#450e23] dark:to-[#270713] lg:border-l-2 border-dorado-500 dark:border-dorado-400/40 flex flex-col items-center justify-center p-4 sm:p-10 lg:p-16 overflow-hidden transition-colors duration-200">
          <div className="hidden lg:block absolute top-5 right-5 z-20">
            <ThemeToggleButton variant="on-dark" />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full border border-dorado-400/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full border border-dorado-400/15"
          />

          <div className="relative z-10 w-full max-w-md space-y-4 sm:space-y-6">
            <div className="flex lg:hidden items-center justify-between gap-3 px-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-dorado-300 truncate">
                {isDemoMode
                  ? DEMO_BRAND.mobileTag
                  : 'Nuevo Laredo · 2024 – 2027'}
              </span>
              <ThemeToggleButton variant="on-dark" />
            </div>

            <section className="bg-blanco dark:bg-dark-surface/95 dark:backdrop-blur-sm rounded-2xl shadow-2xl border border-dorado-500/30 dark:border-dorado-400/25 overflow-hidden transition-colors duration-200">
              <div className="lg:hidden px-5 pt-5 pb-4 border-b border-gris-200 dark:border-dark-border flex flex-col items-center text-center gap-1.5">
                {isDemoMode ? (
                  <DemoBrandMark variant="horizontal" />
                ) : (
                  <>
                    <img
                      src={logoHorizontal}
                      alt="Gobierno de Nuevo Laredo 2024 - 2027"
                      className="h-10 sm:h-12 w-auto object-contain select-none dark:brightness-0 dark:invert dark:opacity-95"
                    />
                    <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-dorado-700 dark:text-dorado-300">
                      Secretaría de Servicios Públicos Primarios
                    </p>
                    <p className="text-xs font-semibold text-guindo-900 dark:text-dark-text">
                      Limpieza de Calles y Descacharrización
                    </p>
                  </>
                )}
              </div>

              <div className="p-5 sm:p-9 space-y-5 sm:space-y-6">
                <header className="space-y-1">
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                    {isDemoMode ? 'Entorno interactivo' : 'Portal de acceso'}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-gris-900 dark:text-dark-text tracking-tight">
                    {isDemoMode ? 'Acceso a la demostración' : 'Iniciar sesión'}
                  </h2>
                  <p className="text-xs sm:text-sm text-gris-500 dark:text-dark-muted">
                    {isDemoMode
                      ? 'Elige un rol para explorar al instante con datos ficticios o ingresa con cualquier usuario demo.'
                      : 'Ingresa tu nombre de usuario y contraseña.'}
                  </p>
                </header>

                {isDemoMode && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-guindo-900 dark:text-dorado-300">
                      <Sparkles className="h-3.5 w-3.5 text-dorado-600 dark:text-dorado-400" />
                      <span>Entrar en 1 clic por rol</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {DEMO_PERSONAS.map((persona) => (
                        <button
                          key={persona.role}
                          type="button"
                          onClick={() => handleQuickDemoAccess(persona.role)}
                          className="group w-full text-left rounded-xl border border-gris-200 dark:border-dark-border bg-gris-100/70 dark:bg-dark-canvas/60 hover:border-guindo-900 dark:hover:border-dorado-400 hover:bg-guindo-50/70 dark:hover:bg-guindo-950/40 px-3.5 py-2.5 transition-all cursor-pointer flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-gris-900 dark:text-dark-text">
                                {persona.shortLabel}
                              </span>
                              <span className="text-[10px] font-mono text-gris-500 dark:text-dark-muted">
                                {persona.usuario.username}
                              </span>
                            </div>
                            <p className="text-[11px] text-gris-600 dark:text-dark-muted line-clamp-1 mt-0.5">
                              {persona.description}
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-gris-400 group-hover:text-guindo-900 dark:group-hover:text-dorado-300 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      ))}
                    </div>

                    <div className="relative py-1 flex items-center">
                      <div className="flex-1 border-t border-gris-200 dark:border-dark-border" />
                      <span className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-gris-400 dark:text-dark-muted">
                        o prueba el formulario
                      </span>
                      <div className="flex-1 border-t border-gris-200 dark:border-dark-border" />
                    </div>
                  </div>
                )}

                {!formState.error && sessionNotice && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-lg border border-dorado-500/45 dark:border-dorado-400/40 bg-dorado-100 dark:bg-dorado-700/20 px-3.5 py-3 text-xs sm:text-sm text-gris-900 dark:text-dorado-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-dorado-700 dark:text-dorado-300" />
                    <span>{sessionNotice}</span>
                  </div>
                )}

                {formState.error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/70 px-3.5 py-3 text-xs sm:text-sm text-guindo-900 dark:text-guindo-100"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-guindo-900 dark:text-dorado-300" />
                    <span>{formState.error}</span>
                  </div>
                )}

                <form action={formAction} className="space-y-4 sm:space-y-5" noValidate>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="username"
                      className="block text-xs sm:text-sm font-medium text-gris-800 dark:text-dark-text/90"
                    >
                      Nombre de usuario
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gris-500 dark:text-dark-muted" />
                      <input
                        ref={usernameInputRef}
                        id="username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        defaultValue={formState.lastUsername}
                        disabled={isPending}
                        placeholder="Ingresa tu nombre de usuario"
                        aria-invalid={formState.fieldError === 'username'}
                        className={`w-full rounded-lg border bg-blanco dark:bg-dark-canvas pl-10 pr-3.5 py-3 sm:py-2.5 text-base sm:text-sm text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 dark:placeholder:text-dark-muted/60 transition-colors focus:outline-none focus:ring-2 focus:ring-dorado-500/40 focus:border-guindo-900 dark:focus:border-dorado-400 disabled:bg-gris-100 dark:disabled:bg-dark-elevated disabled:cursor-not-allowed ${
                          formState.fieldError === 'username'
                            ? 'border-guindo-800 dark:border-guindo-600'
                            : 'border-gris-300 dark:border-dark-border'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="password"
                      className="block text-xs sm:text-sm font-medium text-gris-800 dark:text-dark-text/90"
                    >
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gris-500 dark:text-dark-muted" />
                      <input
                        ref={passwordInputRef}
                        id="password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        disabled={isPending}
                        placeholder="Ingresa tu contraseña"
                        aria-invalid={formState.fieldError === 'password'}
                        className={`w-full rounded-lg border bg-blanco dark:bg-dark-canvas pl-10 pr-12 py-3 sm:py-2.5 text-base sm:text-sm text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 dark:placeholder:text-dark-muted/60 transition-colors focus:outline-none focus:ring-2 focus:ring-dorado-500/40 focus:border-guindo-900 dark:focus:border-dorado-400 disabled:bg-gris-100 dark:disabled:bg-dark-elevated disabled:cursor-not-allowed ${
                          formState.fieldError === 'password'
                            ? 'border-guindo-800 dark:border-guindo-600'
                            : 'border-gris-300 dark:border-dark-border'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={togglePasswordVisibility}
                        disabled={isPending}
                        aria-label={
                          showPassword
                            ? 'Ocultar contraseña'
                            : 'Mostrar contraseña'
                        }
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-md text-gris-500 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text hover:bg-gris-100 dark:hover:bg-dark-elevated transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 active:bg-guindo-950 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco font-semibold text-sm py-3 sm:py-2.5 px-4 shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-dark-surface focus:ring-dorado-500 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verificando acceso...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="h-4 w-4" />
                        <span>Entrar al sistema</span>
                      </>
                    )}
                  </button>

                  {showColdStartHint && (
                    <p
                      role="status"
                      className="text-xs text-center text-gris-500 dark:text-dark-muted leading-relaxed"
                    >
                      El servidor puede estar iniciando tras un periodo de
                      inactividad (hasta 60 s). Por favor espera...
                    </p>
                  )}
                </form>
              </div>
            </section>

            <p className="text-center text-xs text-blanco/80 pb-2">
              {isDemoMode
                ? 'Entorno de demostración · Ningún dato mostrado es real.'
                : 'Acceso exclusivo para personal autorizado.'}
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}
