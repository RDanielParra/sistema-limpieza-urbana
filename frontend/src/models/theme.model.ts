export type ThemeMode = 'light' | 'dark'

export type ThemeAction =
  | { type: 'TOGGLE_THEME' }
  | { type: 'SET_THEME'; payload: ThemeMode }

const THEME_STORAGE_KEY = 'slu_theme_v1'

export const themeService = {
  getStoredTheme(): ThemeMode {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
      if (stored === 'dark' || stored === 'light') {
        return stored
      }
    } catch {
      // Si localStorage no está disponible, usar tema claro por defecto
    }
    return 'light'
  },

  saveTheme(theme: ThemeMode): void {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignorar si el almacenamiento no está disponible
    }
  },
}
