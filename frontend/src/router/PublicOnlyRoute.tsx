import { Navigate, Outlet } from 'react-router-dom'
import { useAuthController } from '../controllers/useAuthController'

export function PublicOnlyRoute() {
  const { state, defaultRoute } = useAuthController()

  if (state.isAuthenticated) {
    return <Navigate to={defaultRoute} replace />
  }

  return <Outlet />
}
