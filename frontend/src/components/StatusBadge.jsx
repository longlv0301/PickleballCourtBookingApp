import { Badge } from 'react-bootstrap'
import {
  BOOKING_STATUS,
  BOOKING_STATUS_CONFIG,
  COURT_STATUS_CONFIG,
  FACILITY_STATUS_CONFIG,
  USER_STATUS_CONFIG,
} from '../utils/constants.js'
import { isBookingCompleted } from '../utils/formatDate.js'

const LEGACY_BOOKING_STATUS_FALLBACK = {
  REJECTED: {
    label: 'Đã từ chối',
    bg: 'danger',
    text: 'white',
  },
}

const STATUS_CONFIG_MAP = {
  booking: BOOKING_STATUS_CONFIG,
  court: COURT_STATUS_CONFIG,
  facility: FACILITY_STATUS_CONFIG,
  user: USER_STATUS_CONFIG,
}

export function StatusBadge({
  status,
  type = 'booking',
  booking = null,
  bookingDate,
  endTime,
  pill = false,
  className = '',
}) {
  const resolvedStatus = status ?? booking?.status
  const configMap = STATUS_CONFIG_MAP[type] || BOOKING_STATUS_CONFIG

  let effectiveStatus = resolvedStatus
  if (type === 'booking') {
    const targetBooking = booking || {
      status: resolvedStatus,
      bookingDate,
      endTime,
    }
    if (isBookingCompleted(targetBooking)) {
      effectiveStatus = BOOKING_STATUS.COMPLETED
    }
  }

  const config =
    configMap[effectiveStatus] ||
    (type === 'booking' ? LEGACY_BOOKING_STATUS_FALLBACK[effectiveStatus] : null) || {
      label: resolvedStatus || 'Không xác định',
      bg: 'secondary',
      text: 'white',
    }

  const combinedClassName = [config.className, className].filter(Boolean).join(' ')

  return (
    <Badge
      bg={config.bg}
      text={config.text}
      pill={pill}
      className={combinedClassName || undefined}
    >
      {config.label}
    </Badge>
  )
}

export default StatusBadge
