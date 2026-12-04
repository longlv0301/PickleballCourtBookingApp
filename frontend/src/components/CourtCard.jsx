import { useState } from 'react'
import { Badge, Button, Card } from 'react-bootstrap'
import { ArrowRight, Building2, ImageOff, MapPin, Tag, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { COURT_STATUS } from '../utils/constants.js'
import { formatCurrency } from '../utils/formatCurrency.js'
import StatusBadge from './StatusBadge.jsx'

/**
 * Thẻ tóm tắt sân Pickleball dùng trên Trang chủ (/) và Chi tiết cơ sở (/facilities/:id).
 */
export function CourtCard({ court, showFacility = true }) {
  const [failedImageUrl, setFailedImageUrl] = useState(null)

  if (!court) return null

  const {
    id,
    name,
    type,
    surface,
    pricePerHour,
    imageUrl,
    status,
    facility,
  } = court

  const isMaintenance = status === COURT_STATUS.MAINTENANCE
  const trimmedImageUrl = typeof imageUrl === 'string' ? imageUrl.trim() : ''
  const showImage = Boolean(trimmedImageUrl) && failedImageUrl !== trimmedImageUrl
  const detailPath = `/courts/${id}`

  const facilityName = facility?.name || ''
  const district = facility?.district || ''

  return (
    <Card
      className={`court-card h-100 border-0 shadow-sm overflow-hidden ${
        isMaintenance ? 'court-card-maintenance' : ''
      }`}
    >
      <Link
        to={detailPath}
        className="court-card-media d-block position-relative text-decoration-none bg-light"
        aria-label={`Xem chi tiết ${name || 'sân Pickleball'}`}
      >
        {showImage ? (
          <img
            src={trimmedImageUrl}
            alt={name || 'Ảnh sân Pickleball'}
            loading="lazy"
            onError={() => setFailedImageUrl(trimmedImageUrl)}
            className={`w-100 h-100 object-fit-cover ${isMaintenance ? 'opacity-75' : ''}`}
          />
        ) : (
          <div className="court-card-fallback w-100 h-100 d-flex flex-column align-items-center justify-content-center text-secondary px-3 text-center">
            <ImageOff size={32} strokeWidth={1.6} className="mb-2 opacity-75" />
            <span className="small fw-medium">Chưa có ảnh sân</span>
          </div>
        )}

        <div className="position-absolute top-0 start-0 end-0 p-2 d-flex justify-content-between align-items-start gap-2">
          {type ? (
            <Badge
              bg="dark"
              className="bg-opacity-75 fw-normal d-inline-flex align-items-center gap-1"
            >
              <Tag size={12} />
              <span>{type}</span>
            </Badge>
          ) : (
            <span />
          )}

          {isMaintenance && (
            <StatusBadge status={COURT_STATUS.MAINTENANCE} type="court" className="shadow-sm" />
          )}
        </div>
      </Link>

      <Card.Body className="d-flex flex-column p-3">
        <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
          <Card.Title as="h3" className="h6 fw-semibold mb-0 text-truncate" title={name}>
            <Link to={detailPath} className="text-decoration-none text-dark stretched-link-title">
              {name || 'Sân Pickleball'}
            </Link>
          </Card.Title>
        </div>

        <div className="d-flex flex-column gap-1 text-muted small mb-3">
          {showFacility && facilityName && (
            <div className="d-flex align-items-center gap-1 text-truncate" title={facilityName}>
              <Building2 size={14} className="flex-shrink-0 text-primary" />
              <span className="text-truncate">{facilityName}</span>
            </div>
          )}

          {district && (
            <div className="d-flex align-items-center gap-1 text-truncate" title={district}>
              <MapPin size={14} className="flex-shrink-0 text-danger" />
              <span className="text-truncate">{district}</span>
            </div>
          )}

          {surface && (
            <div className="text-truncate" title={`Mặt sân: ${surface}`}>
              Mặt sân: <span className="text-dark">{surface}</span>
            </div>
          )}
        </div>

        {isMaintenance && (
          <div className="alert alert-warning py-1 px-2 small d-flex align-items-center gap-1 mb-3">
            <Wrench size={14} className="flex-shrink-0" />
            <span>Sân đang bảo trì, tạm ngưng đặt lịch</span>
          </div>
        )}

        <div className="mt-auto pt-2 border-top d-flex align-items-center justify-content-between gap-2">
          <div>
            <span className="fw-bold text-primary fs-6">
              {formatCurrency(pricePerHour) || 'Liên hệ'}
            </span>
            {pricePerHour !== null && pricePerHour !== undefined && (
              <span className="text-muted small"> / giờ</span>
            )}
          </div>

          <Button
            as={Link}
            to={detailPath}
            variant={isMaintenance ? 'outline-secondary' : 'primary'}
            size="sm"
            className="d-inline-flex align-items-center gap-1 flex-shrink-0"
          >
            <span>{isMaintenance ? 'Xem chi tiết' : 'Đặt sân'}</span>
            <ArrowRight size={14} />
          </Button>
        </div>
      </Card.Body>
    </Card>
  )
}

export default CourtCard
