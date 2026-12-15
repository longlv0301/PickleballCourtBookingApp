import { Container } from 'react-bootstrap'
import { Outlet } from 'react-router-dom'
import Navbar from './Navbar.jsx'
import AIChatBox from './AIChatBox.jsx'

export function Layout({ children = null }) {
  return (
    <div className="d-flex flex-column min-vh-100 bg-light">
      <Navbar />

      <main className="flex-grow-1">{children || <Outlet />}</main>

      <footer className="app-footer bg-white border-top py-3 mt-auto">
        <Container className="d-flex flex-column flex-md-row justify-content-between align-items-center gap-2 small text-muted text-center text-md-start">
          <span>© 2026 Hệ thống Quản lý Sân Pickleball</span>
          <span>Đặt sân trực tuyến nhanh chóng · Giờ mở cửa 06:00 – 22:00</span>
        </Container>
      </footer>
      <AIChatBox />
    </div>
  )
}

export default Layout
