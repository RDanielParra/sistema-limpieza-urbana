import { AlertTriangle, FileSpreadsheet, Loader2, Trash2, X } from 'lucide-react'
import { useEffect } from 'react'
import {
  formatFechaCarga,
  formatPeriodoCarga,
  type CargaMensualAdminDto,
} from '../models/carga.model'

interface DeleteCargaModalProps {
  carga: CargaMensualAdminDto
  isDeleting: boolean
  onConfirm: () => Promise<void>
  onClose: () => void
}

export function DeleteCargaModal({
  carga,
  isDeleting,
  onConfirm,
  onClose,
}: DeleteCargaModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isDeleting, onClose])

  const periodo = formatPeriodoCarga(carga.mes, carga.anio)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-carga-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose()
        }
      }}
    >
      <div className="animate-slu-sheet-up w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface shadow-xl overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400 dark:to-guindo-700" />

        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-700/25 dark:border-guindo-600/50 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="delete-carga-title"
                  className="text-base font-bold text-gris-900 dark:text-dark-text"
                >
                  Eliminar carga mensual
                </h2>
                <p className="text-xs text-gris-500 dark:text-dark-muted mt-0.5">
                  Esta acción eliminará la carga y todos sus registros operativos de forma permanente.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              aria-label="Cerrar ventana"
              className="p-1.5 rounded-lg text-gris-500 hover:text-gris-900 dark:text-dark-muted dark:hover:text-dark-text hover:bg-gris-100 dark:hover:bg-dark-elevated transition-colors disabled:opacity-50 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-gris-100/75 dark:bg-dark-canvas/60 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gris-500 dark:text-dark-muted">Periodo</span>
              <span className="font-bold text-guindo-900 dark:text-dorado-300">
                {periodo} (Carga #{carga.id})
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-gris-500 dark:text-dark-muted shrink-0">Archivo</span>
              <span className="font-semibold text-gris-900 dark:text-dark-text inline-flex items-center gap-1.5 truncate">
                <FileSpreadsheet className="h-3.5 w-3.5 text-guindo-900 dark:text-dorado-300 shrink-0" />
                <span className="truncate">{carga.nombreArchivo}</span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-gris-500 dark:text-dark-muted">Registros a eliminar</span>
              <span className="font-bold tabular-nums text-gris-900 dark:text-dark-text">
                {carga.totalRegistros.toLocaleString('es-MX')} filas
                {carga.totalKg !== undefined && carga.totalKg > 0
                  ? ` · ${carga.totalKg.toLocaleString('es-MX', { maximumFractionDigits: 1 })} kg`
                  : ''}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-gris-500 dark:text-dark-muted">Fecha de carga</span>
              <span className="text-gris-700 dark:text-dark-muted tabular-nums">
                {formatFechaCarga(carga.fechaCarga)}
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1 pb-safe sm:pb-0">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-4 py-2.5 sm:py-2 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void onConfirm()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2.5 sm:py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Eliminando...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Sí, eliminar carga</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
