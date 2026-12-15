import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Loading from '../components/Loading.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { ROLE_DEFAULT_ROUTE } from '../utils/constants.js'

/**
 * Route guard chỉ dành cho Guest (chưa đăng nhập): /login, /register.
 * Nếu đã đăng nhập, ưu tiên quay lại trang trước (location.state.from) nếu có,
 * ngược lại chuyển về trang mặc định theo role.
 */
export function GuestOnlyRoute({ children = null }) {
  const { isAuthenticated, role, authLoading } = useAuth()
  const location = useLocation()

  if (authLoading) {
    return <Loading fullPage text="Đang kiểm tra phiên đăng nhập..." />
  }

  if (isAuthenticated) {
    const from = location.state?.from
    if (typeof from === 'string' && from !== '/login' && from !== '/register') {
      const nextState = location.state?.bookingDraft
        ? { bookingDraft: location.state.bookingDraft }
        : undefined
      return <Navigate to={from} replace state={nextState} />
    }
    if (
      from &&
      typeof from === 'object' &&
      from.pathname &&
      from.pathname !== '/login' &&
      from.pathname !== '/register'
    ) {
      const to = `${from.pathname}${from.search || ''}${from.hash || ''}`
      const nextState = location.state?.bookingDraft
        ? { ...(from.state || {}), bookingDraft: location.state.bookingDraft }
        : from.state
      return <Navigate to={to} replace state={nextState} />
    }

    const targetRoute = ROLE_DEFAULT_ROUTE[role] || '/'
    return <Navigate to={targetRoute} replace />
  }

  return children || <Outlet />
}

export default GuestOnlyRoute
