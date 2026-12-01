export interface ChartThemeColors {
  primary: string
  primarySoft: string
  secondary: string
  grid: string
  axisText: string
  cursorFill: string
  categoryPalette: Record<string, string>
  activityColors: readonly string[]
}

const LIGHT_THEME: ChartThemeColors = {
  primary: '#721b3a',
  primarySoft: '#9d2c54',
  secondary: '#c89e4f',
  grid: '#cfd3dc',
  axisText: '#4b4e57',
  cursorFill: 'rgba(114, 27, 58, 0.08)',
  categoryPalette: {
    'Recorrido Diario': '#721b3a',
    CIGA: '#c89e4f',
    OFICIO: '#9d2c54',
    Escuelas: '#2f6f7e',
    Panteones: '#5c4b7d',
    Puentes: '#b86b35',
    'Feria / Expomex': '#3b7a57',
    Descacharrizacion: '#8c4a6e',
    Otros: '#6e727c',
  },
  activityColors: [
    '#721b3a',
    '#9d2c54',
    '#b0883d',
    '#c89e4f',
    '#872347',
    '#916d2b',
    '#4b4e57',
    '#5c2d50',
    '#6d7a47',
  ],
}

const DARK_THEME: ChartThemeColors = {
  primary: '#c94a77',
  primarySoft: '#b23561',
  secondary: '#dbb872',
  grid: '#3d3239',
  axisText: '#b8acb3',
  cursorFill: 'rgba(219, 184, 114, 0.08)',
  categoryPalette: {
    'Recorrido Diario': '#c94a77',
    CIGA: '#dbb872',
    OFICIO: '#e2749a',
    Escuelas: '#5cb2c7',
    Panteones: '#9d88c7',
    Puentes: '#e0965e',
    'Feria / Expomex': '#6ac290',
    Descacharrizacion: '#d482ae',
    Otros: '#9a8c95',
  },
  activityColors: [
    '#c94a77',
    '#dbb872',
    '#e2749a',
    '#c89e4f',
    '#b23561',
    '#e6cc96',
    '#9a8c95',
    '#a8759b',
    '#9db06d',
  ],
}

export function getChartThemeColors(isDark: boolean): ChartThemeColors {
  return isDark ? DARK_THEME : LIGHT_THEME
}

export function getCategoryColor(categoria: string, isDark: boolean): string {
  const theme = getChartThemeColors(isDark)
  return theme.categoryPalette[categoria] ?? theme.primary
}

export function getCategoryBadgeClasses(categoria: string): string {
  switch (categoria) {
    case 'Recorrido Diario':
      return 'bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-guindo-100 border-guindo-700/25 dark:border-guindo-600/50'
    case 'CIGA':
      return 'bg-dorado-100/90 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border-dorado-500/40'
    case 'OFICIO':
      return 'bg-guindo-50 dark:bg-guindo-800/35 text-guindo-800 dark:text-guindo-100 border-guindo-600/30 dark:border-guindo-500/40'
    case 'Escuelas':
      return 'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-200 border-cyan-600/25 dark:border-cyan-500/35'
    case 'Panteones':
      return 'bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-200 border-violet-600/25 dark:border-violet-500/35'
    case 'Puentes':
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-600/25 dark:border-amber-500/35'
    case 'Feria / Expomex':
      return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-600/25 dark:border-emerald-500/35'
    case 'Descacharrizacion':
      return 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-600/25 dark:border-rose-500/35'
    default:
      return 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border-gris-300/80 dark:border-dark-border'
  }
}
