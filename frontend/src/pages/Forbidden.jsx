import { Button, Card, Container } from 'react-bootstrap'
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { ROLE_DEFAULT_ROUTE } from '../utils/constants.js'

export function Forbidden() {
  const navigate = useNavigate()
  const { role } = useAuth()
  const homePath = ROLE_DEFAULT_ROUTE[role] || '/'

  return (
    <Container className="py-5">
      <div className="d-flex justify-content-center">
        <Card className="border-0 shadow-sm text-center" style={{ maxWidth: 520, width: '100%' }}>
          <Card.Body className="p-4 p-md-5">
            <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-danger-subtle text-danger p-3 mb-3">
              <ShieldAlert size={40} strokeWidth={1.75} />
            </div>
            <div className="text-danger fw-bold fs-1 lh-1 mb-2">403</div>
            <h1 className="h4 fw-semibold mb-2">Không đủ quyền truy cập</h1>
            <p className="text-muted mb-4">
              Tài khoản của bạn không có quyền truy cập trang này. Vui lòng quay lại trang trước
              hoặc trở về trang chính.
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <Button
                variant="outline-secondary"
                onClick={() => navigate(-1)}
                className="d-inline-flex align-items-center gap-2"
              >
                <ArrowLeft size={16} />
                <span>Quay lại</span>
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate(homePath)}
                className="d-inline-flex align-items-center gap-2"
              >
                <Home size={16} />
                <span>Về trang chính</span>
              </Button>
            </div>
          </Card.Body>
        </Card>
      </div>
    </Container>
  )
}

export default Forbidden
