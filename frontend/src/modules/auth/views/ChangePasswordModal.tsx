import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useDemoMode } from '../../demo/demoMode'
import { authService } from '../services/auth.service'

interface ChangePasswordModalProps {
  onClose: () => void
}

export function ChangePasswordModal({ onClose }: ChangePasswordModalProps) {
  const isDemoMode = useDemoMode()
  const [passwordActual, setPasswordActual] = useState('')
  const [passwordNueva, setPasswordNueva] = useState('')
  const [confirmarNueva, setConfirmarNueva] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isSubmitting, onClose])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (isDemoMode) {
      setSuccess(
        'En el entorno demo la contraseña no se modifica. En producción actualizará tu cuenta y cerrará otras sesiones.',
      )
      return
    }

    if (!passwordActual) {
      setError('Ingresa tu contraseña actual.')
      return
    }
    if (passwordNueva.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (passwordNueva !== confirmarNueva) {
      setError('La confirmación no coincide con la nueva contraseña.')
      return
    }
    if (passwordNueva === passwordActual) {
      setError('La nueva contraseña debe ser diferente a la actual.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await authService.cambiarPassword(passwordActual, passwordNueva)
      setSuccess(res.mensaje || 'Contraseña actualizada correctamente.')
      setPasswordActual('')
      setPasswordNueva('')
      setConfirmarNueva('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la contraseña.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-blanco dark:bg-dark-surface border border-gris-300 dark:border-dark-border shadow-2xl overflow-hidden animate-slu-sheet-up">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900" />

        <div className="px-5 py-4 border-b border-gris-200 dark:border-dark-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 flex items-center justify-center">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="change-password-title"
                className="text-sm font-bold text-gris-900 dark:text-dark-text"
              >
                Cambiar mi contraseña
              </h2>
              <p className="text-[11px] text-gris-500 dark:text-dark-muted">
                Mínimo 8 caracteres · Cierra sesiones en otros dispositivos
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

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-guindo-700/30 bg-guindo-50 dark:bg-guindo-950/60 px-3.5 py-2.5 text-xs font-semibold text-guindo-900 dark:text-guindo-100 flex items-start gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded-xl border border-dorado-500/45 bg-dorado-100/60 dark:bg-dorado-500/15 px-3.5 py-2.5 text-xs font-semibold text-dorado-700 dark:text-dorado-300 flex items-start gap-2"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-gris-700 dark:text-dark-text mb-1">
                Contraseña actual
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gris-500" />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={passwordActual}
                  onChange={(e) => setPasswordActual(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas pl-9 pr-10 py-2 text-sm text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  aria-label="Mostrar u ocultar contraseñas"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gris-500 hover:text-gris-800 dark:hover:text-dark-text cursor-pointer"
                >
                  {showPasswords ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gris-700 dark:text-dark-text mb-1">
                Nueva contraseña
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={passwordNueva}
                onChange={(e) => setPasswordNueva(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2 text-sm text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gris-700 dark:text-dark-text mb-1">
                Confirmar nueva contraseña
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={confirmarNueva}
                onChange={(e) => setConfirmarNueva(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="Repite la nueva contraseña"
                className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2 text-sm text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-gris-300 dark:border-dark-border px-4 py-2 text-xs font-semibold text-gris-700 dark:text-dark-text hover:bg-gris-100 dark:hover:bg-dark-elevated cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Guardar contraseña</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
