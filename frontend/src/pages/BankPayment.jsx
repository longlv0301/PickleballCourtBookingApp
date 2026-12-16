import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Card, Col, Container, Row, Spinner } from 'react-bootstrap'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { bankPaymentApi } from '../api/bankPaymentApi.js'
import CountdownTimer from '../components/CountdownTimer.jsx'
import Loading from '../components/Loading.jsx'
import { getErrorMessage } from '../utils/errorHelper.js'
import { formatCurrency } from '../utils/formatCurrency.js'

export default function BankPayment() {
  const { reference } = useParams()
  const navigate = useNavigate()
  const [checkout, setCheckout] = useState(null)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [qrFailed, setQrFailed] = useState(false)
  const [expired, setExpired] = useState(false)
  const busy = useRef(false)
  const hasCheckout = Boolean(checkout)
  const terminal = checkout && (checkout.bookingStatus !== 'PENDING' || checkout.reviewRequired)

  useEffect(() => {
    const controller = new AbortController()
    bankPaymentApi.getCheckout(reference, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setCheckout(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, 'Không thể tải thông tin chuyển khoản.'))
      })
    return () => controller.abort()
  }, [reference])

  const refresh = useCallback(async (signal) => {
    if (busy.current) return
    busy.current = true
    setRefreshing(true)
    try {
      const data = await bankPaymentApi.synchronize(reference, { signal })
      if (!signal?.aborted) {
        setCheckout(data)
        setError('')
      }
    } catch (err) {
      if (!signal?.aborted) setError(getErrorMessage(err, 'Chưa kiểm tra được tiền vào. Hệ thống sẽ thử lại.'))
    } finally {
      busy.current = false
      if (!signal?.aborted) setRefreshing(false)
    }
  }, [reference])

  useEffect(() => {
    if (!hasCheckout || terminal || expired) return undefined
    const controller = new AbortController()
    const timer = setInterval(() => refresh(controller.signal), 15000)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [hasCheckout, terminal, expired, refresh])

  useEffect(() => {
    if (checkout?.bookingStatus === 'APPROVED' && !checkout.reviewRequired) {
      navigate(`/payment/result?bookingId=${checkout.bookingId}`, { replace: true })
    }
  }, [checkout, navigate])

  if (!checkout) {
    return <Container className="py-5" style={{ maxWidth: 780 }}>
      {error ? <Alert variant="danger">{error}</Alert> : <Loading text="Đang tải thông tin chuyển khoản..." />}
      {error && <Button as={Link} to="/my-bookings" variant="outline-primary">Xem lịch sử đặt sân</Button>}
    </Container>
  }

  const payable = checkout.bookingStatus === 'PENDING' && !checkout.reviewRequired && !expired
  return <Container className="py-4 py-md-5" style={{ maxWidth: 900 }}>
    <Card className="border-0 shadow-sm">
      <Card.Body className="p-4 p-md-5">
        <h1 className="h3 mb-2">Chuyển khoản ngân hàng MB</h1>
        <p className="text-secondary mb-4">Đơn đặt sân #{checkout.bookingId} · Thanh toán bằng VietQR</p>
        {checkout.reviewRequired ? <Alert variant="warning">
          Giao dịch cần đối soát do sai số tiền, chuyển muộn hoặc chuyển lặp. Không chuyển thêm tiền.
          Vui lòng liên hệ chủ sân và cung cấp mã đơn #{checkout.bookingId}.
        </Alert> : !payable ? <Alert variant="warning">
          Đơn đã hết thời gian giữ chỗ hoặc không còn chờ thanh toán. Không chuyển tiền theo mã QR này.
          Nếu đã chuyển khoản, vui lòng kiểm tra tiền vào hoặc liên hệ chủ sân để đối soát.
        </Alert> : <Alert variant="info" className="small">
          Quét mã bằng ứng dụng ngân hàng. Giữ nguyên số tiền và nội dung chuyển khoản để hệ thống tự động xác nhận.
        </Alert>}
        <Row className="g-4 align-items-center">
          {payable && checkout.qrUrl && <Col md={5} className="text-center">
            {qrFailed ? <Alert variant="secondary">Chưa tải được mã QR. Bạn có thể chuyển khoản theo thông tin bên cạnh.</Alert>
              : <img src={checkout.qrUrl} alt="Mã VietQR chuyển khoản MB cho đơn đặt sân" className="img-fluid border rounded-3 p-2"
                style={{ maxWidth: 300 }} referrerPolicy="no-referrer" onError={() => setQrFailed(true)} />}
          </Col>}
          <Col>
            <dl className="mb-0">
              <dt className="small text-secondary">Ngân hàng</dt><dd>MB — Ngân hàng Quân Đội</dd>
              <dt className="small text-secondary">Số tài khoản nhận</dt><dd className="fw-semibold fs-5 text-break">{checkout.accountNumber}</dd>
              <dt className="small text-secondary">Chủ tài khoản</dt><dd>{checkout.accountName}</dd>
              <dt className="small text-secondary">Số tiền cần chuyển</dt><dd className="fs-4 fw-bold text-primary">{formatCurrency(checkout.amount)}</dd>
              <dt className="small text-secondary">Nội dung chuyển khoản</dt><dd className="font-monospace text-break fw-semibold">{checkout.reference}</dd>
            </dl>
          </Col>
        </Row>
        {payable && checkout.expiresAt && <div className="border-top mt-4 pt-3 d-flex flex-wrap justify-content-between gap-2">
          <span>Thời gian giữ chỗ còn lại</span>
          <CountdownTimer expiresAt={checkout.expiresAt} prefix="Còn " onExpire={() => setExpired(true)} />
        </div>}
        <p className="small text-secondary mt-3 mb-0">Trước khi xác nhận trong ứng dụng ngân hàng, kiểm tra đúng chủ tài khoản, số tiền và nội dung. Nếu đã chuyển tiền, không chuyển lại trong lúc chờ xác nhận.</p>
        {error && <Alert variant="warning" className="mt-3 mb-0">{error}</Alert>}
        <div className="d-flex flex-wrap gap-2 mt-4">
          <Button onClick={() => refresh()} disabled={refreshing}>
            {refreshing && <Spinner animation="border" size="sm" className="me-2" />}
            {refreshing ? 'Đang kiểm tra tiền vào...' : 'Kiểm tra tiền vào'}
          </Button>
          <Button as={Link} to="/my-bookings" variant="outline-secondary">Lịch sử đặt sân</Button>
        </div>
        {payable && <p className="small text-secondary mt-3 mb-0" role="status">Đang chờ chuyển khoản. Hệ thống tự kiểm tra tiền vào; bạn có thể giữ trang này mở.</p>}
      </Card.Body>
    </Card>
  </Container>
}
