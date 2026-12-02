import {
  AlertCircle,
  Calendar,
  Database,
  FileSpreadsheet,
  History,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { useDemoMode } from '../../demo/demoMode'
import { MONTHS_ES, type CargaMensualDto } from '../models/reporte.model'
import { MAX_EXCEL_FILE_BYTES } from '../services/reportes.service'

interface ExcelUploadCardProps {
  externalError: string | null
  recentLoads: readonly CargaMensualDto[]
  onStartUpload: (file: File) => void
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function getMonthLabel(mes: number): string {
  return MONTHS_ES.find((m) => m.value === mes)?.label ?? `Mes ${mes}`
}

export function ExcelUploadCard({
  externalError,
  recentLoads,
  onStartUpload,
}: ExcelUploadCardProps) {
  const isDemoMode = useDemoMode()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  const handleLoadDemoSample = () => {
    setValidationError(null)
    const sampleFile = new File(
      ['demo-excel-sample-content'],
      'Reporte_Mensual_Abril_2026_Demo.xlsx',
      {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    )
    onStartUpload(sampleFile)
  }

  const validateAndSelect = (file: File | undefined) => {
    if (!file) return

    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (extension !== 'xlsx' && extension !== 'xls') {
      setValidationError(
        'Formato no válido. Solo se aceptan libros de Excel (.xlsx o .xls).',
      )
      setSelectedFile(null)
      return
    }

    if (file.size === 0) {
      setValidationError('El archivo seleccionado está vacío.')
      setSelectedFile(null)
      return
    }

    if (file.size > MAX_EXCEL_FILE_BYTES) {
      setValidationError('El archivo excede el tamaño máximo permitido de 10 MB.')
      setSelectedFile(null)
      return
    }

    setValidationError(null)
    setSelectedFile(file)
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    validateAndSelect(event.target.files?.[0])
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    validateAndSelect(event.dataTransfer.files?.[0])
  }

  const handleClearFile = () => {
    setSelectedFile(null)
    setValidationError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleSubmitUpload = () => {
    if (!selectedFile) {
      setValidationError('Selecciona un archivo de Excel antes de continuar.')
      fileInputRef.current?.focus()
      return
    }
    onStartUpload(selectedFile)
  }

  const activeError = validationError ?? externalError

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />

        <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
          <header className="space-y-1">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
              Paso 1 de 2 · Carga de archivo mensual
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-gris-900 dark:text-dark-text leading-tight">
              Capturar Reportes Mensuales
            </h1>
            <p className="text-xs sm:text-sm text-gris-500 dark:text-dark-muted max-w-2xl">
              Selecciona el libro de Excel (.xlsx o .xls). Solo validaremos el
              formato del archivo y lo enviaremos directamente al servidor para
              recibir la tabla lista para revisión y edición.
            </p>
          </header>

          {activeError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-3.5 sm:px-4 py-3 text-xs sm:text-sm text-guindo-900 dark:text-guindo-100"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-guindo-900 dark:text-dorado-300" />
              <span>{activeError}</span>
            </div>
          )}

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                fileInputRef.current?.click()
              }
            }}
            className={`group rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-all cursor-pointer ${
              isDragging
                ? 'border-dorado-500 bg-dorado-100/50 dark:bg-dorado-500/10'
                : 'border-gris-300 dark:border-dark-border hover:border-guindo-900 dark:hover:border-dorado-400/70 bg-gris-100/60 dark:bg-dark-canvas/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Seleccionar archivo Excel"
            />

            <div className="mx-auto h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center mb-3.5 sm:mb-4 group-hover:scale-105 transition-transform">
              <UploadCloud className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>

            <p className="text-sm sm:text-base font-semibold text-gris-900 dark:text-dark-text">
              <span className="sm:hidden">
                Toca aquí para seleccionar tu archivo de Excel
              </span>
              <span className="hidden sm:inline">
                Arrastra tu archivo de Excel aquí o haz clic para seleccionarlo
              </span>
            </p>
            <p className="mt-1.5 text-xs text-gris-500 dark:text-dark-muted">
              Formatos admitidos:{' '}
              <strong className="text-gris-700 dark:text-dark-text">.xlsx</strong>{' '}
              y{' '}
              <strong className="text-gris-700 dark:text-dark-text">.xls</strong>{' '}
              (máx. 10 MB) · Hojas por día (1 al 31)
            </p>
          </div>

          {isDemoMode && !selectedFile && (
            <div className="rounded-xl border border-dorado-500/45 dark:border-dorado-400/35 bg-dorado-100/45 dark:bg-dark-elevated/80 p-3.5 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-guindo-900 dark:bg-guindo-700 text-dorado-300 flex items-center justify-center shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-gris-900 dark:text-dark-text">
                    ¿Sin archivo de Excel a la mano?
                  </p>
                  <p className="text-[11px] sm:text-xs text-gris-600 dark:text-dark-muted">
                    Carga un reporte ficticio de Abril 2026 para probar la vista previa editable y ver cómo se actualizan las estadísticas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLoadDemoSample}
                className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-3.5 py-2 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Cargar reporte de ejemplo</span>
              </button>
            </div>
          )}

          {selectedFile && (
            <div className="rounded-xl border border-dorado-500/50 dark:border-dorado-400/35 bg-dorado-100/40 dark:bg-dark-elevated p-3.5 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-lg bg-guindo-900 dark:bg-guindo-700 text-blanco flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gris-900 dark:text-dark-text truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-gris-500 dark:text-dark-muted">
                    {formatFileSize(selectedFile.size)} · Listo para procesar
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={handleClearFile}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface px-3 py-2.5 sm:py-2 text-xs font-semibold text-gris-700 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Quitar</span>
                </button>
                <button
                  type="button"
                  onClick={handleSubmitUpload}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2.5 sm:py-2 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Procesar archivo</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {recentLoads.length > 0 && (
        <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-xs p-4 sm:p-6 space-y-3.5 sm:space-y-4 transition-colors duration-200">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-sm font-semibold text-gris-900 dark:text-dark-text">
              <History className="h-4 w-4 text-dorado-700 dark:text-dorado-300" />
              <h2>Cargas mensuales recientes</h2>
            </div>

            <Link
              to="/cargas"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-guindo-900 dark:text-dorado-300 hover:underline"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Administrar todas</span>
            </Link>
          </div>

          <div className="divide-y divide-gris-200 dark:divide-dark-border">
            {recentLoads.slice(0, 5).map((load) => (
              <div
                key={load.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 font-semibold shrink-0">
                    <Calendar className="h-3 w-3" />
                    {getMonthLabel(load.mes)} {load.anio}
                  </span>
                  <span className="font-medium text-gris-800 dark:text-dark-text truncate">
                    {load.nombreArchivo}
                  </span>
                </div>
                <span className="text-gris-500 dark:text-dark-muted shrink-0">
                  {load.totalRegistros.toLocaleString('es-MX')} registros guardados
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
