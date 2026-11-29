import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from '../context/auth.context'

export function useAuthController(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuthController debe utilizarse dentro de un <AuthProvider>.')
  }

  return context
}
