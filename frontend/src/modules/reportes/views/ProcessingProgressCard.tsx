import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Info,
  Loader2,
  XCircle,
} from 'lucide-react'

interface ProcessingProgressCardProps {
  fileName: string
  progress: number
  stageLabel: string
  stageDetail: string
  elapsedSeconds: number
  onCancel: () => void
}

const VISUAL_STAGES = [
  { threshold: 15, label: 'Enviando archivo al servidor' },
  { threshold: 45, label: 'Servidor procesando hojas de Excel' },
  { threshold: 75, label: 'Recibiendo datos procesados (JSON)' },
  { threshold: 95, label: 'Mostrando tabla editable' },
] as const

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function ProcessingProgressCard({
  fileName,
  progress,
  stageLabel,
  stageDetail,
  elapsedSeconds,
  onCancel,
}: ProcessingProgressCardProps) {
  return (
    <section className="max-w-2xl mx-auto bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
      <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400 dark:to-guindo-700" />

      <div className="p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                Procesando archivo en segundo plano
              </span>
              <h1 className="text-lg font-bold text-gris-900 dark:text-dark-text truncate">
                {fileName}
              </h1>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-text border border-gris-200 dark:border-dark-border shrink-0">
            <Clock className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
            {formatElapsed(elapsedSeconds)}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-gris-900 dark:text-dark-text flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-guindo-900 dark:text-dorado-300" />
              {stageLabel}
            </span>
            <span className="font-bold text-guindo-900 dark:text-dorado-300">
              {progress}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full rounded-full bg-gris-200 dark:bg-dark-elevated overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-guindo-900 to-dorado-500 dark:from-guindo-700 dark:to-dorado-400 transition-all duration-500 ease-out"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>

          <p className="text-xs text-gris-500 dark:text-dark-muted">
            {stageDetail}
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {VISUAL_STAGES.map((step, index) => {
            const isCompleted = progress > step.threshold
            const isActive =
              !isCompleted &&
              (index === 0 || progress > VISUAL_STAGES[index - 1].threshold)

            return (
              <li
                key={step.label}
                className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2.5 transition-colors ${
                  isCompleted
                    ? 'border-dorado-500/40 bg-dorado-100/40 dark:bg-dorado-500/10 text-gris-900 dark:text-dark-text'
                    : isActive
                      ? 'border-guindo-900/40 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-900/30 text-guindo-900 dark:text-dark-text font-semibold'
                      : 'border-gris-200 dark:border-dark-border bg-gris-100/60 dark:bg-dark-canvas/50 text-gris-500 dark:text-dark-muted'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 text-dorado-700 dark:text-dorado-300 shrink-0" />
                ) : isActive ? (
                  <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300 shrink-0" />
                ) : (
                  <span className="h-4 w-4 rounded-full border border-gris-300 dark:border-dark-border shrink-0" />
                )}
                <span>{step.label}</span>
              </li>
            )
          })}
        </ol>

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
              {elapsedSeconds >= 8 &&
                ' El servidor puede tardar hasta 60 segundos si se está reactivando tras inactividad.'}
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-guindo-800 hover:text-guindo-900 dark:hover:text-guindo-100 px-3.5 py-2 text-xs font-semibold text-gris-700 dark:text-dark-muted transition-colors cursor-pointer"
          >
            <XCircle className="h-4 w-4" />
            <span>Cancelar proceso</span>
          </button>
        </div>
      </div>
    </section>
  )
}
