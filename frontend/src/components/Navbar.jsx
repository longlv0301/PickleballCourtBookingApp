import { useEffect, useState } from 'react'
import { Badge, Button, Container, Nav, Navbar as BsNavbar } from 'react-bootstrap'
import {
  Building2,
  CalendarCheck,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  User,
  UserPlus,
  Users,
} from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { useAuth } from '../hooks/useAuth.js'
import { ROLE_DEFAULT_ROUTE, ROLE_LABELS, ROLES } from '../utils/constants.js'

function getNavItemsByRole(isAuthenticated, role) {
  if (!isAuthenticated) {
    return [{ to: '/', label: 'Trang chủ', icon: Home, end: true }]
  }

  if (role === ROLES.OWNER) {
    return [
      { to: '/owner/bookings', label: 'Booking', icon: ClipboardList, showPendingBadge: true },
      { to: '/owner/facilities', label: 'Cơ sở', icon: Building2 },
      { to: '/owner/courts', label: 'Sân', icon: MapPin },
      { to: '/owner/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/my-bookings', label: 'Lịch sử đặt sân của tôi', icon: CalendarCheck },
      { to: '/profile', label: 'Hồ sơ', icon: User },
    ]
  }

  if (role === ROLES.ADMIN) {
    return [
      { to: '/admin/users', label: 'Tài khoản', icon: Users },
      { to: '/profile', label: 'Hồ sơ', icon: User },
    ]
  }

  return [
    { to: '/', label: 'Trang chủ', icon: Home, end: true },
    { to: '/my-bookings', label: 'Lịch sử đặt sân', icon: CalendarCheck },
    { to: '/profile', label: 'Hồ sơ', icon: User },
  ]
}

export function Navbar({ pendingBookingsCount = null }) {
  const { user, role, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(false)
  const [eventPendingCount, setEventPendingCount] = useState(0)

  const resolvedPendingCount =
    typeof pendingBookingsCount === 'number' ? pendingBookingsCount : eventPendingCount

  // Lắng nghe cập nhật số booking PENDING của Owner (sẽ được phát từ trang OwnerBookings ở [FE-027])
  useEffect(() => {
    if (typeof window === 'undefined' || role !== ROLES.OWNER) return undefined

    const handlePendingUpdated = (event) => {
      const nextCount = Number(event?.detail?.count)
      if (!Number.isNaN(nextCount) && nextCount >= 0) {
        setEventPendingCount(nextCount)
      }
    }

    window.addEventListener('owner:pending-bookings-updated', handlePendingUpdated)
    return () => {
      window.removeEventListener('owner:pending-bookings-updated', handlePendingUpdated)
    }
  }, [role])

  const navItems = getNavItemsByRole(isAuthenticated, role)
  const brandTarget = isAuthenticated ? ROLE_DEFAULT_ROUTE[role] || '/' : '/'

  const closeMenu = () => setExpanded(false)

  const handleLogout = () => {
    closeMenu()
    logout()
    toast.info('Đã đăng xuất.')
    navigate('/login', { replace: true })
  }

  return (
    <BsNavbar
      bg="white"
      expand="lg"
      sticky="top"
      expanded={expanded}
      onToggle={(nextExpanded) => setExpanded(nextExpanded)}
      className="border-bottom shadow-sm"
    >
      <Container>
        <BsNavbar.Brand
          as={Link}
          to={brandTarget}
          onClick={closeMenu}
          className="d-inline-flex align-items-center gap-2 fw-bold text-primary"
        >
          <span className="d-inline-flex align-items-center justify-content-center rounded-2 bg-primary text-white p-1">
            <CalendarCheck size={20} strokeWidth={2} />
          </span>
          <span>Pickleball Booking</span>
        </BsNavbar.Brand>

        <BsNavbar.Toggle aria-controls="main-navbar-nav" aria-label="Mở menu điều hướng" />

        <BsNavbar.Collapse id="main-navbar-nav">
          <Nav className="me-auto my-2 my-lg-0 gap-lg-1">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <Nav.Link
                  key={item.to}
                  as={NavLink}
                  to={item.to}
                  end={Boolean(item.end)}
                  onClick={closeMenu}
                  className="app-nav-link d-inline-flex align-items-center gap-2 px-2 py-2 rounded-2"
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {item.showPendingBadge && resolvedPendingCount > 0 && (
                    <Badge bg="danger" pill className="ms-1">
                      {resolvedPendingCount > 99 ? '99+' : resolvedPendingCount}
                    </Badge>
                  )}
                </Nav.Link>
              )
            })}
          </Nav>

          {!isAuthenticated ? (
            <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-2 pt-2 pt-lg-0 border-top border-lg-0">
              <Button
                as={NavLink}
                to="/login"
                variant="outline-primary"
                size="sm"
                onClick={closeMenu}
                className="d-inline-flex align-items-center justify-content-center gap-1 px-3 py-2 py-lg-1"
              >
                <LogIn size={16} />
                <span>Đăng nhập</span>
              </Button>
              <Button
                as={NavLink}
                to="/register"
                variant="primary"
                size="sm"
                onClick={closeMenu}
                className="d-inline-flex align-items-center justify-content-center gap-1 px-3 py-2 py-lg-1"
              >
                <UserPlus size={16} />
                <span>Đăng ký</span>
              </Button>
            </div>
          ) : (
            <div className="d-flex flex-column flex-lg-row align-items-start align-items-lg-center gap-2 pt-2 pt-lg-0 border-top border-lg-0">
              <div className="d-flex align-items-center gap-2 me-lg-2">
                <span className="fw-medium text-dark small text-truncate" style={{ maxWidth: 180 }}>
                  {user?.fullName || user?.email}
                </span>
                {role && (
                  <Badge bg="light" text="secondary" className="border fw-normal">
                    {ROLE_LABELS[role] || role}
                  </Badge>
                )}
              </div>
              <Button
                variant="outline-danger"
                size="sm"
                onClick={handleLogout}
                className="d-inline-flex align-items-center justify-content-center gap-1 px-3 py-1"
              >
                <LogOut size={15} />
                <span>Đăng xuất</span>
              </Button>
            </div>
          )}
        </BsNavbar.Collapse>
      </Container>
    </BsNavbar>
  )
}

export default Navbar
