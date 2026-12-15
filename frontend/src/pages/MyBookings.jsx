import { useCallback, useMemo, useState } from 'react'
import { Alert, Button, Card, Col, Container, Form, Nav, Row, Spinner, Table } from 'react-bootstrap'
import DatePicker from 'react-datepicker'
import {
  Building2,
  Calendar,
  CalendarCheck,
  CalendarX2,
  Clock,
  CreditCard,
  Eye,
  MapPin,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import bookingApi from '../api/bookingApi.js'
import BookingDetailModal from '../components/BookingDetailModal.jsx'
import ConfirmModal from '../components/ConfirmModal.jsx'
import CountdownTimer from '../components/CountdownTimer.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PaginationBar from '../components/PaginationBar.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import {
  BOOKING_STATUS,
  DEFAULT_TABLE_PAGE_SIZE,
  ERROR_CODES,
  MAX_DATE_RANGE_DAYS,
} from '../utils/constants.js'
import { extractApiError, getErrorMessage } from '../utils/errorHelper.js'
import { formatCurrency } from '../utils/formatCurrency.js'
import {
  formatDate,
  formatTimeRange,
  parseApiDate,
  toApiDate,
} from '../utils/formatDate.js'

const PAGE_SIZE = DEFAULT_TABLE_PAGE_SIZE
const DEFAULT_SORT = 'bookingDate,desc'

const STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: BOOKING_STATUS.PENDING, label: 'Chờ thanh toán' },
  { value: BOOKING_STATUS.APPROVED, label: 'Đã xác nhận' },
  { value: BOOKING_STATUS.COMPLETED, label: 'Đã hoàn thành' },
  { value: BOOKING_STATUS.CANCELLED, label: 'Đã hủy' },
  { value: BOOKING_STATUS.EXPIRED, label: 'Hết hạn' },
]

const ALLOWED_STATUS_VALUES = new Set(STATUS_TABS.map((tab) => tab.value))

const SORT_OPTIONS = [
  { value: 'bookingDate,desc', label: 'Mới nhất trước' },
  { value: 'bookingDate,asc', label: 'Cũ nhất trước' },
]

const ALLOWED_SORT_VALUES = new Set(SORT_OPTIONS.map((opt) => opt.value))

function parsePageParam(raw) {
  const num = Number(raw)
  return Number.isInteger(num) && num >= 0 ? num : 0
}

function validateDateRange(fromDateStr, toDateStr) {
  if (!fromDateStr || !toDateStr) return ''

  const from = parseApiDate(fromDateStr)
  const to = parseApiDate(toDateStr)
  if (!from || !to) return ''

  if (from.getTime() > to.getTime()) {
    return 'Ngày bắt đầu không được sau ngày kết thúc.'
  }

  const diffDays = Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays > MAX_DATE_RANGE_DAYS) {
    return `Khoảng thời gian lọc tối đa ${MAX_DATE_RANGE_DAYS} ngày.`
  }

  return ''
}

export function MyBookings() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedBookingId, setSelectedBookingId] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [payingBookingId, setPayingBookingId] = useState(null)

  const rawStatus = searchParams.get('status') || ''
  const status = ALLOWED_STATUS_VALUES.has(rawStatus) ? rawStatus : ''
  const fromDate = searchParams.get('fromDate') || ''
  const toDate = searchParams.get('toDate') || ''
  const rawSort = searchParams.get('sort') || DEFAULT_SORT
  const sort = ALLOWED_SORT_VALUES.has(rawSort) ? rawSort : DEFAULT_SORT
  const page = parsePageParam(searchParams.get('page'))

  const dateRangeError = useMemo(
    () => validateDateRange(fromDate, toDate),
    [fromDate, toDate],
  )

  const updateParams = useCallback(
    (updates, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams)

      Object.entries(updates).forEach(([key, value]) => {
        const strValue = value === undefined || value === null ? '' : String(value).trim()
        if (
          !strValue ||
          (key === 'sort' && strValue === DEFAULT_SORT) ||
          (key === 'page' && strValue === '0')
        ) {
          next.delete(key)
        } else {
          next.set(key, strValue)
        }
      })

      if (resetPage) {
        next.delete('page')
      }

      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  const {
    data: bookingsPage,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) =>
      bookingApi.getMyBookings(
        {
          status,
          fromDate,
          toDate,
          sort,
          page,
          size: PAGE_SIZE,
        },
        { signal },
      ),
    [status, fromDate, toDate, sort, page],
    { enabled: !dateRangeError },
  )

  const bookings = Array.isArray(bookingsPage?.content) ? bookingsPage.content : []
  const totalPages = bookingsPage?.totalPages ?? 0
  const totalElements = bookingsPage?.totalElements ?? 0
  const currentPage = bookingsPage?.page ?? page

  const hasActiveFilters = Boolean(status || fromDate || toDate || sort !== DEFAULT_SORT)

  const fromDateObj = useMemo(() => parseApiDate(fromDate), [fromDate])
  const toDateObj = useMemo(() => parseApiDate(toDate), [toDate])

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const handleOpenDetail = (bookingId) => {
    setSelectedBookingId(bookingId)
  }

  const handleCloseDetail = () => {
    setSelectedBookingId(null)
  }

  const handleRequestCancel = (booking) => {
    setSelectedBookingId(null)
    setCancelTarget(booking)
  }

  const handleCloseCancelModal = () => {
    if (cancelling) return
    setCancelTarget(null)
  }

  const handleBookingExpire = useCallback(() => {
    refetch()
  }, [refetch])

  const handlePayBooking = async (booking) => {
    if (!booking?.id || payingBookingId !== null) return

    setPayingBookingId(booking.id)
    try {
      const result = await bookingApi.payBooking(booking.id)
      if (result?.paymentUrl) {
        window.location.assign(result.paymentUrl)
        return
      }
      toast.error('Không nhận được liên kết thanh toán từ hệ thống. Vui lòng thử lại.')
    } catch (err) {
      const { status: errStatus, code } = extractApiError(err)
      const message = getErrorMessage(err, 'Không thể khởi tạo thanh toán. Vui lòng thử lại.')
      toast.error(message)

      if (
        errStatus === 409 ||
        code === ERROR_CODES.BOOKING_EXPIRED ||
        code === ERROR_CODES.INVALID_BOOKING_STATE
      ) {
        setSelectedBookingId(null)
        refetch()
      }
    } finally {
      setPayingBookingId(null)
    }
  }

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelling) return

    setCancelling(true)
    try {
      await bookingApi.cancelBooking(cancelTarget.id)
      toast.success('Đã hủy đơn đặt sân thành công.')
      setCancelTarget(null)
      refetch()
    } catch (err) {
      const { status: errStatus, code } = extractApiError(err)
      const message = getErrorMessage(err, 'Không thể hủy đơn đặt sân. Vui lòng thử lại.')
      toast.error(message)

      if (
        errStatus === 409 ||
        code === ERROR_CODES.BOOKING_EXPIRED ||
        code === ERROR_CODES.INVALID_BOOKING_STATE
      ) {
        setCancelTarget(null)
        refetch()
      }
    } finally {
      setCancelling(false)
    }
  }

  return (
    <Container className="py-4">
      {/* Tiêu đề trang */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1 d-flex align-items-center gap-2">
            <CalendarCheck size={26} className="text-primary" />
            <span>Lịch sử đặt sân của tôi</span>
          </h1>
          <p className="text-muted small mb-0">
            Theo dõi trạng thái các đơn đặt sân và lịch sử chơi của bạn
          </p>
        </div>

        <Button
          as={Link}
          to="/"
          variant="primary"
          size="sm"
          className="d-inline-flex align-items-center gap-1 px-3 py-2"
        >
          <Plus size={16} />
          <span>Đặt sân mới</span>
        </Button>
      </div>

      {/* Bộ lọc trạng thái & khoảng ngày */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body className="p-3 p-md-4">
          {/* Tab trạng thái */}
          <Nav
            variant="pills"
            className="gap-1 mb-3 flex-wrap"
            activeKey={status}
            onSelect={(selectedStatus) => updateParams({ status: selectedStatus || '' })}
          >
            {STATUS_TABS.map((tab) => (
              <Nav.Item key={tab.value || 'ALL'}>
                <Nav.Link eventKey={tab.value} className="py-1 px-3 small">
                  {tab.label}
                </Nav.Link>
              </Nav.Item>
            ))}
          </Nav>

          {/* Lọc khoảng ngày & sắp xếp */}
          <Row className="g-2 align-items-end">
            <Col xs={12} sm={6} md={4} lg={3}>
              <Form.Group controlId="my-bookings-fromDate">
                <Form.Label className="small fw-medium text-secondary mb-1">Từ ngày</Form.Label>
                <DatePicker
                  id="my-bookings-fromDate"
                  selected={fromDateObj}
                  onChange={(date) => updateParams({ fromDate: date ? toApiDate(date) : '' })}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="dd/MM/yyyy"
                  isClearable
                  className={`form-control form-control-sm ${dateRangeError ? 'is-invalid' : ''}`}
                />
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} md={4} lg={3}>
              <Form.Group controlId="my-bookings-toDate">
                <Form.Label className="small fw-medium text-secondary mb-1">Đến ngày</Form.Label>
                <DatePicker
                  id="my-bookings-toDate"
                  selected={toDateObj}
                  onChange={(date) => updateParams({ toDate: date ? toApiDate(date) : '' })}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="dd/MM/yyyy"
                  isClearable
                  className={`form-control form-control-sm ${dateRangeError ? 'is-invalid' : ''}`}
                />
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} md={4} lg={3}>
              <Form.Group controlId="my-bookings-sort">
                <Form.Label className="small fw-medium text-secondary mb-1">Sắp xếp</Form.Label>
                <Form.Select
                  size="sm"
                  value={sort}
                  onChange={(event) => updateParams({ sort: event.target.value })}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} md={12} lg={3} className="d-flex justify-content-lg-end">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline-secondary"
                  size="sm"
                  onClick={handleResetFilters}
                  className="d-inline-flex align-items-center gap-1"
                >
                  <RotateCcw size={14} />
                  <span>Xóa bộ lọc</span>
                </Button>
              )}
            </Col>
          </Row>

          {dateRangeError && (
            <Alert variant="warning" className="small py-2 px-3 mt-3 mb-0">
              {dateRangeError}
            </Alert>
          )}
        </Card.Body>
      </Card>

      {/* Danh sách booking */}
      {dateRangeError ? null : loading ? (
        <Card className="border-0 shadow-sm">
          <Card.Body className="py-5">
            <Loading text="Đang tải lịch sử đặt sân..." />
          </Card.Body>
        </Card>
      ) : error ? (
        <ErrorMessage
          error={error}
          title="Không thể tải lịch sử đặt sân"
          onRetry={refetch}
        />
      ) : bookings.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <Card.Body className="py-5">
            {hasActiveFilters ? (
              <EmptyState
                icon={CalendarX2}
                title="Không tìm thấy đơn đặt sân phù hợp"
                description="Không có đơn đặt sân nào khớp với trạng thái hoặc khoảng ngày bạn đã chọn."
                actionLabel="Xóa bộ lọc"
                onAction={handleResetFilters}
              />
            ) : (
              <EmptyState
                icon={CalendarCheck}
                title="Bạn chưa có lượt đặt sân nào"
                description="Hãy khám phá các sân Pickleball đang hoạt động và đặt khung giờ yêu thích ngay hôm nay."
                actionLabel="Tìm sân ngay"
                onAction={() => navigate('/')}
              />
            )}
          </Card.Body>
        </Card>
      ) : (
        <>
          <Card className="border-0 shadow-sm overflow-hidden">
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="ps-3 ps-md-4">Sân &amp; Cơ sở</th>
                    <th>Ngày chơi</th>
                    <th>Khung giờ</th>
                    <th className="text-end">Tổng tiền</th>
                    <th>Trạng thái</th>
                    <th className="text-end pe-3 pe-md-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => (
                    <tr
                      key={booking.id}
                      role="button"
                      onClick={() => handleOpenDetail(booking.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td className="ps-3 ps-md-4" style={{ minWidth: 230 }}>
                        <div className="fw-semibold text-dark">{booking.courtName}</div>
                        {booking.facilityName && (
                          <div className="small text-secondary d-flex align-items-center gap-1 mt-1">
                            <Building2 size={13} className="text-primary flex-shrink-0" />
                            <span>{booking.facilityName}</span>
                          </div>
                        )}
                        {booking.address && (
                          <div className="small text-muted d-flex align-items-center gap-1">
                            <MapPin size={13} className="flex-shrink-0" />
                            <span>{booking.address}</span>
                          </div>
                        )}
                      </td>

                      <td className="text-nowrap">
                        <span className="d-inline-flex align-items-center gap-1 small fw-medium">
                          <Calendar size={14} className="text-primary" />
                          <span>{formatDate(booking.bookingDate)}</span>
                        </span>
                      </td>

                      <td className="text-nowrap">
                        <span className="d-inline-flex align-items-center gap-1 small">
                          <Clock size={14} className="text-secondary" />
                          <span>{formatTimeRange(booking.startTime, booking.endTime)}</span>
                        </span>
                      </td>

                      <td className="text-end text-nowrap fw-semibold text-primary">
                        {formatCurrency(booking.totalPrice)}
                      </td>

                      <td style={{ minWidth: 160 }}>
                        <div className="d-flex flex-column align-items-start gap-1">
                          <StatusBadge booking={booking} />
                          {booking.status === BOOKING_STATUS.PENDING &&
                            booking.canPay === true &&
                            booking.expiresAt && (
                              <CountdownTimer
                                expiresAt={booking.expiresAt}
                                onExpire={handleBookingExpire}
                                prefix="Còn "
                              />
                            )}
                        </div>
                      </td>

                      <td
                        className="text-end text-nowrap pe-3 pe-md-4"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <div className="d-inline-flex align-items-center gap-1">
                          {booking.canPay === true && (
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              disabled={payingBookingId !== null}
                              onClick={() => handlePayBooking(booking)}
                              className="d-inline-flex align-items-center gap-1"
                            >
                              {payingBookingId === booking.id ? (
                                <Spinner
                                  animation="border"
                                  size="sm"
                                  role="status"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CreditCard size={14} />
                              )}
                              <span>Thanh toán</span>
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="outline-primary"
                            size="sm"
                            onClick={() => handleOpenDetail(booking.id)}
                            className="d-inline-flex align-items-center gap-1"
                          >
                            <Eye size={14} />
                            <span>Chi tiết</span>
                          </Button>

                          {booking.canCancel === true && (
                            <Button
                              type="button"
                              variant="outline-danger"
                              size="sm"
                              disabled={payingBookingId === booking.id}
                              onClick={() => handleRequestCancel(booking)}
                              className="d-inline-flex align-items-center gap-1"
                            >
                              <XCircle size={14} />
                              <span>Hủy</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Card>

          <PaginationBar
            page={currentPage}
            totalPages={totalPages}
            totalElements={totalElements}
            size={PAGE_SIZE}
            onPageChange={(nextPage) => updateParams({ page: nextPage }, { resetPage: false })}
          />
        </>
      )}

      {/* Modal chi tiết đơn đặt sân */}
      <BookingDetailModal
        show={Boolean(selectedBookingId)}
        bookingId={selectedBookingId}
        onClose={handleCloseDetail}
        onRequestPay={handlePayBooking}
        onRequestCancel={handleRequestCancel}
        onBookingExpired={handleBookingExpire}
        payingBookingId={payingBookingId}
      />

      {/* Modal xác nhận hủy đơn đặt sân */}
      <ConfirmModal
        show={Boolean(cancelTarget)}
        title="Xác nhận hủy đặt sân"
        message="Bạn có chắc chắn muốn hủy đơn đặt sân này không? Khung giờ sẽ được giải phóng ngay sau khi hủy."
        confirmLabel="Xác nhận hủy"
        cancelLabel="Đóng"
        confirmVariant="danger"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={handleCloseCancelModal}
      >
        {cancelTarget && (
          <div className="bg-light rounded-3 p-3 small">
            <div className="fw-semibold text-dark">{cancelTarget.courtName}</div>
            {cancelTarget.facilityName && (
              <div className="text-secondary">{cancelTarget.facilityName}</div>
            )}
            <div className="text-secondary mt-1">
              {formatDate(cancelTarget.bookingDate)} ·{' '}
              {formatTimeRange(cancelTarget.startTime, cancelTarget.endTime)}
            </div>
          </div>
        )}
      </ConfirmModal>
    </Container>
  )
}

export default MyBookings
