import { DEMO_BRAND } from '../demoMode'

interface DemoBrandMarkProps {
  variant?: 'horizontal' | 'vertical'
  compact?: boolean
}

function MunicipalShieldSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M32 4L54 12V30C54 45.2 44.6 55.6 32 60C19.4 55.6 10 45.2 10 30V12L32 4Z"
        className="fill-guindo-900 dark:fill-guindo-700 stroke-dorado-500 dark:stroke-dorado-400"
        strokeWidth="2.5"
      />
      <path
        d="M32 10L48 16V29.5C48 41.3 41 49.5 32 53.2C23 49.5 16 41.3 16 29.5V16L32 10Z"
        className="fill-guindo-950/35 stroke-dorado-400/50"
        strokeWidth="1.2"
      />
      <rect
        x="21"
        y="31"
        width="6"
        height="13"
        rx="1"
        className="fill-blanco/90"
      />
      <rect
        x="29"
        y="23"
        width="6"
        height="21"
        rx="1"
        className="fill-dorado-300"
      />
      <rect
        x="37"
        y="28"
        width="6"
        height="16"
        rx="1"
        className="fill-blanco/90"
      />
      <path
        d="M19 45.5H45"
        className="stroke-dorado-400"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="17.5" r="2.2" className="fill-dorado-300" />
    </svg>
  )
}

export function DemoBrandMark({
  variant = 'horizontal',
  compact = false,
}: DemoBrandMarkProps) {
  if (variant === 'vertical') {
    return (
      <div className="flex flex-col items-center gap-3 select-none">
        <div className="h-24 w-24 rounded-3xl bg-guindo-50 dark:bg-guindo-950/60 border border-dorado-500/40 dark:border-dorado-400/35 shadow-sm flex items-center justify-center p-3">
          <MunicipalShieldSvg className="h-full w-full" />
        </div>
        <div className="space-y-0.5 text-center">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.16em] bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/40">
            {DEMO_BRAND.period}
          </span>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gris-500 dark:text-dark-muted pt-1">
            {DEMO_BRAND.municipality}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 select-none">
      <div
        className={`rounded-xl bg-guindo-50 dark:bg-guindo-950/70 border border-dorado-500/45 dark:border-dorado-400/35 flex items-center justify-center shrink-0 ${
          compact ? 'h-8 w-8 p-1' : 'h-9 w-9 sm:h-10 sm:w-10 p-1.5'
        }`}
      >
        <MunicipalShieldSvg className="h-full w-full" />
      </div>
      <div className="leading-tight min-w-0">
        <span className="block text-xs sm:text-sm font-bold text-guindo-900 dark:text-dark-text truncate">
          Limpieza Urbana
        </span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-dorado-700 dark:text-dorado-300 truncate">
          Entorno Demo
        </span>
      </div>
    </div>
  )
}
