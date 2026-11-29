import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react'
import type { ThemeMode } from '../models/theme.model'
import { themeReducer } from '../reducers/theme.reducer'
import { themeService } from '../services/theme.service'
import { ThemeContext, type ThemeContextValue } from './theme.context'

interface ThemeProviderProps {
  children: ReactNode
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, dispatch] = useReducer(
    themeReducer,
    undefined,
    themeService.getStoredTheme,
  )

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    themeService.saveTheme(theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    dispatch({ type: 'TOGGLE_THEME' })
  }, [])

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    dispatch({ type: 'SET_THEME', payload: nextTheme })
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      toggleTheme,
      setTheme,
    }),
    [theme, toggleTheme, setTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
