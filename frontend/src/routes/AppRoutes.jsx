import { Suspense, lazy, useEffect } from 'react'
import { Route, Routes, useNavigate } from 'react-router-dom'
import { registerAuthHandlers } from '../api/axiosClient.js'
import Layout from '../components/Layout.jsx'
import Loading from '../components/Loading.jsx'
import Home from '../pages/Home.jsx'
import Login from '../pages/Login.jsx'
import Register from '../pages/Register.jsx'
import Forbidden from '../pages/Forbidden.jsx'
import NotFound from '../pages/NotFound.jsx'
import { ROLES } from '../utils/constants.js'
import GuestOnlyRoute from './GuestOnlyRoute.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'

const CourtDetail = lazy(() => import('../pages/CourtDetail.jsx'))
const FacilityDetail = lazy(() => import('../pages/FacilityDetail.jsx'))
const Profile = lazy(() => import('../pages/Profile.jsx'))
const MyBookings = lazy(() => import('../pages/MyBookings.jsx'))
const PaymentResult = lazy(() => import('../pages/PaymentResult.jsx'))
const BankPayment = lazy(() => import('../pages/BankPayment.jsx'))
const OwnerFacilities = lazy(() => import('../pages/owner/OwnerFacilities.jsx'))
const OwnerFacilityMap = lazy(() => import('../pages/owner/OwnerFacilityMap.jsx'))
const OwnerCourts = lazy(() => import('../pages/owner/OwnerCourts.jsx'))
const OwnerCourtBookings = lazy(() => import('../pages/owner/OwnerCourtBookings.jsx'))
const OwnerBookings = lazy(() => import('../pages/owner/OwnerBookings.jsx'))
const OwnerDashboard = lazy(() => import('../pages/owner/OwnerDashboard.jsx'))
const AdminUsers = lazy(() => import('../pages/admin/AdminUsers.jsx'))

export function AppRoutes() {
  const navigate = useNavigate()

  useEffect(() => {
    const unregister = registerAuthHandlers({
      onNavigate: (path, options) => navigate(path, options),
    })
    return unregister
  }, [navigate])

  return (
    <Suspense
      fallback={
        <div className="py-5">
          <Loading text="Đang tải trang..." />
        </div>
      }
    >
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
            <Route path="/payment/bank/:reference" element={<BankPayment />} />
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
            <Route path="/admin/users" element={<AdminUsers />} />
          </Route>

          {/* Trang không tìm thấy */}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export default AppRoutes
