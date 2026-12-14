import { useEffect, useState } from 'react'
import { Alert, Button, Card, Container, Spinner } from 'react-bootstrap'
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  Home,
  RefreshCw,
  SearchX,
  XCircle,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import bookingApi from '../api/bookingApi.js'
import CountdownTimer from '../components/CountdownTimer.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import BookingPriceBreakdown from '../components/BookingPriceBreakdown.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { BOOKING_STATUS, ERROR_CODES } from '../utils/constants.js'
import { extractApiError, getErrorMessage } from '../utils/errorHelper.js'
import { formatCurrency } from '../utils/formatCurrency.js'
import { formatDate, formatDateTime, formatTimeRange } from '../utils/formatDate.js'

const MAX_WEBHOOK_RETRIES = 10
const WEBHOOK_RETRY_DELAY_MS = 2000

export function PaymentResult() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [retryCount, setRetryCount] = useState(0)
  const [retryingPay, setRetryingPay] = useState(false)

  // VNPAY transaction references are mapped to booking IDs by the backend return endpoint.
  const bookingId = searchParams.get('bookingId') || searchParams.get('orderId') || ''
  const returnError = searchParams.get('error')

  const gatewayCode =
    searchParams.get('resultCode') ?? searchParams.get('vnp_ResponseCode') ?? ''

  const gatewayReportedSuccess =
    gatewayCode === '00' ||
    gatewayCode === '0' ||
    String(searchParams.get('status') || '').toUpperCase() === 'SUCCESS'

  const {
    data: booking,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) => bookingApi.getBookingById(bookingId, { signal }),
    [bookingId],
    { enabled: Boolean(bookingId) },
  )

  const shouldPollWebhook =
    Boolean(bookingId) &&
    !loading &&
    !error &&
    gatewayReportedSuccess &&
    booking?.status === BOOKING_STATUS.PENDING &&
    retryCount < MAX_WEBHOOK_RETRIES

  // Chỉ dùng trạng thái booking từ backend để kết luận thanh toán thành công.
  useEffect(() => {
    if (!shouldPollWebhook) return undefined

    const timerId = setTimeout(() => {
      setRetryCount((prev) => prev + 1)
      refetch()
    }, WEBHOOK_RETRY_DELAY_MS)

    return () => clearTimeout(timerId)
  }, [shouldPollWebhook, refetch])

  const handleRetryPayment = async () => {
    if (!booking?.id || retryingPay) return
    setRetryingPay(true)
    try {
      const result = await bookingApi.payBooking(booking.id)
      if (result?.paymentUrl) {
        window.location.assign(result.paymentUrl)
        return
      }
      toast.error('Không nhận được liên kết thanh toán từ hệ thống. Vui lòng thử lại.')
    } catch (err) {
      const { status: errStatus, code } = extractApiError(err)
      const message = getErrorMessage(err, 'Không thể khởi tạo lại thanh toán. Vui lòng thử lại.')
      toast.error(message)
      if (
        errStatus === 409 ||
        code === ERROR_CODES.BOOKING_EXPIRED ||
        code === ERROR_CODES.INVALID_BOOKING_STATE
      ) {
        refetch()
      }
    } finally {
      setRetryingPay(false)
    }
  }

  if (!bookingId) {
    return (
      <Container className="py-5">
        <Card className="border-0 shadow-sm mx-auto" style={{ maxWidth: 620 }}>
          <Card.Body className="py-5">
            <EmptyState
              icon={SearchX}
              title={returnError ? 'Không xác thực được kết quả thanh toán' : 'Không tìm thấy thông tin giao dịch'}
              description={returnError
                ? 'Kết quả chuyển về không hợp lệ. Vui lòng kiểm tra trạng thái đơn trong lịch sử đặt sân; không thanh toán lại nếu tài khoản đã bị trừ tiền.'
                : 'Đường dẫn kết quả thanh toán thiếu mã đơn đặt sân. Vui lòng kiểm tra trạng thái đơn trong lịch sử đặt sân của bạn.'}
              actionLabel="Xem lịch sử đặt sân"
              onAction={() => navigate('/my-bookings')}
            />
          </Card.Body>
        </Card>
      </Container>
    )
  }

  if (loading || shouldPollWebhook) {
    return (
      <Container className="py-5">
        <Card className="border-0 shadow-sm mx-auto" style={{ maxWidth: 620 }}>
          <Card.Body className="py-5 text-center">
            <Loading
              text={
                shouldPollWebhook
                  ? `Đang đồng bộ kết quả thanh toán với hệ thống (${retryCount + 1}/${MAX_WEBHOOK_RETRIES})...`
                  : 'Đang kiểm tra trạng thái đơn đặt sân...'
              }
            />
          </Card.Body>
        </Card>
      </Container>
    )
  }

  if (error) {
    return (
      <Container className="py-5">
        <div className="mx-auto d-flex flex-column gap-3" style={{ maxWidth: 620 }}>
          <ErrorMessage
            error={error}
            title="Không thể kiểm tra kết quả thanh toán"
            onRetry={refetch}
          />
          <div className="d-flex justify-content-center gap-2">
            <Button as={Link} to="/my-bookings" variant="primary" size="sm">
              Xem lịch sử đặt sân
            </Button>
            <Button as={Link} to="/" variant="outline-secondary" size="sm">
              Về trang chủ
            </Button>
          </div>
        </div>
      </Container>
    )
  }

  if (!booking) {
    return (
      <Container className="py-5">
        <Card className="border-0 shadow-sm mx-auto" style={{ maxWidth: 620 }}>
          <Card.Body className="py-5">
            <EmptyState
              icon={SearchX}
              title="Không tìm thấy đơn đặt sân"
              description="Đơn đặt sân không tồn tại hoặc không thuộc tài khoản của bạn."
              actionLabel="Xem lịch sử đặt sân"
              onAction={() => navigate('/my-bookings')}
            />
          </Card.Body>
        </Card>
      </Container>
    )
  }

  const isApproved = booking.status === BOOKING_STATUS.APPROVED
  const isPending = booking.status === BOOKING_STATUS.PENDING
  const isExpired = booking.status === BOOKING_STATUS.EXPIRED

  return (
    <Container className="py-5">
      <Card className="border-0 shadow-sm mx-auto overflow-hidden" style={{ maxWidth: 640 }}>
        <Card.Body className="p-4 p-md-5">
          {/* Header trạng thái */}
          <div className="text-center mb-4">
            {isApproved ? (
              <>
                <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-success-subtle text-success p-3 mb-3">
                  <CheckCircle2 size={42} />
                </div>
                <h1 className="h4 fw-bold text-success mb-2">Thanh toán thành công!</h1>
                <p className="text-secondary small mb-0">
                  Đơn đặt sân <strong>#{booking.id}</strong> đã được hệ thống tự động xác nhận.
                </p>
              </>
            ) : isPending ? (
              <>
                <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-warning-subtle text-warning-emphasis p-3 mb-3">
                  <AlertCircle size={42} />
                </div>
                <h1 className="h4 fw-bold text-dark mb-2">
                  {gatewayReportedSuccess
                    ? 'Đang chờ xác nhận từ cổng thanh toán'
                    : 'Thanh toán chưa hoàn tất'}
                </h1>
                <p className="text-secondary small mb-0">
                  {gatewayReportedSuccess
                    ? 'Hệ thống chưa nhận được xác nhận cuối cùng từ cổng thanh toán. Bạn có thể bấm kiểm tra lại sau vài giây.'
                    : 'Giao dịch đã bị hủy hoặc chưa thành công trên cổng thanh toán. Đơn của bạn vẫn được giữ chỗ cho đến khi hết hạn.'}
                </p>
              </>
            ) : (
              <>
                <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-danger-subtle text-danger p-3 mb-3">
                  <XCircle size={42} />
                </div>
                <h1 className="h4 fw-bold text-danger mb-2">
                  {isExpired ? 'Đơn đặt sân đã hết hạn thanh toán' : 'Đơn đặt sân đã bị hủy'}
                </h1>
                <p className="text-secondary small mb-0">
                  {isExpired
                    ? 'Đơn đặt sân đã quá thời hạn giữ chỗ 10 phút nên khung giờ đã được giải phóng.'
                    : 'Đơn đặt sân này đã bị hủy và không thể tiếp tục thanh toán.'}
                </p>
              </>
            )}
          </div>

          {booking.paymentReviewRequired && (
            <Alert variant="warning" className="small">
              Có giao dịch cần đối soát do thanh toán đến sau khi đơn đã hết hạn, đã hủy hoặc đã được thanh toán.
              Vui lòng liên hệ hỗ trợ và cung cấp mã đơn #{booking.id}. Không thanh toán thêm cho đơn này.
            </Alert>
          )}

          {/* Đồng hồ đếm ngược nếu vẫn PENDING */}
          {isPending && booking.expiresAt && (
            <Alert
              variant="warning"
              className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-2 px-3 mb-4 small"
            >
              <span>Thời gian giữ chỗ còn lại:</span>
              <CountdownTimer
                expiresAt={booking.expiresAt}
                onExpire={refetch}
                prefix="Còn "
              />
            </Alert>
          )}

          {/* Tóm tắt thông tin đơn đặt sân */}
          <div className="border rounded-3 p-3 p-md-4 bg-light mb-4 small">
            <div className="d-flex justify-content-between align-items-center pb-2 mb-2 border-bottom">
              <span className="text-secondary">Trạng thái đơn</span>
              <StatusBadge booking={booking} />
            </div>

            <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
              <span className="text-secondary">Sân</span>
              <strong className="text-dark text-end">{booking.courtName}</strong>
            </div>

            {booking.facilityName && (
              <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                <span className="text-secondary d-inline-flex align-items-center gap-1">
                  <Building2 size={14} />
                  <span>Cơ sở</span>
                </span>
                <span className="text-dark text-end">{booking.facilityName}</span>
              </div>
            )}

            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-secondary d-inline-flex align-items-center gap-1">
                <Calendar size={14} />
                <span>Ngày chơi</span>
              </span>
              <strong className="text-dark">{formatDate(booking.bookingDate)}</strong>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-secondary d-inline-flex align-items-center gap-1">
                <Clock size={14} />
                <span>Khung giờ</span>
              </span>
              <strong className="text-dark">
                {formatTimeRange(booking.startTime, booking.endTime)}
              </strong>
            </div>

            <div className="border-top pt-2 mt-2"><BookingPriceBreakdown booking={booking} showTotal={false} /></div>
            <div className="d-flex justify-content-between align-items-center pt-2 mt-2 border-top">
              <span className="text-secondary fw-medium">Tổng thanh toán</span>
              <strong className="fs-5 text-primary">{formatCurrency(booking.totalPrice)}</strong>
            </div>

            {booking.paymentRef && (
              <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                <span className="text-secondary">Mã giao dịch</span>
                <code className="fw-semibold">{booking.paymentRef}</code>
              </div>
            )}

            {booking.paidAt && (
              <div className="d-flex justify-content-between align-items-center mt-1">
                <span className="text-secondary">Thời điểm thanh toán</span>
                <span className="text-dark">{formatDateTime(booking.paidAt)}</span>
              </div>
            )}
          </div>

          {/* Nút hành động */}
          <div className="d-flex flex-wrap justify-content-center gap-2">
            {isPending && booking.canPay === true && (
              <Button
                type="button"
                variant="success"
                disabled={retryingPay}
                onClick={handleRetryPayment}
                className="d-inline-flex align-items-center gap-2 px-3"
              >
                {retryingPay ? (
                  <>
                    <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                    <span>Đang chuyển...</span>
                  </>
                ) : (
                  <>
                    <CreditCard size={16} />
                    <span>Thử thanh toán lại</span>
                  </>
                )}
              </Button>
            )}

            {isPending && (
              <Button
                type="button"
                variant="outline-primary"
                onClick={refetch}
                className="d-inline-flex align-items-center gap-1"
              >
                <RefreshCw size={15} />
                <span>Kiểm tra lại trạng thái</span>
              </Button>
            )}

            {!isApproved && !isPending && booking.courtId && (
              <Button
                as={Link}
                to={`/courts/${booking.courtId}`}
                variant="primary"
                className="d-inline-flex align-items-center gap-1"
              >
                <Calendar size={15} />
                <span>Đặt lại sân</span>
              </Button>
            )}

            <Button
              as={Link}
              to="/my-bookings"
              variant={isApproved ? 'primary' : 'outline-secondary'}
              className="d-inline-flex align-items-center gap-2 px-3"
            >
              <History size={16} />
              <span>Xem lịch sử đặt sân</span>
            </Button>

            <Button
              as={Link}
              to="/"
              variant="outline-secondary"
              className="d-inline-flex align-items-center gap-1"
            >
              <Home size={15} />
              <span>Trang chủ</span>
            </Button>
          </div>
        </Card.Body>
      </Card>
    </Container>
  )
}

export default PaymentResult
