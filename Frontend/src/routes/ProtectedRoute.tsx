import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { AuthSession } from '@/types/auth'

function ProtectedRoute({ session }: { session: AuthSession | null }) {
  const location = useLocation()
  return session
    ? <Outlet />
    : <Navigate to="/login" state={{ from: `${location.pathname}${location.search}` }} replace />
}

export default ProtectedRoute
