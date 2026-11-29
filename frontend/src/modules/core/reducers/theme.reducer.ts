import type { ThemeAction, ThemeMode } from '../models/theme.model'

export function themeReducer(state: ThemeMode, action: ThemeAction): ThemeMode {
  switch (action.type) {
    case 'TOGGLE_THEME':
      return state === 'dark' ? 'light' : 'dark'
    case 'SET_THEME':
      return action.payload
    default:
      return state
  }
}
