import { AlertCircle, AlertTriangle, Loader2, Send, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  formatPeriodoCarga,
  type CargaMensualAdminDto,
} from '../models/carga.model'

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface SolicitarEliminacionModalProps {
  carga: CargaMensualAdminDto
  error: string | null
  isSubmitting: boolean
  error?: string | null
  onConfirm: (motivo: string) => Promise<void>
  onClose: () => void
}

export function SolicitarEliminacionModal({
  carga,
  error,
  isSubmitting,
  error = null,
  onConfirm,
  onClose,
}: SolicitarEliminacionModalProps) {
  const [motivo, setMotivo] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    textareaRef.current?.focus()
    return () => {
      previouslyFocused?.focus()
    }
  }, [])

  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose()
        return
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        )
        if (focusables.length === 0) return

        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement

        if (e.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            e.preventDefault()
            last.focus()
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const clean = motivo.trim()
    if (clean.length < 10) {
      setValidationError(
        'Explica brevemente el motivo (mínimo 10 caracteres) para que el Desarrollador pueda revisarlo.',
      )
      return
    }
    setValidationError(null)
    await onConfirm(clean)
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => { event.preventDefault(); if (!isSubmitting) onClose() }}
      aria-modal="true"
      aria-labelledby="solicitar-elim-title"
      className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-2xl bg-blanco dark:bg-dark-surface border border-gris-300 dark:border-dark-border shadow-2xl overflow-hidden animate-slu-sheet-up"
      >
        <div className="h-1.5 bg-gradient-to-r from-dorado-600 via-guindo-900 to-dorado-600" />

        <div className="px-5 py-4 border-b border-gris-200 dark:border-dark-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="solicitar-elim-title"
                className="text-sm font-bold text-gris-900 dark:text-dark-text"
              >
                Solicitar eliminación de carga
              </h2>
              <p className="text-[11px] text-gris-500 dark:text-dark-muted">
                {formatPeriodoCarga(carga.mes, carga.anio)} · {carga.nombreArchivo}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-gris-500 hover:bg-gris-100 dark:hover:bg-dark-elevated cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && <p role="alert" className="px-5 pt-4 text-sm">{error}</p>}
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-guindo-700/35 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-3 py-2.5 text-xs font-semibold text-guindo-900 dark:text-guindo-100"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-guindo-900 dark:text-dorado-300" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-xs text-gris-700 dark:text-dark-muted leading-relaxed">
            La carga no se eliminará de inmediato. Tu solicitud quedará pendiente
            para que el <strong>Desarrollador</strong> revise el motivo y apruebe
            la eliminación.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="motivo-eliminacion"
              className="block text-xs font-semibold text-gris-800 dark:text-dark-text"
            >
              Motivo de la solicitud
            </label>
            <textarea
              ref={textareaRef}
              id="motivo-eliminacion"
              rows={3}
              maxLength={500}
              value={motivo}
              disabled={isSubmitting}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Se subió por error el archivo borrador sin las hojas del día 28 al 31..."
              className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2 text-xs text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400 resize-none"
            />
            <div className="flex items-center justify-between text-[11px]">
              {validationError ? (
                <span className="font-semibold text-guindo-900 dark:text-guindo-200">
                  {validationError}
                </span>
              ) : (
                <span className="text-gris-500 dark:text-dark-muted">
                  Mínimo 10 caracteres
                </span>
              )}
              <span className="tabular-nums text-gris-500 dark:text-dark-muted">
                {motivo.length}/500
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-gris-300 dark:border-dark-border px-4 py-2 text-xs font-semibold text-gris-700 dark:text-dark-text hover:bg-gris-100 dark:hover:bg-dark-elevated cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Enviar solicitud</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  )
}
