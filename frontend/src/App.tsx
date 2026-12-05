import { AuthProvider } from './modules/auth/context/AuthProvider'
import { ThemeProvider } from './modules/core/context/ThemeProvider'
import { AppRouter } from './modules/core/router/AppRouter'
import { AppErrorBoundary } from './modules/core/views/errors/AppErrorBoundary'
import { ReportesProvider } from './modules/reportes/context/ReportesProvider'

function App() {
  return (
    <ThemeProvider>
      <AppErrorBoundary>
        <AuthProvider>
          <ReportesProvider>
            <AppRouter />
          </ReportesProvider>
        </AuthProvider>
      </AppErrorBoundary>
    </ThemeProvider>
  )
}

export default App
