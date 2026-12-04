import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../hooks/useAuth.js'

/**
 * Route guard yêu cầu đăng nhập và (tùy chọn) kiểm tra vai trò được phép.
 * Hỗ trợ dùng dạng wrapper (<ProtectedRoute><Page /></ProtectedRoute>)
 * hoặc layout route (<Route element={<ProtectedRoute allowedRoles={[...]} />}>).
 */
export function ProtectedRoute({ allowedRoles = null, children = null }) {
  const { isAuthenticated, role, authLoading } = useAuth()
  const location = useLocation()

  if (authLoading) {
    return <Loading fullPage text="Đang kiểm tra phiên đăng nhập..." />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to="/403" replace />
  }

  return children || <Outlet />
}

export default ProtectedRoute
