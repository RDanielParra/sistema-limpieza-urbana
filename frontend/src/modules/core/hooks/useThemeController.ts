import { useContext } from 'react'
import { ThemeContext, type ThemeContextValue } from '../context/theme.context'

export function useThemeController(): ThemeContextValue {
  const context = useContext(ThemeContext)

  if (!context) {
    throw new Error('useThemeController debe utilizarse dentro de un <ThemeProvider>.')
  }

  return context
}
