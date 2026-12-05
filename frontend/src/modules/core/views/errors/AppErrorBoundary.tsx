import { AlertTriangle, Home, RotateCcw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface AppErrorBoundaryProps {
  children: ReactNode
}

interface AppErrorBoundaryState {
  hasError: boolean
  errorMessage: string | null
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, errorMessage: null }
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado en la interfaz.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[AppErrorBoundary]', error, info.componentStack)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: null })
    window.location.assign('/')
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="min-h-dvh bg-gris-100 dark:bg-dark-canvas flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-blanco dark:bg-dark-surface border border-gris-300 dark:border-dark-border shadow-lg overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900" />
          <div className="p-6 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-gris-900 dark:text-dark-text">
                Ocurrió un problema al mostrar esta vista
              </h1>
              <p className="text-xs text-gris-600 dark:text-dark-muted leading-relaxed">
                Tus datos guardados siguen seguros. Puedes recargar la pantalla o
                regresar al inicio para continuar trabajando.
              </p>
            </div>

            {this.state.errorMessage && (
              <p className="text-[11px] font-mono bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted rounded-lg px-3 py-2 break-words">
                {this.state.errorMessage}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2.5 text-xs font-semibold cursor-pointer transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Recargar página</span>
              </button>

              <button
                type="button"
                onClick={this.handleGoHome}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated text-gris-800 dark:text-dark-text px-4 py-2.5 text-xs font-semibold hover:border-dorado-500 cursor-pointer transition-colors"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Ir al inicio</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }
}
