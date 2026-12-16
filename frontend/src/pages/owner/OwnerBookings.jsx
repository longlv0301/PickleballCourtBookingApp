import { useCallback, useMemo } from 'react'
import { Alert, Button, Card, Col, Container, Form, Nav, Row, Table } from 'react-bootstrap'
import DatePicker from 'react-datepicker'
import {
  Building2,
  Calendar,
  CalendarX2,
  ClipboardList,
  Clock,
  Info,
  MapPin,
  Phone,
  RotateCcw,
  User,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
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
  FACILITY_STATUS,
  MAX_DATE_RANGE_DAYS,
} from '../../utils/constants.js'
import { formatCurrency } from '../../utils/formatCurrency.js'
import {
  formatDate,
  formatTimeRange,
  parseApiDate,
  toApiDate,
} from '../../utils/formatDate.js'

const PAGE_SIZE = DEFAULT_TABLE_PAGE_SIZE

const STATUS_TABS = [
  { value: '', label: 'Tất cả' },
  { value: BOOKING_STATUS.PENDING, label: 'Chờ thanh toán' },
  { value: BOOKING_STATUS.APPROVED, label: 'Đã xác nhận' },
  { value: BOOKING_STATUS.COMPLETED, label: 'Đã hoàn thành' },
  { value: BOOKING_STATUS.CANCELLED, label: 'Đã hủy' },
  { value: BOOKING_STATUS.EXPIRED, label: 'Hết hạn' },
]

const ALLOWED_STATUS_VALUES = new Set(STATUS_TABS.map((tab) => tab.value))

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

export function OwnerBookings() {
  const [searchParams, setSearchParams] = useSearchParams()

  const rawStatus = searchParams.get('status') || ''
  const status = ALLOWED_STATUS_VALUES.has(rawStatus) ? rawStatus : ''
  const facilityId = searchParams.get('facilityId') || ''
  const courtId = searchParams.get('courtId') || ''
  const fromDate = searchParams.get('fromDate') || ''
  const toDate = searchParams.get('toDate') || ''
  const page = parsePageParam(searchParams.get('page'))

  const dateRangeError = useMemo(() => validateDateRange(fromDate, toDate), [fromDate, toDate])

  const updateParams = useCallback(
    (updates, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams)

      Object.entries(updates).forEach(([key, value]) => {
        const strValue = value === undefined || value === null ? '' : String(value).trim()
        if (!strValue || (key === 'page' && strValue === '0')) {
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

  const { data: facilitiesPage, loading: facilitiesLoading } = useFetch(
    ({ signal }) => ownerApi.getOwnerFacilities({ page: 0, size: 50 }, { signal }),
    [],
  )

  const { data: courtsPage, loading: courtsLoading } = useFetch(
    ({ signal }) => ownerApi.getOwnerCourts({ facilityId, page: 0, size: 50 }, { signal }),
    [facilityId],
  )

  const {
    data: bookingsPage,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) =>
      ownerApi.getOwnerBookings(
        {
          status,
          facilityId,
          courtId,
          fromDate,
          toDate,
          page,
          size: PAGE_SIZE,
        },
        { signal },
      ),
    [status, facilityId, courtId, fromDate, toDate, page],
    { enabled: !dateRangeError },
  )

  const facilities = Array.isArray(facilitiesPage?.content) ? facilitiesPage.content : []
  const courts = Array.isArray(courtsPage?.content) ? courtsPage.content : []

  const bookings = Array.isArray(bookingsPage?.content) ? bookingsPage.content : []
  const currentPage = typeof bookingsPage?.page === 'number' ? bookingsPage.page : page
  const totalPages = typeof bookingsPage?.totalPages === 'number' ? bookingsPage.totalPages : 0
  const totalElements =
    typeof bookingsPage?.totalElements === 'number' ? bookingsPage.totalElements : bookings.length
  const pageSize = typeof bookingsPage?.size === 'number' ? bookingsPage.size : PAGE_SIZE

  const hasActiveFilters = Boolean(status || facilityId || courtId || fromDate || toDate)

  const handleFacilityChange = (event) => {
    const nextFacilityId = event.target.value
    updateParams({ facilityId: nextFacilityId, courtId: '' })
  }

  const handleResetFilters = () => {
    setSearchParams({}, { replace: true })
  }

  return (
    <Container className="py-4">
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1 d-inline-flex align-items-center gap-2">
            <ClipboardList size={26} className="text-primary" />
            <span>Quản lý đơn đặt sân</span>
          </h1>
          <p className="text-muted mb-0">
            Theo dõi toàn bộ lịch đặt thuộc các cơ sở và sân của bạn (mới nhất trước).
          </p>
        </div>
      </div>

      <Alert variant="info" className="d-flex align-items-start gap-2 py-2 small mb-4">
        <Info size={16} className="flex-shrink-0 mt-1" />
        <span>
          Hệ thống tự động xác nhận đơn đặt sân khi người chơi thanh toán thành công trong vòng 10
          phút và tự giải phóng khung giờ nếu quá hạn. Chủ sân chỉ theo dõi danh sách và lịch sử đặt
          tại đây.
        </span>
      </Alert>

      {/* Bộ lọc trạng thái, cơ sở, sân & khoảng ngày */}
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
            <Col xs={12} sm={6} lg={3}>
              <Form.Group controlId="owner-bookings-facility">
                <Form.Label className="small fw-medium text-muted mb-1">Cơ sở</Form.Label>
                <Form.Select
                  value={facilityId}
                  onChange={handleFacilityChange}
                  disabled={facilitiesLoading}
                >
                  <option value="">Tất cả cơ sở</option>
                  {facilities.map((facility) => (
                    <option key={facility.id} value={String(facility.id)}>
                      {facility.name}
                      {facility.status === FACILITY_STATUS.INACTIVE ? ' (Ngừng hoạt động)' : ''}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Form.Group controlId="owner-bookings-court">
                <Form.Label className="small fw-medium text-muted mb-1">Sân</Form.Label>
                <Form.Select
                  value={courtId}
                  onChange={(event) => updateParams({ courtId: event.target.value })}
                  disabled={courtsLoading}
                >
                  <option value="">
                    {facilityId ? 'Tất cả sân thuộc cơ sở này' : 'Tất cả sân'}
                  </option>
                  {courts.map((court) => (
                    <option key={court.id} value={String(court.id)}>
                      {court.name}
                      {!facilityId && court.facility?.name ? ` — ${court.facility.name}` : ''}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} lg={2}>
              <Form.Group controlId="owner-bookings-fromDate">
                <Form.Label className="small fw-medium text-muted mb-1">Từ ngày</Form.Label>
                <DatePicker
                  id="owner-bookings-fromDate"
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

            <Col xs={12} sm={6} lg={2}>
              <Form.Group controlId="owner-bookings-toDate">
                <Form.Label className="small fw-medium text-muted mb-1">Đến ngày</Form.Label>
                <DatePicker
                  id="owner-bookings-toDate"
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

            <Col xs={12} lg={2} className="d-flex justify-content-lg-end">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline-secondary"
                  onClick={handleResetFilters}
                  className="d-inline-flex align-items-center justify-content-center gap-1 w-100"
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

      {/* Bảng đơn đặt sân */}
      {dateRangeError ? null : loading && !bookingsPage ? (
        <Loading text="Đang tải danh sách đơn đặt sân..." />
      ) : error ? (
        <ErrorMessage
          error={error}
          title="Không thể tải danh sách đơn đặt sân"
          onRetry={refetch}
        />
      ) : bookings.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={CalendarX2}
            title="Không tìm thấy đơn đặt sân phù hợp"
            description="Thử thay đổi trạng thái, cơ sở, sân hoặc khoảng ngày để xem thêm kết quả."
            actionLabel="Xóa bộ lọc"
            actionVariant="outline-primary"
            onAction={handleResetFilters}
          />
        ) : (
          <EmptyState
            icon={CalendarX2}
            title="Chưa có đơn đặt sân nào"
            description="Khi người chơi đặt sân thuộc các cơ sở của bạn, đơn đặt sân sẽ xuất hiện tại đây."
          />
        )
      ) : (
        <>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark">
                Danh sách đơn đặt sân ({totalElements})
              </span>
              {loading && <Loading inline text="Đang cập nhật..." size="sm" />}
            </Card.Header>

            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th style={{ minWidth: 210 }}>Sân &amp; Cơ sở</th>
                    <th style={{ minWidth: 180 }}>Người đặt</th>
                    <th style={{ minWidth: 160 }}>Ngày &amp; Khung giờ</th>
                    <th style={{ minWidth: 130 }}>Tổng tiền</th>
                    <th style={{ minWidth: 145 }}>Trạng thái</th>
                    <th style={{ minWidth: 170 }}>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => (
                    <tr key={booking.id}>
                      <td>
                        <div className="fw-semibold text-dark d-flex align-items-center gap-1">
                          <MapPin size={14} className="text-primary flex-shrink-0" />
                          {booking.courtId ? (
                            <Link
                              to={`/owner/courts/${booking.courtId}/bookings`}
                              className="text-decoration-none text-dark"
                              title="Xem lịch sử đặt của sân này"
                            >
                              {booking.courtName || `Sân #${booking.courtId}`}
                            </Link>
                          ) : (
                            <span>{booking.courtName || '—'}</span>
                          )}
                        </div>
                        {booking.facilityName && (
                          <div className="small text-muted d-flex align-items-center gap-1">
                            <Building2 size={12} className="flex-shrink-0" />
                            <span>{booking.facilityName}</span>
                          </div>
                        )}
                      </td>

                      <td>
                        <div className="fw-medium text-dark d-flex align-items-center gap-1">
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
                        <div className="d-flex align-items-center gap-1 text-dark">
                          <Calendar size={14} className="text-muted" />
                          <span>{formatDate(booking.bookingDate)}</span>
                        </div>
                        <div className="small text-muted d-flex align-items-center gap-1">
                          <Clock size={12} />
                          <span>{formatTimeRange(booking.startTime, booking.endTime)}</span>
                        </div>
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
                            style={{ maxWidth: 220 }}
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

export default OwnerBookings
