import { useCallback, useMemo } from 'react'
import { Alert, Button, Card, Col, Container, Form, Nav, Row, Table } from 'react-bootstrap'
import DatePicker from 'react-datepicker'
import {
  ArrowLeft,
  Building2,
  Calendar,
  CalendarX2,
  Clock,
  History,
  MapPin,
  Phone,
  RotateCcw,
  ShieldAlert,
  User,
} from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import ownerApi from '../../api/ownerApi.js'
import EmptyState from '../../components/EmptyState.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import PaginationBar from '../../components/PaginationBar.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { useFetch } from '../../hooks/useFetch.js'
import {
  BOOKING_STATUS,
  DEFAULT_TABLE_PAGE_SIZE,
  ERROR_CODES,
  MAX_DATE_RANGE_DAYS,
} from '../../utils/constants.js'
import { extractApiError, getErrorMessage } from '../../utils/errorHelper.js'
import { formatCurrency } from '../../utils/formatCurrency.js'
import {
  formatDate,
  formatTimeRange,
  parseApiDate,
  toApiDate,
} from '../../utils/formatDate.js'

const PAGE_SIZE = DEFAULT_TABLE_PAGE_SIZE
const DEFAULT_SORT = 'bookingDate,desc'

const STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: BOOKING_STATUS.PENDING, label: 'Chờ thanh toán' },
  { value: BOOKING_STATUS.APPROVED, label: 'Đã xác nhận' },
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

export function OwnerCourtBookings() {
  const { id: courtId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawStatus = searchParams.get('status') || ''
  const status = ALLOWED_STATUS_VALUES.has(rawStatus) ? rawStatus : ''
  const fromDate = searchParams.get('fromDate') || ''
  const toDate = searchParams.get('toDate') || ''
  const rawSort = searchParams.get('sort') || DEFAULT_SORT
  const sort = ALLOWED_SORT_VALUES.has(rawSort) ? rawSort : DEFAULT_SORT
  const page = parsePageParam(searchParams.get('page'))

  const dateRangeError = useMemo(() => validateDateRange(fromDate, toDate), [fromDate, toDate])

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
    data: court,
    loading: courtLoading,
    error: courtError,
    refetch: refetchCourt,
  } = useFetch(({ signal }) => ownerApi.getOwnerCourtById(courtId, { signal }), [courtId], {
    enabled: Boolean(courtId),
  })

  const {
    data: bookingsPage,
    loading: bookingsLoading,
    error: bookingsError,
    refetch: refetchBookings,
  } = useFetch(
    ({ signal }) =>
      ownerApi.getCourtBookings(
        courtId,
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
    [courtId, status, fromDate, toDate, sort, page],
    { enabled: Boolean(courtId && court && !dateRangeError) },
  )

  const bookings = Array.isArray(bookingsPage?.content) ? bookingsPage.content : []
  const currentPage = typeof bookingsPage?.page === 'number' ? bookingsPage.page : page
  const totalPages = typeof bookingsPage?.totalPages === 'number' ? bookingsPage.totalPages : 0
  const totalElements =
    typeof bookingsPage?.totalElements === 'number' ? bookingsPage.totalElements : bookings.length
  const pageSize = typeof bookingsPage?.size === 'number' ? bookingsPage.size : PAGE_SIZE

  const hasActiveFilters = Boolean(status || fromDate || toDate || sort !== DEFAULT_SORT)

  const handleResetFilters = () => {
    setSearchParams({}, { replace: true })
  }

  if (courtLoading && !court) {
    return (
      <Container className="py-4">
        <Loading text="Đang tải thông tin sân..." />
      </Container>
    )
  }

  if (courtError) {
    const parsedError = extractApiError(courtError)
    const isForbiddenOrNotFound =
      parsedError.status === 403 ||
      parsedError.status === 404 ||
      parsedError.code === ERROR_CODES.NOT_OWNER ||
      parsedError.code === ERROR_CODES.NOT_FOUND

    return (
      <Container className="py-4">
        <div className="mb-3">
          <Button
            as={Link}
            to="/owner/courts"
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-1"
          >
            <ArrowLeft size={16} />
            <span>Quay lại Quản lý sân</span>
          </Button>
        </div>

        {isForbiddenOrNotFound ? (
          <EmptyState
            icon={ShieldAlert}
            title={
              parsedError.status === 403
                ? 'Bạn không có quyền xem sân này'
                : 'Không tìm thấy sân yêu cầu'
            }
            description={getErrorMessage(
              courtError,
              'Sân không tồn tại hoặc không thuộc quyền quản lý của bạn.',
            )}
            action={
              <Button as={Link} to="/owner/courts" variant="primary">
                Quay lại danh sách sân
              </Button>
            }
          />
        ) : (
          <ErrorMessage
            error={courtError}
            title="Không thể tải thông tin sân"
            onRetry={refetchCourt}
          />
        )}
      </Container>
    )
  }

  return (
    <Container className="py-4">
      <div className="mb-3">
        <Button
          as={Link}
          to="/owner/courts"
          variant="outline-secondary"
          size="sm"
          className="d-inline-flex align-items-center gap-1"
        >
          <ArrowLeft size={16} />
          <span>Quay lại Quản lý sân</span>
        </Button>
      </div>

      {/* Header thông tin sân & cơ sở */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
              <h1 className="h4 fw-bold mb-0 d-inline-flex align-items-center gap-2">
                <History size={22} className="text-primary" />
                <span>Lịch sử đặt sân: {court?.name}</span>
              </h1>
              {court?.status && <StatusBadge type="court" status={court.status} />}
            </div>

            <div className="d-flex flex-wrap align-items-center gap-3 text-muted small">
              {court?.facility?.name && (
                <span className="d-inline-flex align-items-center gap-1">
                  <Building2 size={15} />
                  <span>
                    {court.facility.name}
                    {court.facility.district ? ` (${court.facility.district})` : ''}
                  </span>
                </span>
              )}
              {court?.type && (
                <span className="d-inline-flex align-items-center gap-1">
                  <MapPin size={15} />
                  <span>Loại sân: {court.type}</span>
                </span>
              )}
              {court?.pricePerHour !== undefined && (
                <span className="fw-semibold text-primary">
                  {formatCurrency(court.pricePerHour)} / giờ
                </span>
              )}
            </div>
          </div>

          <div className="text-md-end small text-muted">
            Tổng lượt đặt phù hợp:{' '}
            <strong className="text-dark">{bookingsLoading && !bookingsPage ? '...' : totalElements}</strong>
          </div>
        </Card.Body>
      </Card>

      {/* Bộ lọc trạng thái, khoảng ngày & sắp xếp */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body>
          <Nav
            variant="pills"
            className="gap-2 mb-3 flex-wrap"
            activeKey={status}
            onSelect={(selectedKey) => updateParams({ status: selectedKey || '' })}
          >
            {STATUS_TABS.map((tab) => (
              <Nav.Item key={tab.value || 'ALL'}>
                <Nav.Link eventKey={tab.value} className="py-1 px-3 small">
                  {tab.label}
                </Nav.Link>
              </Nav.Item>
            ))}
          </Nav>

          <Row className="g-3 align-items-end">
            <Col xs={12} sm={6} md={3}>
              <Form.Group controlId="court-bookings-fromDate">
                <Form.Label className="small fw-medium text-muted mb-1">Từ ngày</Form.Label>
                <DatePicker
                  id="court-bookings-fromDate"
                  selected={parseApiDate(fromDate)}
                  onChange={(date) => updateParams({ fromDate: date ? toApiDate(date) : '' })}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="dd/MM/yyyy"
                  isClearable
                  className="form-control"
                  wrapperClassName="w-100"
                />
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} md={3}>
              <Form.Group controlId="court-bookings-toDate">
                <Form.Label className="small fw-medium text-muted mb-1">Đến ngày</Form.Label>
                <DatePicker
                  id="court-bookings-toDate"
                  selected={parseApiDate(toDate)}
                  onChange={(date) => updateParams({ toDate: date ? toApiDate(date) : '' })}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="dd/MM/yyyy"
                  isClearable
                  className="form-control"
                  wrapperClassName="w-100"
                />
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} md={3}>
              <Form.Group controlId="court-bookings-sort">
                <Form.Label className="small fw-medium text-muted mb-1">Sắp xếp</Form.Label>
                <Form.Select
                  value={sort}
                  onChange={(event) => updateParams({ sort: event.target.value })}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} md={3} className="d-flex justify-content-md-end">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline-secondary"
                  onClick={handleResetFilters}
                  className="d-inline-flex align-items-center justify-content-center gap-1 w-100 w-md-auto"
                >
                  <RotateCcw size={15} />
                  <span>Xóa bộ lọc</span>
                </Button>
              )}
            </Col>
          </Row>

          {dateRangeError && (
            <Alert variant="warning" className="mt-3 mb-0 py-2 small">
              {dateRangeError}
            </Alert>
          )}
        </Card.Body>
      </Card>

      {/* Bảng lịch sử đặt sân */}
      {dateRangeError ? null : bookingsLoading && !bookingsPage ? (
        <Loading text="Đang tải lịch sử đặt sân..." />
      ) : bookingsError ? (
        <ErrorMessage
          error={bookingsError}
          title="Không thể tải lịch sử đặt sân"
          onRetry={refetchBookings}
        />
      ) : bookings.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={CalendarX2}
            title="Không tìm thấy lượt đặt nào phù hợp"
            description="Thử thay đổi bộ lọc trạng thái hoặc khoảng thời gian để xem thêm lịch sử đặt sân."
            actionLabel="Xóa bộ lọc"
            actionVariant="outline-primary"
            onAction={handleResetFilters}
          />
        ) : (
          <EmptyState
            icon={CalendarX2}
            title="Sân này chưa có lượt đặt nào"
            description="Khi có người chơi đặt sân, toàn bộ lịch sử đơn đặt sân sẽ hiển thị tại đây."
          />
        )
      ) : (
        <>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark">Danh sách lượt đặt ({totalElements})</span>
              {bookingsLoading && <Loading inline text="Đang cập nhật..." size="sm" />}
            </Card.Header>

            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th style={{ minWidth: 190 }}>Người đặt</th>
                    <th style={{ minWidth: 120 }}>Ngày chơi</th>
                    <th style={{ minWidth: 140 }}>Khung giờ</th>
                    <th style={{ minWidth: 130 }}>Tổng tiền</th>
                    <th style={{ minWidth: 145 }}>Trạng thái</th>
                    <th style={{ minWidth: 180 }}>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => (
                    <tr key={booking.id}>
                      <td>
                        <div className="fw-semibold text-dark d-flex align-items-center gap-1">
                          <User size={14} className="text-muted flex-shrink-0" />
                          <span>{booking.userFullName || 'Không rõ'}</span>
                        </div>
                        {booking.userPhone ? (
                          <a
                            href={`tel:${booking.userPhone}`}
                            className="small text-muted text-decoration-none d-inline-flex align-items-center gap-1"
                          >
                            <Phone size={12} />
                            <span>{booking.userPhone}</span>
                          </a>
                        ) : (
                          <div className="small text-muted">—</div>
                        )}
                      </td>

                      <td className="text-nowrap">
                        <span className="d-inline-flex align-items-center gap-1">
                          <Calendar size={14} className="text-muted" />
                          <span>{formatDate(booking.bookingDate)}</span>
                        </span>
                      </td>

                      <td className="text-nowrap">
                        <span className="d-inline-flex align-items-center gap-1">
                          <Clock size={14} className="text-muted" />
                          <span>{formatTimeRange(booking.startTime, booking.endTime)}</span>
                        </span>
                      </td>

                      <td className="fw-semibold text-primary text-nowrap">
                        {formatCurrency(booking.totalPrice)}
                      </td>

                      <td>
                        <StatusBadge type="booking" booking={booking} />
                      </td>

                      <td>
                        {booking.note ? (
                          <div
                            className="small text-muted text-truncate"
                            style={{ maxWidth: 240 }}
                            title={booking.note}
                          >
                            {booking.note}
                          </div>
                        ) : (
                          <span className="text-muted small">—</span>
                        )}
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
            size={pageSize}
            onPageChange={(nextPage) => updateParams({ page: nextPage }, { resetPage: false })}
          />
        </>
      )}
    </Container>
  )
}

export default OwnerCourtBookings
