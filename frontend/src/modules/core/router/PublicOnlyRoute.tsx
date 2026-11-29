import { Navigate, Outlet } from 'react-router-dom'
import { useAuthController } from '../../auth/hooks/useAuthController'

export function PublicOnlyRoute() {
  const { state, defaultRoute } = useAuthController()

  if (state.isAuthenticated) {
    return <Navigate to={defaultRoute} replace />
  }

  return <Outlet />
}
