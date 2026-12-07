import { Button, Card, Container } from 'react-bootstrap'
import { ArrowLeft, FileQuestion, Home } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export function NotFound() {
  const navigate = useNavigate()

  return (
    <Container className="py-5">
      <div className="d-flex justify-content-center">
        <Card className="border-0 shadow-sm text-center" style={{ maxWidth: 520, width: '100%' }}>
          <Card.Body className="p-4 p-md-5">
            <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-light text-secondary p-3 mb-3">
              <FileQuestion size={40} strokeWidth={1.75} />
            </div>
            <div className="text-secondary fw-bold fs-1 lh-1 mb-2">404</div>
            <h1 className="h4 fw-semibold mb-2">Không tìm thấy trang</h1>
            <p className="text-muted mb-4">
              Đường dẫn bạn truy cập không tồn tại hoặc đã bị thay đổi. Vui lòng kiểm tra lại địa
              chỉ hoặc quay về trang chủ.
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
                onClick={() => navigate('/')}
                className="d-inline-flex align-items-center gap-2"
              >
                <Home size={16} />
                <span>Về trang chủ</span>
              </Button>
            </div>
          </Card.Body>
        </Card>
      </div>
    </Container>
  )
}

export default NotFound
