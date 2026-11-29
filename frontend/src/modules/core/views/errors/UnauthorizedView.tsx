import { ArrowLeft, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuthController } from '../../../auth/hooks/useAuthController'

export function UnauthorizedView() {
  const { state, defaultRoute } = useAuthController()

  return (
    <section className="max-w-lg mx-auto bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
      <div className="h-1.5 bg-guindo-900 dark:bg-guindo-700" />
      <div className="p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 flex items-center justify-center border border-guindo-900/15 dark:border-guindo-700/60">
          <ShieldAlert className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <h1 className="text-lg sm:text-xl font-bold text-gris-900 dark:text-dark-text">
            Acceso restringido
          </h1>
          <p className="text-xs sm:text-sm text-gris-500 dark:text-dark-muted leading-relaxed">
            Tu perfil actual (
            <strong className="text-gris-800 dark:text-dorado-300">
              {state.usuario?.rol ?? 'Sin rol'}
            </strong>
            ) no cuenta con permisos para visualizar este módulo.
          </p>
        </div>

        <Link
          to={defaultRoute}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco text-sm font-semibold px-4 py-2.5 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a mi panel</span>
        </Link>
      </div>
    </section>
  )
}
