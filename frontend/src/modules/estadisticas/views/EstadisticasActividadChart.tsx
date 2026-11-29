import { ListChecks } from 'lucide-react'
import { useMemo } from 'react'
import { useThemeController } from '../../core/hooks/useThemeController'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import {
  formatNumberEs,
  type EstadisticaActividadDto,
} from '../models/estadisticas.model'
import { getChartThemeColors } from './chartTheme'

interface AccionFrecuenciaRow extends EstadisticaActividadDto {
  porcentajePresencia: number
  color: string
}

export function EstadisticasActividadChart() {
  const { isDark } = useThemeController()
  const { state } = useEstadisticasController()
  const colors = getChartThemeColors(isDark)

  const totalActividades = state.estadisticas?.totales.totalRegistros ?? 0

  const rows = useMemo<AccionFrecuenciaRow[]>(() => {
    const source = state.estadisticas?.porActividad ?? []
    return [...source]
      .sort((a, b) => b.totalRegistros - a.totalRegistros)
      .map((item, idx) => ({
        ...item,
        porcentajePresencia:
          totalActividades > 0
            ? (item.totalRegistros / totalActividades) * 100
            : 0,
        color: colors.activityColors[idx % colors.activityColors.length],
      }))
  }, [state.estadisticas, totalActividades, colors.activityColors])

  return (
    <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-4 sm:p-5 flex flex-col gap-4 transition-colors duration-200 h-full">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted flex items-center justify-center shrink-0 border border-gris-300 dark:border-dark-border">
            <ListChecks className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-gris-900 dark:text-dark-text">
                Acciones en sitio
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border">
                Solo referencia
              </span>
            </div>
            <p className="text-xs text-gris-500 dark:text-dark-muted">
              Frecuencia con que se marcó cada acción (BM, CZ, PB, LB…) dentro de las actividades realizadas.
            </p>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center rounded-xl border border-dashed border-gris-300 dark:border-dark-border text-center px-4">
          <p className="text-sm font-semibold text-gris-700 dark:text-dark-text">
            Sin acciones registradas
          </p>
          <p className="text-xs text-gris-500 dark:text-dark-muted mt-1">
            No existen acciones marcadas para los filtros actuales.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2.5 flex-1">
            {rows.map((item) => (
              <div key={item.clave} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gris-100 dark:bg-dark-elevated text-gris-900 dark:text-dark-text border border-gris-300 dark:border-dark-border shrink-0">
                      {item.clave}
                    </span>
                    <span className="font-medium text-gris-800 dark:text-dark-text truncate">
                      {item.actividad}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-bold text-gris-900 dark:text-dark-text">
                      {formatNumberEs(item.totalRegistros, 0)}
                    </span>
                    <span className="text-[11px] text-gris-500 dark:text-dark-muted w-11 text-right">
                      {formatNumberEs(item.porcentajePresencia, 0)}%
                    </span>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-gris-200 dark:bg-dark-elevated overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(item.porcentajePresencia, 3)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="pt-2.5 border-t border-gris-200/80 dark:border-dark-border text-[11px] text-gris-500 dark:text-dark-muted leading-relaxed">
            Una misma actividad (ubicación atendida) puede incluir varias acciones a la vez; los porcentajes indican en qué proporción de las{' '}
            <strong className="text-gris-700 dark:text-dark-text tabular-nums">
              {formatNumberEs(totalActividades, 0)}
            </strong>{' '}
            actividades realizadas estuvo presente cada acción.
          </p>
        </>
      )}
    </section>
  )
}
