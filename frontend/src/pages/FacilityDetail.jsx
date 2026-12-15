import { Suspense, lazy, useState } from 'react'
import { Badge, Breadcrumb, Button, Card, Col, Container, Row } from 'react-bootstrap'
import {
  ArrowLeft,
  Building2,
  Clock,
  ImageOff,
  Map as MapIcon,
  MapPin,
  Phone,
  SearchX,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import courtApi from '../api/courtApi.js'
import CourtCard from '../components/CourtCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { CLOSING_HOUR, ERROR_CODES, OPENING_HOUR } from '../utils/constants.js'
import { extractApiError } from '../utils/errorHelper.js'
import { hasRenderableMapLayout } from '../utils/mapLayoutHelper.js'

const FacilityMapViewer = lazy(() => import('../components/map/FacilityMapViewer.jsx'))

const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`

export function FacilityDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [failedImageUrl, setFailedImageUrl] = useState(null)

  const {
    data: facility,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) => courtApi.getFacilityById(id, { signal }),
    [id],
    { enabled: Boolean(id) },
  )

  if (loading) {
    return (
      <Container className="py-4">
        <Loading text="Đang tải thông tin cơ sở..." />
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
            title="Không tìm thấy cơ sở"
            description="Cơ sở bạn đang tìm không tồn tại hoặc hiện đã ngừng hoạt động."
            actionLabel="Quay về danh sách sân"
            onAction={() => navigate('/')}
          />
        ) : (
          <div className="d-flex flex-column gap-3">
            <ErrorMessage
              error={error}
              title="Không thể tải thông tin cơ sở"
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

  if (!facility) {
    return (
      <Container className="py-4">
        <EmptyState
          icon={SearchX}
          title="Không tìm thấy cơ sở"
          description="Không có dữ liệu hiển thị cho cơ sở này."
          actionLabel="Quay về danh sách sân"
          onAction={() => navigate('/')}
        />
      </Container>
    )
  }

  const {
    name,
    address,
    district,
    city,
    phone,
    description,
    imageUrl,
    status,
    mapLayout,
    courts: rawCourts,
  } = facility

  const courts = Array.isArray(rawCourts) ? rawCourts : []
  const showMap = hasRenderableMapLayout(mapLayout)
  const trimmedImageUrl = typeof imageUrl === 'string' ? imageUrl.trim() : ''
  const showImage = Boolean(trimmedImageUrl) && failedImageUrl !== trimmedImageUrl
  const fullAddress = [address, district, city].filter(Boolean).join(', ')

  return (
    <Container className="py-4">
      {/* Breadcrumb & nút quay lại */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <Breadcrumb className="mb-0 small">
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: '/' }}>
            Trang chủ
          </Breadcrumb.Item>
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
          <span>Quay lại danh sách sân</span>
        </Button>
      </div>

      {/* Card thông tin cơ sở */}
      <Card className="border-0 shadow-sm overflow-hidden mb-4">
        <Row className="g-0">
          <Col lg={5}>
            <div className="court-detail-media h-100 bg-light position-relative">
              {showImage ? (
                <img
                  src={trimmedImageUrl}
                  alt={name || 'Ảnh cơ sở Pickleball'}
                  onError={() => setFailedImageUrl(trimmedImageUrl)}
                  className="w-100 h-100 object-fit-cover"
                />
              ) : (
                <div className="court-card-fallback w-100 h-100 d-flex flex-column align-items-center justify-content-center text-secondary px-3 text-center">
                  <ImageOff size={44} strokeWidth={1.5} className="mb-2 opacity-75" />
                  <span className="fw-medium">Chưa có ảnh cơ sở</span>
                </div>
              )}
            </div>
          </Col>

          <Col lg={7}>
            <Card.Body className="p-4 h-100 d-flex flex-column">
              <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
                <div>
                  <div className="text-primary small fw-semibold d-flex align-items-center gap-1 mb-1">
                    <Building2 size={15} />
                    <span>Cơ sở Pickleball</span>
                  </div>
                  <h1 className="h3 fw-bold mb-0">{name}</h1>
                </div>

                {status && <StatusBadge status={status} type="facility" />}
              </div>

              <div className="d-flex flex-column gap-2 text-secondary small mb-3">
                {fullAddress && (
                  <div className="d-flex align-items-start gap-2">
                    <MapPin size={16} className="text-danger flex-shrink-0 mt-1" />
                    <span>{fullAddress}</span>
                  </div>
                )}

                {phone && (
                  <div className="d-flex align-items-center gap-2">
                    <Phone size={16} className="text-success flex-shrink-0" />
                    <a
                      href={`tel:${phone}`}
                      className="text-decoration-none text-dark fw-medium"
                    >
                      {phone}
                    </a>
                  </div>
                )}

                <div className="d-flex align-items-center gap-2">
                  <Clock size={16} className="text-primary flex-shrink-0" />
                  <span>
                    Giờ mở cửa: {facility?.openTime?.slice(0, 5) || formatHour(OPENING_HOUR)} –{' '}
                    {facility?.closeTime?.slice(0, 5) || formatHour(CLOSING_HOUR)} hằng ngày
                  </span>
                </div>
              </div>

              <div className="pt-3 border-top mt-auto">
                <h2 className="h6 fw-semibold mb-1">Giới thiệu cơ sở</h2>
                <p className="text-secondary small mb-0" style={{ whiteSpace: 'pre-line' }}>
                  {description || 'Chưa có mô tả chi tiết cho cơ sở này.'}
                </p>
              </div>
            </Card.Body>
          </Col>
        </Row>
      </Card>

      {/* Sơ đồ cụm sân tương tác (chỉ hiển thị khi cơ sở có mapLayout) */}
      {showMap && (
        <Card className="border-0 shadow-sm mb-4">
          <Card.Body className="p-4">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <MapIcon size={18} className="text-primary" />
                <h2 className="h5 fw-semibold mb-0">Sơ đồ cụm sân</h2>
              </div>
              <span className="small text-muted">
                Kéo để di chuyển · Cuộn chuột để phóng to/thu nhỏ
              </span>
            </div>

            <Suspense fallback={<Loading text="Đang tải sơ đồ cụm sân..." />}>
              <FacilityMapViewer mapLayout={mapLayout} courts={courts} />
            </Suspense>
          </Card.Body>
        </Card>
      )}

      {/* Danh sách sân trực thuộc cơ sở */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <h2 className="h5 fw-semibold mb-0">Danh sách sân tại cơ sở</h2>
          <Badge bg="light" text="dark" className="border fw-normal">
            {courts.length} sân
          </Badge>
        </div>
      </div>

      {courts.length === 0 ? (
        <EmptyState
          title="Cơ sở này chưa có sân nào"
          description="Hiện chưa có sân Pickleball nào được mở đặt tại cơ sở này. Bạn có thể tham khảo các cơ sở khác."
          actionLabel="Xem tất cả sân"
          onAction={() => navigate('/')}
        />
      ) : (
        <Row xs={1} md={2} lg={3} className="g-4">
          {courts.map((court) => {
            const courtWithFacility = court.facility
              ? court
              : {
                  ...court,
                  facility: {
                    id: facility.id,
                    name,
                    district,
                    address,
                  },
                }

            return (
              <Col key={court.id}>
                <CourtCard court={courtWithFacility} showFacility={false} />
              </Col>
            )
          })}
        </Row>
      )}
    </Container>
  )
}

export default FacilityDetail
