import { Alert, Button, Col, Modal, Row } from 'react-bootstrap'
import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Phone,
  Receipt,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import bookingApi from '../api/bookingApi.js'
import ErrorMessage from './ErrorMessage.jsx'
import Loading from './Loading.jsx'
import StatusBadge from './StatusBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { BOOKING_STATUS } from '../utils/constants.js'
import { formatCurrency } from '../utils/formatCurrency.js'
import { formatDate, formatDateTime, formatTimeRange } from '../utils/formatDate.js'

function getDecisionNoteTitle(status) {
  if (status === BOOKING_STATUS.REJECTED) return 'Lý do từ chối từ chủ sân'
  if (status === BOOKING_STATUS.CANCELLED) return 'Lý do hủy từ chủ sân'
  return 'Ghi chú từ chủ sân'
}

export function BookingDetailModal({
  show,
  bookingId,
  onClose,
  onRequestCancel,
}) {
  const {
    data: booking,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) => bookingApi.getBookingById(bookingId, { signal }),
    [bookingId, show],
    { enabled: Boolean(show && bookingId) },
  )

  const handleClose = () => {
    if (typeof onClose === 'function') {
      onClose()
    }
  }

  const handleCancelClick = () => {
    if (booking && typeof onRequestCancel === 'function') {
      onRequestCancel(booking)
    }
  }

  const fullAddress = [booking?.address, booking?.district, booking?.city]
    .filter(Boolean)
    .join(', ')

  const facilityPhone = booking?.facilityPhone || booking?.phone || ''

  return (
    <Modal show={show} onHide={handleClose} centered size="lg">
      <Modal.Header closeButton>
        <Modal.Title as="h5" className="d-flex align-items-center gap-2 flex-wrap">
          <span>Chi tiết đơn đặt sân</span>
          {booking?.id && <span className="text-muted fw-normal fs-6">#{booking.id}</span>}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {loading ? (
          <div className="py-4">
            <Loading text="Đang tải chi tiết đơn đặt sân..." />
          </div>
        ) : error ? (
          <ErrorMessage
            error={error}
            title="Không thể tải chi tiết đơn đặt sân"
            onRetry={refetch}
          />
        ) : !booking ? (
          <p className="text-muted text-center py-3 mb-0">Không có dữ liệu đơn đặt sân.</p>
        ) : (
          <div className="d-flex flex-column gap-3">
            {/* Trạng thái & tổng tiền */}
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 p-3 bg-light rounded-3">
              <div className="d-flex align-items-center gap-2">
                <span className="small text-secondary">Trạng thái:</span>
                <StatusBadge booking={booking} />
              </div>

              <div className="d-flex align-items-center gap-2">
                <Receipt size={17} className="text-primary" />
                <span className="small text-secondary">Tổng tiền:</span>
                <span className="fs-5 fw-bold text-primary">
                  {formatCurrency(booking.totalPrice)}
                </span>
              </div>
            </div>

            {/* Lý do từ chối / hủy bởi Owner nếu có */}
            {booking.decisionNote && (
              <Alert
                variant={booking.status === BOOKING_STATUS.REJECTED ? 'danger' : 'warning'}
                className="mb-0 d-flex align-items-start gap-2"
              >
                <AlertTriangle size={18} className="flex-shrink-0 mt-1" />
                <div>
                  <div className="fw-semibold small">{getDecisionNoteTitle(booking.status)}</div>
                  <div className="small mb-0" style={{ whiteSpace: 'pre-line' }}>
                    {booking.decisionNote}
                  </div>
                </div>
              </Alert>
            )}

            {/* Thông tin sân & cơ sở */}
            <div className="border rounded-3 p-3">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <h6 className="fw-bold mb-0">{booking.courtName || 'Không rõ tên sân'}</h6>
                {booking.courtId && (
                  <Button
                    as={Link}
                    to={`/courts/${booking.courtId}`}
                    variant="outline-primary"
                    size="sm"
                    onClick={handleClose}
                    className="d-inline-flex align-items-center gap-1"
                  >
                    <span>Xem sân</span>
                    <ExternalLink size={13} />
                  </Button>
                )}
              </div>

              <div className="d-flex flex-column gap-2 small text-secondary">
                {booking.facilityName && (
                  <div className="d-flex align-items-center gap-2">
                    <Building2 size={15} className="text-primary flex-shrink-0" />
                    <span className="fw-medium text-dark">{booking.facilityName}</span>
                  </div>
                )}

                {fullAddress && (
                  <div className="d-flex align-items-start gap-2">
                    <MapPin size={15} className="text-danger flex-shrink-0 mt-1" />
                    <span>{fullAddress}</span>
                  </div>
                )}

                {facilityPhone && (
                  <div className="d-flex align-items-center gap-2">
                    <Phone size={15} className="text-success flex-shrink-0" />
                    <a
                      href={`tel:${facilityPhone}`}
                      className="text-decoration-none text-dark fw-medium"
                    >
                      {facilityPhone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Ngày & khung giờ */}
            <Row className="g-2">
              <Col sm={6}>
                <div className="border rounded-3 p-3 h-100">
                  <div className="small text-muted mb-1 d-flex align-items-center gap-1">
                    <Calendar size={14} className="text-primary" />
                    <span>Ngày chơi</span>
                  </div>
                  <div className="fw-semibold">{formatDate(booking.bookingDate)}</div>
                </div>
              </Col>

              <Col sm={6}>
                <div className="border rounded-3 p-3 h-100">
                  <div className="small text-muted mb-1 d-flex align-items-center gap-1">
                    <Clock size={14} className="text-primary" />
                    <span>Khung giờ</span>
                  </div>
                  <div className="fw-semibold">
                    {formatTimeRange(booking.startTime, booking.endTime)}
                  </div>
                </div>
              </Col>
            </Row>

            {/* Ghi chú người đặt */}
            <div className="border rounded-3 p-3">
              <div className="small text-muted mb-1 d-flex align-items-center gap-1">
                <FileText size={14} className="text-secondary" />
                <span>Ghi chú của bạn</span>
              </div>
              <div className="small text-dark" style={{ whiteSpace: 'pre-line' }}>
                {booking.note || <span className="text-muted fst-italic">Không có ghi chú</span>}
              </div>
            </div>

            {/* Thời gian tạo */}
            {booking.createdAt && (
              <div className="text-muted small text-end">
                Đặt lúc: {formatDateTime(booking.createdAt)}
              </div>
            )}
          </div>
        )}
      </Modal.Body>

      <Modal.Footer className="d-flex justify-content-between">
        <div>
          {!loading && !error && booking?.canCancel === true && typeof onRequestCancel === 'function' && (
            <Button
              variant="outline-danger"
              onClick={handleCancelClick}
              className="d-inline-flex align-items-center gap-1"
            >
              <XCircle size={16} />
              <span>Hủy đặt sân</span>
            </Button>
          )}
        </div>

        <Button variant="secondary" onClick={handleClose}>
          Đóng
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default BookingDetailModal
