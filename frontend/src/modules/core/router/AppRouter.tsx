import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuthController } from '../../auth/hooks/useAuthController'
import { MODULE_KEYS, USER_ROLES } from '../../auth/models/auth.model'
import { LoginView } from '../../auth/views/LoginView'
import { ReportesCaptureView } from '../../reportes/views/ReportesCaptureView'
import { UsuariosView } from '../../usuarios/views/UsuariosView'
import { UnauthorizedView } from '../views/errors/UnauthorizedView'
import { AppLayout } from '../views/layout/AppLayout'
import { ModulePlaceholderView } from '../views/placeholders/ModulePlaceholderView'
import { ProtectedRoute } from './ProtectedRoute'
import { PublicOnlyRoute } from './PublicOnlyRoute'

function SmartRedirect() {
  const { defaultRoute } = useAuthController()
  return <Navigate to={defaultRoute} replace />
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginView />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[USER_ROLES.DESARROLLADOR, USER_ROLES.CAPTURADOR]}
                />
              }
            >
              <Route path="/reportes" element={<ReportesCaptureView />} />
            </Route>

            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[USER_ROLES.DESARROLLADOR, USER_ROLES.COORDINADOR]}
                />
              }
            >
              <Route
                path="/estadisticas"
                element={
                  <ModulePlaceholderView
                    moduleKey={MODULE_KEYS.ESTADISTICAS}
                    title="Estadísticas Operativas"
                    description="Aquí se implementarán los totales acumulados, desglose por categoría y actividad, series temporales por fecha y mes, filtros combinados y consulta paginada de registros."
                  />
                }
              />
            </Route>

            <Route
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.DESARROLLADOR]} />
              }
            >
              <Route path="/usuarios" element={<UsuariosView />} />
            </Route>

            <Route path="/no-autorizado" element={<UnauthorizedView />} />
          </Route>
        </Route>

        <Route path="/" element={<SmartRedirect />} />
        <Route path="*" element={<SmartRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
