import { AuthProvider } from './modules/auth/context/AuthProvider'
import { ThemeProvider } from './modules/core/context/ThemeProvider'
import { AppRouter } from './modules/core/router/AppRouter'
import { ReportesProvider } from './modules/reportes/context/ReportesProvider'

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ReportesProvider>
          <AppRouter />
        </ReportesProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
