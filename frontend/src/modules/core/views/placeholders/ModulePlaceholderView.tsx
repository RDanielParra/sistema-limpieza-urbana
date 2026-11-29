import {
  BarChart3,
  Clock,
  FileSpreadsheet,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useAuthController } from '../../../auth/hooks/useAuthController'
import { MODULE_KEYS, type ModuleKey } from '../../../auth/models/auth.model'

interface ModulePlaceholderViewProps {
  moduleKey: ModuleKey
  title: string
  description: string
}

function renderIcon(moduleKey: ModuleKey) {
  switch (moduleKey) {
    case MODULE_KEYS.REPORTES:
      return <FileSpreadsheet className="h-6 w-6" />
    case MODULE_KEYS.ESTADISTICAS:
      return <BarChart3 className="h-6 w-6" />
    case MODULE_KEYS.USUARIOS:
      return <Users className="h-6 w-6" />
  }
}

export function ModulePlaceholderView({
  moduleKey,
  title,
  description,
}: ModulePlaceholderViewProps) {
  const { state } = useAuthController()

  return (
    <section className="max-w-2xl mx-auto bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
      <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />
      <div className="p-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="h-12 w-12 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 flex items-center justify-center border border-guindo-900/15 dark:border-guindo-700/60">
            {renderIcon(moduleKey)}
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/40 dark:border-dorado-400/35">
            <Clock className="h-3.5 w-3.5" />
            <span>Próxima etapa</span>
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-gris-900 dark:text-dark-text">
            {title}
          </h1>
          <p className="text-sm text-gris-500 dark:text-dark-muted leading-relaxed">
            {description}
          </p>
        </div>

        {state.usuario && (
          <div className="rounded-xl bg-gris-100 dark:bg-dark-elevated/80 border border-gris-200 dark:border-dark-border p-4 flex items-center gap-3 text-sm text-gris-700 dark:text-dark-muted">
            <ShieldCheck className="h-5 w-5 text-guindo-900 dark:text-dorado-300 shrink-0" />
            <p>
              Sesión activa como{' '}
              <strong className="text-gris-900 dark:text-dark-text">
                {state.usuario.nombreCompleto}
              </strong>{' '}
              con rol{' '}
              <strong className="text-guindo-900 dark:text-dorado-300">
                {state.usuario.rol}
              </strong>
              . El acceso a esta ruta fue validado correctamente.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
