import { CheckCircle2, Database, FileSpreadsheet, UploadCloud } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useReportesController } from '../hooks/useReportesController'
import { MONTHS_ES } from '../models/reporte.model'
import { ExcelUploadCard } from './ExcelUploadCard'
import { ProcessingProgressCard } from './ProcessingProgressCard'
import { ReportesPreviewTable } from './ReportesPreviewTable'

export function ReportesCaptureView() {
  const {
    state,
    startExcelUpload,
    cancelUpload,
    updateRow,
    toggleActivity,
    setCustomActivity,
    addRow,
    deleteRow,
    setPeriod,
    completeConfirmation,
    resetCapture,
  } = useReportesController()

  if (state.phase === 'processing') {
    return (
      <ProcessingProgressCard
        fileName={state.fileName ?? 'archivo.xlsx'}
        stageLabel={state.stageLabel}
        stageDetail={state.stageDetail}
        elapsedSeconds={state.elapsedSeconds}
        onCancel={cancelUpload}
      />
    )
  }

  if (state.phase === 'review' && state.preview) {
    return (
      <ReportesPreviewTable
        preview={state.preview}
        editedCount={state.editedCount}
        recentLoads={state.recentLoads}
        onUpdateRow={updateRow}
        onToggleActivity={toggleActivity}
        onSetCustomActivity={setCustomActivity}
        onAddRow={addRow}
        onDeleteRow={deleteRow}
        onSetPeriod={setPeriod}
        onConfirmed={completeConfirmation}
        onDiscard={resetCapture}
      />
    )
  }

  if (state.phase === 'confirmed' && state.lastConfirmation) {
    const mesNombre =
      MONTHS_ES.find((m) => m.value === state.lastConfirmation?.mes)?.label ??
      `Mes ${state.lastConfirmation.mes}`

    return (
      <section className="max-w-xl mx-auto bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400 dark:to-guindo-700" />
        <div className="p-5 sm:p-8 text-center space-y-5">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/40 flex items-center justify-center">
            <CheckCircle2 className="h-7 w-7" />
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
              Carga #{state.lastConfirmation.cargaId} registrada
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-gris-900 dark:text-dark-text">
              Reporte mensual guardado
            </h1>
            <p className="text-xs sm:text-sm text-gris-500 dark:text-dark-muted">
              Se procesaron los datos de{' '}
              <strong className="text-gris-900 dark:text-dark-text">
                {mesNombre} {state.lastConfirmation.anio}
              </strong>{' '}
              correctamente.
            </p>
            {state.lastConfirmation.reemplazoCargaPrevia && (
              <span className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-dorado-100/80 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/40">
                Se reemplazó la carga previa del mismo mes
              </span>
            )}
          </div>

          <div className="rounded-xl bg-gris-100 dark:bg-dark-elevated/80 border border-gris-200 dark:border-dark-border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-left text-xs">
            <div className="min-w-0">
              <span className="block text-gris-500 dark:text-dark-muted">
                Archivo
              </span>
              <span className="font-semibold text-gris-900 dark:text-dark-text flex items-center gap-1.5 mt-0.5 truncate">
                <FileSpreadsheet className="h-3.5 w-3.5 text-guindo-900 dark:text-dorado-300 shrink-0" />
                <span className="truncate">
                  {state.lastConfirmation.nombreArchivo}
                </span>
              </span>
            </div>
            <div>
              <span className="block text-gris-500 dark:text-dark-muted">
                Registros y peso total
              </span>
              <span className="font-semibold text-gris-900 dark:text-dark-text block mt-0.5 tabular-nums">
                {state.lastConfirmation.totalRegistrosGuardados} filas ·{' '}
                {state.lastConfirmation.totalKgCalculado.toLocaleString(
                  'es-MX',
                  { maximumFractionDigits: 2 },
                )}{' '}
                kg
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={resetCapture}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco text-sm font-semibold px-5 py-3 sm:py-2.5 transition-colors cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Subir otro archivo</span>
            </button>

            <Link
              to="/cargas"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-dorado-500 text-gris-800 dark:text-dark-text text-sm font-semibold px-5 py-3 sm:py-2.5 transition-colors"
            >
              <Database className="h-4 w-4" />
              <span>Administrar cargas</span>
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <ExcelUploadCard
      externalError={state.phase === 'error' ? state.error : null}
      recentLoads={state.recentLoads}
      onStartUpload={startExcelUpload}
    />
  )
}
