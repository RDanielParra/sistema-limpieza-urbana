import {
  getRuntimeBrandPalette,
  hexToRgbTuple,
} from '../../core/config/brand.config'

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

export function getChartThemeColors(isDark: boolean): ChartThemeColors {
  const brand = getRuntimeBrandPalette(isDark)
  const [r, g, b] = hexToRgbTuple(isDark ? brand.secondary : brand.primary)

  return {
    primary: brand.primary,
    primarySoft: brand.primarySoft,
    secondary: brand.secondary,
    grid: brand.neutralBorder,
    axisText: brand.neutralMuted,
    cursorFill: `rgba(${r}, ${g}, ${b}, 0.08)`,
    categoryPalette: {
      'Recorrido Diario': brand.primary,
      CIGA: brand.secondary,
      OFICIO: brand.primarySoft,
      Escuelas: brand.accent3,
      Panteones: brand.accent4,
      Puentes: brand.accent5,
      'Feria / Expomex': brand.accent6,
      Descacharrizacion: brand.accent7,
      Otros: brand.neutralMuted,
    },
    activityColors: [
      brand.primary,
      brand.primarySoft,
      brand.secondaryDark,
      brand.secondary,
      brand.accent3,
      brand.accent4,
      brand.accent5,
      brand.accent6,
      brand.neutralMuted,
    ],
  }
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
