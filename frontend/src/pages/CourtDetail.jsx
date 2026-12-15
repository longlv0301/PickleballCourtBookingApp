import { useState } from 'react'
import { Alert, Badge, Breadcrumb, Button, Card, Col, Container, Row } from 'react-bootstrap'
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  Clock,
  ExternalLink,
  ImageOff,
  Layers,
  MapPin,
  Phone,
  SearchX,
  Tag,
  Wrench,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import courtApi from '../api/courtApi.js'
import BookingForm from '../components/BookingForm.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import {
  CLOSING_HOUR,
  COURT_STATUS,
  ERROR_CODES,
  FACILITY_STATUS,
  MAX_BOOKING_HOURS,
  MIN_BOOKING_HOURS,
  OPENING_HOUR,
} from '../utils/constants.js'
import { extractApiError } from '../utils/errorHelper.js'
import { formatCurrency } from '../utils/formatCurrency.js'

const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`

export function CourtDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [failedImageUrl, setFailedImageUrl] = useState(null)

  const {
    data: court,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) => courtApi.getCourtById(id, { signal }),
    [id],
    { enabled: Boolean(id) },
  )

  if (loading) {
    return (
      <Container className="py-4">
        <Loading text="Đang tải thông tin sân..." />
      </Container>
    )
  }

  if (error) {
    const { status, code } = extractApiError(error)
    const isNotFound = status === 404 || code === ERROR_CODES.NOT_FOUND

    return (
      <Container className="py-4">
        {isNotFound ? (
          <EmptyState
            icon={SearchX}
            title="Không tìm thấy sân"
            description="Sân bạn đang tìm không tồn tại hoặc cơ sở hiện đã ngừng hoạt động."
            actionLabel="Quay về danh sách sân"
            onAction={() => navigate('/')}
          />
        ) : (
          <div className="d-flex flex-column gap-3">
            <ErrorMessage
              error={error}
              title="Không thể tải thông tin sân"
              onRetry={refetch}
            />
            <div>
              <Button as={Link} to="/" variant="outline-secondary" size="sm">
                <ArrowLeft size={15} className="me-1" />
                Quay về danh sách sân
              </Button>
            </div>
          </div>
        )}
      </Container>
    )
  }

  if (!court) {
    return (
      <Container className="py-4">
        <EmptyState
          icon={SearchX}
          title="Không tìm thấy sân"
          description="Không có dữ liệu hiển thị cho sân này."
          actionLabel="Quay về danh sách sân"
          onAction={() => navigate('/')}
        />
      </Container>
    )
  }

  const {
    name,
    type,
    surface,
    description,
    pricePerHour,
    imageUrl,
    status,
    facility,
  } = court

  const isMaintenance = status === COURT_STATUS.MAINTENANCE
  const isCourtInactive = status === COURT_STATUS.INACTIVE
  const isFacilityInactive = facility?.status === FACILITY_STATUS.INACTIVE
  const isNotBookable = isMaintenance || isCourtInactive || isFacilityInactive

  const trimmedImageUrl = typeof imageUrl === 'string' ? imageUrl.trim() : ''
  const showImage = Boolean(trimmedImageUrl) && failedImageUrl !== trimmedImageUrl

  const fullAddress = [facility?.address, facility?.district, facility?.city]
    .filter(Boolean)
    .join(', ')

  return (
    <Container className="py-4">
      {/* Breadcrumb & nút quay lại */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <Breadcrumb className="mb-0 small">
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: '/' }}>
            Trang chủ
          </Breadcrumb.Item>
          {facility?.id && (
            <Breadcrumb.Item linkAs={Link} linkProps={{ to: `/facilities/${facility.id}` }}>
              {facility.name}
            </Breadcrumb.Item>
          )}
          <Breadcrumb.Item active>{name}</Breadcrumb.Item>
        </Breadcrumb>

        <Button
          as={Link}
          to="/"
          variant="outline-secondary"
          size="sm"
          className="d-inline-flex align-items-center gap-1"
        >
          <ArrowLeft size={15} />
          <span>Quay lại danh sách</span>
        </Button>
      </div>

      {/* Banner cảnh báo nếu sân đang bảo trì hoặc cơ sở ngừng hoạt động */}
      {isNotBookable && (
        <Alert variant="warning" className="d-flex align-items-start gap-2 shadow-sm mb-4">
          <Wrench size={20} className="flex-shrink-0 mt-1" />
          <div>
            <div className="fw-semibold">
              {isMaintenance
                ? 'Sân hiện đang trong thời gian bảo trì'
                : isCourtInactive
                  ? 'Sân hiện đã ngừng hoạt động'
                  : 'Cơ sở hiện đã ngừng hoạt động'}
            </div>
            <div className="small mb-0">
              {isMaintenance
                ? 'Tạm thời không nhận đơn đặt mới cho sân này. Bạn có thể tham khảo các sân khác đang hoạt động.'
                : isCourtInactive
                  ? 'Sân này hiện không nhận đặt lịch mới. Bạn có thể chọn sân khác trong hệ thống.'
                  : 'Cơ sở này hiện không nhận đặt lịch mới.'}
            </div>
          </div>
        </Alert>
      )}

      <Row className="g-4">
        {/* Cột trái: Ảnh, thông tin chi tiết sân & card cơ sở */}
        <Col lg={7}>
          <Card className="border-0 shadow-sm overflow-hidden mb-4">
            <div className="court-detail-media bg-light position-relative">
              {showImage ? (
                <img
                  src={trimmedImageUrl}
                  alt={name || 'Ảnh sân Pickleball'}
                  onError={() => setFailedImageUrl(trimmedImageUrl)}
                  className={`w-100 h-100 object-fit-cover ${isNotBookable ? 'opacity-75' : ''}`}
                />
              ) : (
                <div className="court-card-fallback w-100 h-100 d-flex flex-column align-items-center justify-content-center text-secondary px-3 text-center">
                  <ImageOff size={44} strokeWidth={1.5} className="mb-2 opacity-75" />
                  <span className="fw-medium">Chưa có ảnh cho sân này</span>
                </div>
              )}

              <div className="position-absolute top-0 start-0 end-0 p-3 d-flex justify-content-between align-items-start gap-2">
                {type ? (
                  <Badge
                    bg="dark"
                    className="bg-opacity-75 fw-normal px-2 py-1 d-inline-flex align-items-center gap-1"
                  >
                    <Tag size={13} />
                    <span>{type}</span>
                  </Badge>
                ) : (
                  <span />
                )}

                <StatusBadge status={status} type="court" className="shadow-sm" />
              </div>
            </div>

            <Card.Body className="p-4">
              <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3">
                <div>
                  <h1 className="h3 fw-bold mb-1">{name}</h1>
                  {facility?.name && (
                    <div className="text-muted small d-flex align-items-center gap-1">
                      <Building2 size={15} className="text-primary" />
                      <span>{facility.name}</span>
                      {facility.district && <span>· {facility.district}</span>}
                    </div>
                  )}
                </div>

                <div className="text-sm-end">
                  <div className="fs-4 fw-bold text-primary">
                    {formatCurrency(pricePerHour) || 'Liên hệ'}
                  </div>
                  {pricePerHour !== null && pricePerHour !== undefined && (
                    <div className="text-muted small">mỗi giờ chơi</div>
                  )}
                </div>
              </div>

              {/* Thông số sân */}
              <Row className="g-2 mb-4">
                <Col sm={6}>
                  <div className="p-3 bg-light rounded-3 h-100 d-flex align-items-center gap-2">
                    <Tag size={18} className="text-primary flex-shrink-0" />
                    <div>
                      <div className="text-muted small">Loại sân</div>
                      <div className="fw-semibold">{type || 'Chưa cập nhật'}</div>
                    </div>
                  </div>
                </Col>
                <Col sm={6}>
                  <div className="p-3 bg-light rounded-3 h-100 d-flex align-items-center gap-2">
                    <Layers size={18} className="text-success flex-shrink-0" />
                    <div>
                      <div className="text-muted small">Mặt sân</div>
                      <div className="fw-semibold">{surface || 'Chưa cập nhật'}</div>
                    </div>
                  </div>
                </Col>
              </Row>

              {/* Mô tả sân */}
              <div>
                <h2 className="h6 fw-semibold mb-2">Mô tả sân</h2>
                <p className="text-secondary mb-0" style={{ whiteSpace: 'pre-line' }}>
                  {description || 'Chưa có mô tả chi tiết cho sân này.'}
                </p>
              </div>
            </Card.Body>
          </Card>

          {/* Card thông tin cơ sở */}
          {facility && (
            <Card className="border-0 shadow-sm">
              <Card.Body className="p-4">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                  <h2 className="h5 fw-semibold mb-0 d-flex align-items-center gap-2">
                    <Building2 size={20} className="text-primary" />
                    <span>Thông tin cơ sở</span>
                  </h2>

                  {facility.id && (
                    <Button
                      as={Link}
                      to={`/facilities/${facility.id}`}
                      variant="outline-primary"
                      size="sm"
                      className="d-inline-flex align-items-center gap-1"
                    >
                      <span>Xem chi tiết cơ sở</span>
                      <ExternalLink size={14} />
                    </Button>
                  )}
                </div>

                <h3 className="h6 fw-bold mb-2">{facility.name}</h3>

                <div className="d-flex flex-column gap-2 text-secondary small">
                  {fullAddress && (
                    <div className="d-flex align-items-start gap-2">
                      <MapPin size={16} className="text-danger flex-shrink-0 mt-1" />
                      <span>{fullAddress}</span>
                    </div>
                  )}

                  {facility.phone && (
                    <div className="d-flex align-items-center gap-2">
                      <Phone size={16} className="text-success flex-shrink-0" />
                      <a href={`tel:${facility.phone}`} className="text-decoration-none text-dark fw-medium">
                        {facility.phone}
                      </a>
                    </div>
                  )}

                  <div className="d-flex align-items-center gap-2">
                    <Clock size={16} className="text-primary flex-shrink-0" />
                    <span>
                      Giờ mở cửa: {facility.openTime?.slice(0, 5) || formatHour(OPENING_HOUR)} –{' '}
                      {facility.closeTime?.slice(0, 5) || formatHour(CLOSING_HOUR)} hằng ngày
                    </span>
                  </div>
                </div>
              </Card.Body>
            </Card>
          )}
        </Col>

        {/* Cột phải: Lịch trống theo ngày & Form đặt sân */}
        <Col lg={5}>
          <Card className="border-0 shadow-sm">
            <Card.Body className="p-4">
              <h2 className="h5 fw-semibold mb-3 d-flex align-items-center gap-2">
                <CalendarClock size={20} className="text-primary" />
                <span>Lịch trống & Đặt sân</span>
              </h2>

              <div className="bg-light rounded-3 p-3 mb-3 small text-secondary">
                <div className="d-flex justify-content-between mb-1">
                  <span>Đơn giá:</span>
                  <strong className="text-dark">
                    {formatCurrency(pricePerHour) || 'Liên hệ'} / giờ
                  </strong>
                </div>
                <div className="d-flex justify-content-between mb-1">
                  <span>Khung giờ mở cửa:</span>
                  <strong className="text-dark">
                    {facility?.openTime?.slice(0, 5) || formatHour(OPENING_HOUR)} –{' '}
                    {facility?.closeTime?.slice(0, 5) || formatHour(CLOSING_HOUR)}
                  </strong>
                </div>
                <div className="d-flex justify-content-between">
                  <span>Thời lượng đặt:</span>
                  <strong className="text-dark">
                    {MIN_BOOKING_HOURS} – {MAX_BOOKING_HOURS} giờ / lượt
                  </strong>
                </div>
              </div>

              <BookingForm court={court} onCourtStatusChanged={refetch} />
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  )
}

export default CourtDetail
