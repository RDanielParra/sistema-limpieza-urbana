import logoHorizontal from '../../../assets/logonld.png'
import logoVertical from '../../../assets/logonldvertical.png'

/**
 * Configuración centralizada de marca e identidad institucional.
 * Para un cambio de administración, actualiza los archivos de logo aquí
 * y las variables CSS `--brand-*` en `frontend/src/index.css`.
 */
export const BRAND_CONFIG = {
  municipality: 'Gobierno Municipal de Nuevo Laredo',
  administrationPeriod: '2024 – 2027',
  secretariat: 'Secretaría de Servicios Públicos Primarios',
  department: 'Limpieza de Calles y Descacharrización',
  mobileTag: 'Nuevo Laredo · 2024 – 2027',
  logoAlt: 'Gobierno de Nuevo Laredo 2024 - 2027',
  documentTitle: 'Limpieza de Calles y Descacharrización | Gobierno de Nuevo Laredo',
  logoHorizontal,
  logoVertical,
} as const

export interface RuntimeBrandPalette {
  primary: string
  primaryDark: string
  primarySoft: string
  primaryLightBg: string
  secondary: string
  secondaryDark: string
  secondaryLightBg: string
  neutralText: string
  neutralMuted: string
  neutralBorder: string
  neutralSoftBg: string
  accent3: string
  accent4: string
  accent5: string
  accent6: string
  accent7: string
}

export function readBrandCssVar(varName: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback
  }
  const value = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(varName)
    .trim()
  return value || fallback
}

export function getRuntimeBrandPalette(isDark: boolean): RuntimeBrandPalette {
  if (isDark) {
    return {
      primary: readBrandCssVar('--brand-primary-dark-accent', '#c94a77'),
      primaryDark: readBrandCssVar('--brand-primary-900', '#721b3a'),
      primarySoft: readBrandCssVar('--brand-primary-dark-soft', '#e2749a'),
      primaryLightBg: readBrandCssVar('--brand-dark-elevated', '#2c2429'),
      secondary: readBrandCssVar('--brand-secondary-400', '#dbb872'),
      secondaryDark: readBrandCssVar('--brand-secondary-500', '#c89e4f'),
      secondaryLightBg: readBrandCssVar('--brand-dark-elevated', '#2c2429'),
      neutralText: readBrandCssVar('--brand-dark-text', '#f5f1f3'),
      neutralMuted: readBrandCssVar('--brand-dark-muted', '#b8acb3'),
      neutralBorder: readBrandCssVar('--brand-dark-border', '#3d3239'),
      neutralSoftBg: readBrandCssVar('--brand-dark-surface', '#201a1e'),
      accent3: readBrandCssVar('--brand-chart-dark-accent-3', '#5cb2c7'),
      accent4: readBrandCssVar('--brand-chart-dark-accent-4', '#9d88c7'),
      accent5: readBrandCssVar('--brand-chart-dark-accent-5', '#e0965e'),
      accent6: readBrandCssVar('--brand-chart-dark-accent-6', '#6ac290'),
      accent7: readBrandCssVar('--brand-chart-dark-accent-7', '#d482ae'),
    }
  }

  return {
    primary: readBrandCssVar('--brand-primary-900', '#721b3a'),
    primaryDark: readBrandCssVar('--brand-primary-950', '#3d0c1e'),
    primarySoft: readBrandCssVar('--brand-primary-700', '#9d2c54'),
    primaryLightBg: readBrandCssVar('--brand-primary-100', '#f9ecf1'),
    secondary: readBrandCssVar('--brand-secondary-500', '#c89e4f'),
    secondaryDark: readBrandCssVar('--brand-secondary-700', '#916d2b'),
    secondaryLightBg: readBrandCssVar('--brand-secondary-100', '#faf3e4'),
    neutralText: readBrandCssVar('--brand-neutral-900', '#232428'),
    neutralMuted: readBrandCssVar('--brand-neutral-700', '#4b4e57'),
    neutralBorder: readBrandCssVar('--brand-neutral-300', '#d5d7dd'),
    neutralSoftBg: readBrandCssVar('--brand-neutral-100', '#f4f5f7'),
    accent3: readBrandCssVar('--brand-chart-accent-3', '#2f6f7e'),
    accent4: readBrandCssVar('--brand-chart-accent-4', '#5c4b7d'),
    accent5: readBrandCssVar('--brand-chart-accent-5', '#b86b35'),
    accent6: readBrandCssVar('--brand-chart-accent-6', '#3b7a57'),
    accent7: readBrandCssVar('--brand-chart-accent-7', '#8c4a6e'),
  }
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '')
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ]
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b]
    }
  }
  return [114, 27, 58]
}
