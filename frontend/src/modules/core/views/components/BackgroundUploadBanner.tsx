import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuthController } from '../../../auth/hooks/useAuthController'
import { MODULE_KEYS } from '../../../auth/models/auth.model'
import { useReportesController } from '../../../reportes/hooks/useReportesController'

export function BackgroundUploadBanner() {
  const { canAccess } = useAuthController()
  const { state } = useReportesController()
  const location = useLocation()

  if (!canAccess(MODULE_KEYS.REPORTES) || location.pathname === '/reportes') {
    return null
  }

  if (
    state.phase !== 'processing' &&
    state.phase !== 'review' &&
    state.phase !== 'error'
  ) {
    return null
  }

  return (
    <div className="bg-blanco dark:bg-dark-surface border-b border-gris-200 dark:border-dark-border transition-colors duration-200">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
        {state.phase === 'processing' && (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300 shrink-0" />
              <span className="font-semibold text-gris-900 dark:text-dark-text truncate">
                Procesando {state.fileName}
              </span>
              <span className="hidden md:inline text-gris-500 dark:text-dark-muted truncate">
                · {state.stageLabel || 'Analizando en el servidor'}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div
                role="progressbar"
                aria-label="Procesando archivo de Excel"
                aria-busy="true"
                className="w-24 h-1.5 rounded-full bg-gris-200 dark:bg-dark-elevated overflow-hidden"
              >
                <div className="h-full rounded-full bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-800 dark:from-guindo-700 dark:via-dorado-400 dark:to-guindo-600 animate-slu-indeterminate" />
              </div>
              <Link
                to="/reportes"
                className="inline-flex items-center gap-1 font-semibold text-guindo-900 dark:text-dorado-300 hover:underline"
              >
                <span>Ver estado</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </>
        )}

        {state.phase === 'review' && state.preview && (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="h-4 w-4 text-dorado-700 dark:text-dorado-300 shrink-0" />
              <span className="font-semibold text-gris-900 dark:text-dark-text truncate">
                Tabla lista para revisar: {state.preview.nombreArchivo} (
                {state.preview.registros.length} registros)
              </span>
            </div>
            <Link
              to="/reportes"
              className="inline-flex items-center gap-1 font-semibold text-guindo-900 dark:text-dorado-300 hover:underline shrink-0"
            >
              <span>Ir a revisar y confirmar</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        )}

        {state.phase === 'error' && (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="h-4 w-4 text-guindo-900 dark:text-guindo-100 shrink-0" />
              <span className="font-semibold text-guindo-900 dark:text-guindo-100 truncate">
                Error al procesar el archivo: {state.error}
              </span>
            </div>
            <Link
              to="/reportes"
              className="inline-flex items-center gap-1 font-semibold text-guindo-900 dark:text-dorado-300 hover:underline shrink-0"
            >
              <span>Volver a intentar</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
