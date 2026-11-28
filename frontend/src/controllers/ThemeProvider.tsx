import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react'
import {
  themeService,
  type ThemeAction,
  type ThemeMode,
} from '../models/theme.model'
import { ThemeContext, type ThemeContextValue } from './theme.context'

function themeReducer(state: ThemeMode, action: ThemeAction): ThemeMode {
  switch (action.type) {
    case 'TOGGLE_THEME':
      return state === 'dark' ? 'light' : 'dark'
    case 'SET_THEME':
      return action.payload
    default:
      return state
  }
}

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
