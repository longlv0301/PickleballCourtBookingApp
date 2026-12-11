import { useCallback, useMemo } from 'react'
import { Alert, Button, Card, Col, Container, Form, ProgressBar, Row, Table } from 'react-bootstrap'
import DatePicker from 'react-datepicker'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Award,
  BarChart3,
  CalendarCheck,
  DollarSign,
  LayoutDashboard,
  TrendingUp,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import ownerApi from '../../api/ownerApi.js'
import EmptyState from '../../components/EmptyState.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import { useFetch } from '../../hooks/useFetch.js'
import { MAX_DATE_RANGE_DAYS } from '../../utils/constants.js'
import { formatCurrency } from '../../utils/formatCurrency.js'
import { formatDate, parseApiDate, toApiDate } from '../../utils/formatDate.js'

function getCurrentMonthRange() {
  const now = new Date()
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  return {
    fromDate: toApiDate(firstDay),
    toDate: toApiDate(lastDay),
  }
}

function getLastNDaysRange(days) {
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1))
  return {
    fromDate: toApiDate(start),
    toDate: toApiDate(today),
  }
}

function getCurrentYearRange() {
  const now = new Date()
  return {
    fromDate: `${now.getFullYear()}-01-01`,
    toDate: `${now.getFullYear()}-12-31`,
  }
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
    return `Khoảng thời gian thống kê tối đa ${MAX_DATE_RANGE_DAYS} ngày.`
  }

  return ''
}

function formatShortVnd(value) {
  const num = Number(value)
  if (Number.isNaN(num)) return ''
  if (num >= 1_000_000) {
    const millions = num / 1_000_000
    return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}tr`
  }
  if (num >= 1_000) {
    return `${Math.round(num / 1_000)}k`
  }
  return String(num)
}

function formatShortDate(apiDate) {
  const full = formatDate(apiDate)
  return full ? full.slice(0, 5) : apiDate
}

export function OwnerDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const defaultRange = useMemo(() => getCurrentMonthRange(), [])

  const fromDate = searchParams.get('fromDate') || defaultRange.fromDate
  const toDate = searchParams.get('toDate') || defaultRange.toDate

  const dateRangeError = useMemo(() => validateDateRange(fromDate, toDate), [fromDate, toDate])

  const updateDateRange = useCallback(
    (nextFrom, nextTo) => {
      const next = new URLSearchParams()
      if (nextFrom) next.set('fromDate', nextFrom)
      if (nextTo) next.set('toDate', nextTo)
      setSearchParams(next, { replace: true })
    },
    [setSearchParams],
  )

  const {
    data: stats,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) => ownerApi.getOwnerStats({ fromDate, toDate }, { signal }),
    [fromDate, toDate],
    { enabled: !dateRangeError },
  )

  const bookingsByDate = useMemo(() => {
    const raw = Array.isArray(stats?.bookingsByDate) ? stats.bookingsByDate : []
    return raw.map((item) => ({
      ...item,
      count: Number(item.count) || 0,
      shortDate: formatShortDate(item.date),
      fullDate: formatDate(item.date) || item.date,
    }))
  }, [stats])

  const revenueByCourt = useMemo(() => {
    const raw = Array.isArray(stats?.revenueByCourt) ? stats.revenueByCourt : []
    return raw
      .map((item) => ({
        ...item,
        revenue: Number(item.revenue) || 0,
        courtName: item.courtName || `Sân #${item.courtId}`,
      }))
      .sort((a, b) => b.revenue - a.revenue)
  }, [stats])

  const totalRevenue = Number(stats?.totalRevenue) || 0
  const totalBookings = useMemo(
    () => bookingsByDate.reduce((sum, item) => sum + item.count, 0),
    [bookingsByDate],
  )
  const averagePerBooking = totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0
  const topCourt = revenueByCourt.length > 0 ? revenueByCourt[0] : null
  const hasData = bookingsByDate.length > 0 || revenueByCourt.length > 0 || totalRevenue > 0

  const presets = useMemo(
    () => [
      { id: '7d', label: '7 ngày qua', range: getLastNDaysRange(7) },
      { id: '30d', label: '30 ngày qua', range: getLastNDaysRange(30) },
      { id: 'month', label: 'Tháng này', range: getCurrentMonthRange() },
      { id: 'year', label: 'Năm nay', range: getCurrentYearRange() },
    ],
    [],
  )

  return (
    <Container className="py-4">
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1 d-inline-flex align-items-center gap-2">
            <LayoutDashboard size={26} className="text-primary" />
            <span>Thống kê chủ sân</span>
          </h1>
          <p className="text-muted mb-0">
            Theo dõi lượt đặt sân và doanh thu từ các đơn đã xác nhận (<code>APPROVED</code>) theo
            khoảng thời gian.
          </p>
        </div>
      </div>

      {/* Bộ chọn khoảng ngày & preset nhanh */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body>
          <Row className="g-3 align-items-end">
            <Col xs={12} sm={6} md={3}>
              <Form.Group controlId="dashboard-fromDate">
                <Form.Label className="small fw-medium text-muted mb-1">Từ ngày</Form.Label>
                <DatePicker
                  id="dashboard-fromDate"
                  selected={parseApiDate(fromDate)}
                  onChange={(date) => updateDateRange(date ? toApiDate(date) : '', toDate)}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="dd/MM/yyyy"
                  className="form-control"
                  wrapperClassName="w-100"
                />
              </Form.Group>
            </Col>

            <Col xs={12} sm={6} md={3}>
              <Form.Group controlId="dashboard-toDate">
                <Form.Label className="small fw-medium text-muted mb-1">Đến ngày</Form.Label>
                <DatePicker
                  id="dashboard-toDate"
                  selected={parseApiDate(toDate)}
                  onChange={(date) => updateDateRange(fromDate, date ? toApiDate(date) : '')}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="dd/MM/yyyy"
                  className="form-control"
                  wrapperClassName="w-100"
                />
              </Form.Group>
            </Col>

            <Col xs={12} md={6}>
              <div className="small fw-medium text-muted mb-1">Chọn nhanh</div>
              <div className="d-flex flex-wrap gap-2">
                {presets.map((preset) => {
                  const isActive =
                    fromDate === preset.range.fromDate && toDate === preset.range.toDate
                  return (
                    <Button
                      key={preset.id}
                      type="button"
                      size="sm"
                      variant={isActive ? 'primary' : 'outline-secondary'}
                      onClick={() => updateDateRange(preset.range.fromDate, preset.range.toDate)}
                    >
                      {preset.label}
                    </Button>
                  )
                })}
              </div>
            </Col>
          </Row>

          {dateRangeError && (
            <Alert variant="warning" className="mt-3 mb-0 py-2 small">
              {dateRangeError}
            </Alert>
          )}
        </Card.Body>
      </Card>

      {dateRangeError ? null : loading && !stats ? (
        <Loading text="Đang tải dữ liệu thống kê..." />
      ) : error ? (
        <ErrorMessage
          error={error}
          title="Không thể tải dữ liệu thống kê"
          onRetry={refetch}
        />
      ) : !hasData ? (
        <EmptyState
          icon={BarChart3}
          title="Chưa có dữ liệu thống kê trong khoảng thời gian này"
          description={`Không có đơn đặt sân đã xác nhận (APPROVED) từ ${formatDate(fromDate)} đến ${formatDate(toDate)}. Hãy thử mở rộng khoảng thời gian.`}
          actionLabel="Xem thống kê cả năm nay"
          actionVariant="outline-primary"
          onAction={() => {
            const yearRange = getCurrentYearRange()
            updateDateRange(yearRange.fromDate, yearRange.toDate)
          }}
        />
      ) : (
        <>
          {/* Thẻ tổng quan KPI */}
          <Row className="g-3 mb-4">
            <Col xs={12} sm={6} lg={3}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Body className="d-flex align-items-start justify-content-between gap-2">
                  <div>
                    <div className="small text-muted mb-1">Tổng doanh thu</div>
                    <div className="h4 fw-bold text-primary mb-1">
                      {formatCurrency(totalRevenue)}
                    </div>
                    <div className="small text-muted">Chỉ tính đơn đã xác nhận</div>
                  </div>
                  <span className="p-2 rounded-3 bg-primary bg-opacity-10 text-primary">
                    <DollarSign size={20} />
                  </span>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Body className="d-flex align-items-start justify-content-between gap-2">
                  <div>
                    <div className="small text-muted mb-1">Tổng lượt đặt</div>
                    <div className="h4 fw-bold text-dark mb-1">{totalBookings} lượt</div>
                    <div className="small text-muted">
                      {formatDate(fromDate)} – {formatDate(toDate)}
                    </div>
                  </div>
                  <span className="p-2 rounded-3 bg-success bg-opacity-10 text-success">
                    <CalendarCheck size={20} />
                  </span>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Body className="d-flex align-items-start justify-content-between gap-2">
                  <div>
                    <div className="small text-muted mb-1">Trung bình / lượt</div>
                    <div className="h4 fw-bold text-dark mb-1">
                      {formatCurrency(averagePerBooking)}
                    </div>
                    <div className="small text-muted">Giá trị đơn bình quân</div>
                  </div>
                  <span className="p-2 rounded-3 bg-info bg-opacity-10 text-info">
                    <TrendingUp size={20} />
                  </span>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Body className="d-flex align-items-start justify-content-between gap-2">
                  <div className="min-w-0">
                    <div className="small text-muted mb-1">Sân doanh thu cao nhất</div>
                    <div className="h5 fw-bold text-dark text-truncate mb-1" title={topCourt?.courtName}>
                      {topCourt ? topCourt.courtName : '—'}
                    </div>
                    <div className="small text-primary fw-medium">
                      {topCourt ? formatCurrency(topCourt.revenue) : 'Chưa có dữ liệu'}
                    </div>
                  </div>
                  <span className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning flex-shrink-0">
                    <Award size={20} />
                  </span>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Biểu đồ Recharts */}
          <Row className="g-4 mb-4">
            <Col xs={12} lg={6}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
                  <span className="fw-semibold text-dark">Số lượt đặt theo ngày</span>
                  {loading && <Loading inline text="" size="sm" />}
                </Card.Header>
                <Card.Body>
                  {bookingsByDate.length === 0 ? (
                    <div className="text-center text-muted py-5 small">
                      Chưa có dữ liệu lượt đặt theo ngày.
                    </div>
                  ) : (
                    <div style={{ width: '100%', height: 320 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={bookingsByDate}
                          margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="shortDate" tick={{ fontSize: 12 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                          <Tooltip
                            labelFormatter={(_, payload) =>
                              payload?.[0]?.payload?.fullDate || ''
                            }
                            formatter={(value) => [`${value} lượt`, 'Số lượt đặt']}
                          />
                          <Bar
                            dataKey="count"
                            name="Số lượt đặt"
                            fill="#0d6efd"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={48}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} lg={6}>
              <Card className="border-0 shadow-sm h-100">
                <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
                  <span className="fw-semibold text-dark">Doanh thu theo sân</span>
                  {loading && <Loading inline text="" size="sm" />}
                </Card.Header>
                <Card.Body>
                  {revenueByCourt.length === 0 ? (
                    <div className="text-center text-muted py-5 small">
                      Chưa có dữ liệu doanh thu theo sân.
                    </div>
                  ) : (
                    <div style={{ width: '100%', height: 320 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={revenueByCourt}
                          margin={{ top: 10, right: 16, left: 8, bottom: 8 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="courtName" tick={{ fontSize: 12 }} />
                          <YAxis tickFormatter={formatShortVnd} tick={{ fontSize: 12 }} />
                          <Tooltip
                            formatter={(value) => [formatCurrency(value), 'Doanh thu']}
                          />
                          <Bar
                            dataKey="revenue"
                            name="Doanh thu"
                            fill="#198754"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={48}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Bảng chi tiết doanh thu theo sân */}
          {revenueByCourt.length > 0 && (
            <Card className="border-0 shadow-sm">
              <Card.Header className="bg-white py-3">
                <span className="fw-semibold text-dark">
                  Chi tiết doanh thu theo sân ({revenueByCourt.length} sân)
                </span>
              </Card.Header>
              <div className="table-responsive">
                <Table hover className="mb-0 align-middle">
                  <thead className="table-light">
                    <tr>
                      <th style={{ minWidth: 200 }}>Sân</th>
                      <th style={{ minWidth: 160 }}>Doanh thu</th>
                      <th style={{ minWidth: 200 }}>Tỉ trọng</th>
                      <th className="text-end" style={{ minWidth: 140 }}>
                        Lịch sử
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {revenueByCourt.map((item) => {
                      const sharePercent =
                        totalRevenue > 0 ? Math.round((item.revenue / totalRevenue) * 100) : 0
                      return (
                        <tr key={item.courtId ?? item.courtName}>
                          <td className="fw-semibold text-dark">{item.courtName}</td>
                          <td className="fw-semibold text-primary text-nowrap">
                            {formatCurrency(item.revenue)}
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <ProgressBar
                                now={sharePercent}
                                variant="success"
                                style={{ height: 8, minWidth: 100 }}
                                className="flex-grow-1"
                              />
                              <span className="small text-muted text-nowrap">{sharePercent}%</span>
                            </div>
                          </td>
                          <td className="text-end">
                            {item.courtId ? (
                              <Button
                                as={Link}
                                to={`/owner/courts/${item.courtId}/bookings`}
                                variant="outline-secondary"
                                size="sm"
                              >
                                Xem lịch sử
                              </Button>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </Table>
              </div>
            </Card>
          )}
        </>
      )}
    </Container>
  )
}

export default OwnerDashboard
