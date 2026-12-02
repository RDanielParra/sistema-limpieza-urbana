import { Loader2 } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthController } from '../../auth/hooks/useAuthController'
import { USER_ROLES } from '../../auth/models/auth.model'
import { useReportesController } from '../../reportes/hooks/useReportesController'
import { parseDemoRoleParam } from '../demoMode'

export function DemoEntryRoute() {
  const { enterDemoMode } = useAuthController()
  const { resetCapture } = useReportesController()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  useEffect(() => {
    const role = parseDemoRoleParam(searchParams.get('rol'))
    resetCapture()
    enterDemoMode(role)

    const targetPath =
      role === USER_ROLES.CAPTURADOR ? '/reportes' : '/estadisticas'
    navigate(targetPath, { replace: true })
  }, [enterDemoMode, navigate, resetCapture, searchParams])

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-gris-100 dark:bg-dark-canvas text-gris-700 dark:text-dark-muted p-6">
      <Loader2 className="h-7 w-7 animate-spin text-guindo-900 dark:text-dorado-300" />
      <p className="text-sm font-semibold">
        Preparando entorno de demostración...
      </p>
    </div>
  )
}
