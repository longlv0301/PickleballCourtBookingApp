import { ArrowUpRight, Building2, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCurrency } from '../utils/formatCurrency.js'

export default function ChatCourtCard({ court, onSelect }) {
  return (
    <article className="ai-chat-court" aria-label={`Sân gợi ý: ${court.name}`}>
      <div className="d-flex align-items-start justify-content-between gap-2">
        <h3 className="fs-6 fw-semibold mb-1">{court.name}</h3>
        <span className="ai-chat-court-type">{court.courtType}</span>
      </div>
      <div className="small text-secondary d-flex align-items-center gap-1 mb-1">
        <Building2 size={13} aria-hidden="true" /> <span>{court.facilityName}</span>
      </div>
      <div className="small text-secondary d-flex align-items-center gap-1">
        <MapPin size={13} aria-hidden="true" /> <span>{court.city}</span>
      </div>
      <div className="d-flex align-items-center justify-content-between gap-2 mt-3">
        <span><strong className="text-primary">{formatCurrency(court.pricePerHour)}</strong><small className="text-secondary"> / giờ</small></span>
        <Link className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
          to={`/courts/${court.id}`} onClick={onSelect} aria-label={`Xem sân ${court.name}`}>
          Xem sân <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}
