import { useEffect } from 'react'
import { Container } from 'react-bootstrap'
import { Route, Routes, useNavigate } from 'react-router-dom'
import { registerAuthHandlers } from '../api/axiosClient.js'
import Layout from '../components/Layout.jsx'
import CourtDetail from '../pages/CourtDetail.jsx'
import FacilityDetail from '../pages/FacilityDetail.jsx'
import Forbidden from '../pages/Forbidden.jsx'
import Home from '../pages/Home.jsx'
import Login from '../pages/Login.jsx'
import MyBookings from '../pages/MyBookings.jsx'
import NotFound from '../pages/NotFound.jsx'
import PaymentResult from '../pages/PaymentResult.jsx'
import Profile from '../pages/Profile.jsx'
import Register from '../pages/Register.jsx'
import OwnerBookings from '../pages/owner/OwnerBookings.jsx'
import OwnerCourtBookings from '../pages/owner/OwnerCourtBookings.jsx'
import OwnerCourts from '../pages/owner/OwnerCourts.jsx'
import OwnerDashboard from '../pages/owner/OwnerDashboard.jsx'
import OwnerFacilities from '../pages/owner/OwnerFacilities.jsx'
import OwnerFacilityMap from '../pages/owner/OwnerFacilityMap.jsx'
import { ROLES } from '../utils/constants.js'
import GuestOnlyRoute from './GuestOnlyRoute.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'

function RoutePlaceholder({ title }) {
  return (
    <Container className="py-5">
      <h1 className="h4 fw-semibold mb-2">{title}</h1>
      <p className="text-muted mb-0">Màn hình này sẽ được triển khai ở các task tiếp theo.</p>
    </Container>
  )
}

export function AppRoutes() {
  const navigate = useNavigate()

  useEffect(() => {
    const unregister = registerAuthHandlers({
      onNavigate: (path, options) => navigate(path, options),
    })
    return unregister
  }, [navigate])

  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Tuyến công khai */}
        <Route path="/" element={<Home />} />
        <Route path="/courts/:id" element={<CourtDetail />} />
        <Route path="/facilities/:id" element={<FacilityDetail />} />

        {/* Tuyến chỉ dành cho Guest (chưa đăng nhập) */}
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Tuyến yêu cầu đăng nhập (USER, OWNER, ADMIN) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/payment/result" element={<PaymentResult />} />
          <Route path="/403" element={<Forbidden />} />
        </Route>

        {/* Tuyến dành riêng cho Chủ sân (OWNER) */}
        <Route element={<ProtectedRoute allowedRoles={[ROLES.OWNER]} />}>
          <Route path="/owner/facilities" element={<OwnerFacilities />} />
          <Route path="/owner/facilities/:id/map" element={<OwnerFacilityMap />} />
          <Route path="/owner/courts" element={<OwnerCourts />} />
          <Route path="/owner/courts/:id/bookings" element={<OwnerCourtBookings />} />
          <Route path="/owner/bookings" element={<OwnerBookings />} />
          <Route path="/owner/dashboard" element={<OwnerDashboard />} />
        </Route>

        {/* Tuyến dành riêng cho Quản trị viên (ADMIN) */}
        <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
          <Route path="/admin/users" element={<RoutePlaceholder title="Quản lý tài khoản" />} />
        </Route>

        {/* Trang không tìm thấy */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default AppRoutes
