import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthController } from '../../auth/hooks/useAuthController'
import type { UserRole } from '../../auth/models/auth.model'

interface ProtectedRouteProps {
  allowedRoles?: readonly UserRole[]
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { state } = useAuthController()
  const location = useLocation()

  if (!state.isAuthenticated || !state.usuario) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(state.usuario.rol)) {
    return <Navigate to="/no-autorizado" replace />
  }

  return <Outlet />
}
