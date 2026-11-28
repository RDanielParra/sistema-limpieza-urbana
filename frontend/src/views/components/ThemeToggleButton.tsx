import { Moon, Sun } from 'lucide-react'
import { useThemeController } from '../../controllers/useThemeController'

interface ThemeToggleButtonProps {
  variant?: 'surface' | 'on-dark'
}

export function ThemeToggleButton({
  variant = 'surface',
}: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useThemeController()

  const variantClasses =
    variant === 'on-dark'
      ? 'border-dorado-300/35 bg-blanco/10 text-blanco hover:bg-blanco/20 hover:border-dorado-300/70'
      : 'border-gris-300 bg-blanco text-gris-800 hover:border-dorado-500 hover:text-guindo-900 dark:border-dark-border dark:bg-dark-elevated dark:text-dorado-300 dark:hover:border-dorado-400/70 dark:hover:bg-guindo-900/40'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      className={`inline-flex items-center justify-center h-9 w-9 rounded-lg border transition-colors cursor-pointer ${variantClasses}`}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  )
}
