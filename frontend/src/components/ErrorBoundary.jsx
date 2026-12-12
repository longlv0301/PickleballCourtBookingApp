import { Component } from 'react'
import { Button, Card, Container } from 'react-bootstrap'
import { AlertTriangle, Home, RotateCcw } from 'lucide-react'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught an error:', error, errorInfo)
    }
  }

  handleReload = () => {
    window.location.reload()
  }

  handleGoHome = () => {
    this.setState({ hasError: false })
    window.location.assign('/')
  }

  render() {
    if (this.state.hasError) {
      return (
        <Container className="py-5">
          <Card className="border-0 shadow-sm mx-auto text-center" style={{ maxWidth: 520 }}>
            <Card.Body className="p-4 p-md-5">
              <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-danger-subtle text-danger p-3 mb-3">
                <AlertTriangle size={32} strokeWidth={1.75} />
              </div>
              <h1 className="h4 fw-bold mb-2">Đã xảy ra sự cố hiển thị</h1>
              <p className="text-muted small mb-4">
                Ứng dụng gặp lỗi ngoài dự kiến khi hiển thị trang này. Bạn có thể tải lại trang
                hoặc quay về trang chủ để tiếp tục.
              </p>
              <div className="d-flex flex-wrap justify-content-center gap-2">
                <Button
                  variant="primary"
                  onClick={this.handleReload}
                  className="d-inline-flex align-items-center gap-2"
                >
                  <RotateCcw size={16} />
                  <span>Tải lại trang</span>
                </Button>
                <Button
                  variant="outline-secondary"
                  onClick={this.handleGoHome}
                  className="d-inline-flex align-items-center gap-2"
                >
                  <Home size={16} />
                  <span>Về trang chủ</span>
                </Button>
              </div>
            </Card.Body>
          </Card>
        </Container>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
