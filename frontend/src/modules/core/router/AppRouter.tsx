import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuthController } from '../../auth/hooks/useAuthController'
import { USER_ROLES } from '../../auth/models/auth.model'
import { LoginView } from '../../auth/views/LoginView'
import { CargasAdminView } from '../../cargas/views/CargasAdminView'
import { DemoEntryRoute } from '../../demo/views/DemoEntryRoute'
import { EstadisticasView } from '../../estadisticas/views/EstadisticasView'
import { ReportesCaptureView } from '../../reportes/views/ReportesCaptureView'
import { UsuariosView } from '../../usuarios/views/UsuariosView'
import { UnauthorizedView } from '../views/errors/UnauthorizedView'
import { AppLayout } from '../views/layout/AppLayout'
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
        <Route path="/demo" element={<DemoEntryRoute />} />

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
              <Route path="/cargas" element={<CargasAdminView />} />
            </Route>

            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[
                    USER_ROLES.DESARROLLADOR,
                    USER_ROLES.JEFATURA,
                    USER_ROLES.COORDINADOR,
                    USER_ROLES.ANALISTA,
                  ]}
                />
              }
            >
              <Route path="/estadisticas" element={<EstadisticasView />} />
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
