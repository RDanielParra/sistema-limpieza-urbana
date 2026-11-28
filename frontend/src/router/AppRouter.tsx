import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuthController } from '../controllers/useAuthController'
import { MODULE_KEYS, USER_ROLES } from '../models/auth.model'
import { LoginView } from '../views/auth/LoginView'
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
        {/* Rutas públicas (solo accesibles sin sesión activa) */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginView />} />
        </Route>

        {/* Rutas privadas protegidas por sesión y rol */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[USER_ROLES.DESARROLLADOR, USER_ROLES.CAPTURADOR]}
                />
              }
            >
              <Route
                path="/reportes"
                element={
                  <ModulePlaceholderView
                    moduleKey={MODULE_KEYS.REPORTES}
                    title="Capturar Reportes"
                    description="Aquí se implementará la carga del Excel mensual, previsualización editable (cuadrilla, ubicación, número de oficio, actividades y recálculo de kg desde m³), confirmación masiva e historial de cargas."
                  />
                }
              />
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
              <Route
                path="/usuarios"
                element={
                  <ModulePlaceholderView
                    moduleKey={MODULE_KEYS.USUARIOS}
                    title="Gestión de Usuarios"
                    description="Aquí se implementará el listado de cuentas, creación de nuevos usuarios por rol y activación o desactivación de acceso."
                  />
                }
              />
            </Route>

            <Route path="/no-autorizado" element={<UnauthorizedView />} />
          </Route>
        </Route>

        {/* Redirección por defecto */}
        <Route path="/" element={<SmartRedirect />} />
        <Route path="*" element={<SmartRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}
