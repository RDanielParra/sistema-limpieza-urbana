import {
  Clock,
  FileSpreadsheet,
  Info,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react'

interface ProcessingProgressCardProps {
  fileName: string
  stageLabel: string
  stageDetail: string
  elapsedSeconds: number
  onCancel: () => void
}

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function ProcessingProgressCard({
  fileName,
  stageLabel,
  stageDetail,
  elapsedSeconds,
  onCancel,
}: ProcessingProgressCardProps) {
  return (
    <section className="max-w-2xl mx-auto bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
      <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400 dark:to-guindo-700" />

      <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                Analizando libro de Excel
              </span>
              <h1 className="text-base sm:text-lg font-bold text-gris-900 dark:text-dark-text truncate">
                {fileName}
              </h1>
            </div>
          </div>

          <span className="self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-text border border-gris-300 dark:border-dark-border tabular-nums shrink-0">
            <Clock className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
            {formatElapsed(elapsedSeconds)}
          </span>
        </div>

        <div className="rounded-xl border border-gris-200 dark:border-dark-border bg-gris-100/60 dark:bg-dark-canvas/60 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300 shrink-0" />
            <p className="text-sm font-semibold text-gris-900 dark:text-dark-text">
              {stageLabel || 'Procesando archivo en el servidor...'}
            </p>
          </div>

          <div
            role="progressbar"
            aria-label="Procesando archivo de Excel en el servidor"
            aria-busy="true"
            className="h-2 w-full rounded-full bg-gris-200 dark:bg-dark-elevated overflow-hidden"
          >
            <div className="h-full rounded-full bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-800 dark:from-guindo-700 dark:via-dorado-400 dark:to-guindo-600 animate-slu-indeterminate" />
          </div>

          <p className="text-xs text-gris-500 dark:text-dark-muted leading-relaxed">
            {stageDetail ||
              'Leyendo hojas diarias, clasificando actividades y preparando la tabla editable...'}
          </p>

          <div className="pt-1 flex flex-wrap gap-2 text-[11px] text-gris-700 dark:text-dark-muted">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blanco dark:bg-dark-surface border border-gris-300 dark:border-dark-border px-2.5 py-1">
              <Sparkles className="h-3 w-3 text-dorado-700 dark:text-dorado-300" />
              Lectura de hojas (1–31)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blanco dark:bg-dark-surface border border-gris-300 dark:border-dark-border px-2.5 py-1">
              <Sparkles className="h-3 w-3 text-dorado-700 dark:text-dorado-300" />
              Detección de folios y categorías
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blanco dark:bg-dark-surface border border-gris-300 dark:border-dark-border px-2.5 py-1">
              <Sparkles className="h-3 w-3 text-dorado-700 dark:text-dorado-300" />
              Cálculo automático de kg
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-gris-100 dark:bg-dark-elevated/80 border border-gris-200 dark:border-dark-border p-4 flex items-start gap-3 text-xs text-gris-700 dark:text-dark-muted leading-relaxed">
          <Info className="h-4 w-4 text-dorado-700 dark:text-dorado-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-gris-900 dark:text-dark-text">
              Puedes seguir utilizando el sistema mientras termina el proceso
            </p>
            <p>
              Si cambias a otra sección, la lectura continuará en segundo plano
              y te avisaremos en la barra superior en cuanto la tabla esté lista
              para editar.
              {elapsedSeconds >= 5 &&
                ' Si el servidor estuvo inactivo, puede tardar hasta 60 segundos en iniciar.'}
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-guindo-800 hover:text-guindo-900 dark:hover:text-guindo-100 px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-gris-700 dark:text-dark-muted transition-colors cursor-pointer"
          >
            <XCircle className="h-4 w-4" />
            <span>Cancelar proceso</span>
          </button>
        </div>
      </div>
    </section>
  )
}
