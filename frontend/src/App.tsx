import { AuthProvider } from './controllers/AuthProvider'
import { ThemeProvider } from './controllers/ThemeProvider'
import { AppRouter } from './router/AppRouter'

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
