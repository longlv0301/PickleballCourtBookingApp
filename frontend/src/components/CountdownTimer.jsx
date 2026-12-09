import { useEffect, useRef, useState } from 'react'
import { Badge } from 'react-bootstrap'
import { Timer } from 'lucide-react'

function getRemainingSeconds(expiresAt, nowMs) {
  if (!expiresAt) return 0
  const targetMs = expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime()
  if (!Number.isFinite(targetMs)) return 0
  return Math.max(0, Math.ceil((targetMs - nowMs) / 1000))
}

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  const pad = (n) => String(n).padStart(2, '0')
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  }
  return `${pad(minutes)}:${pad(seconds)}`
}

export function CountdownTimer({
  expiresAt,
  onExpire,
  expiredText = 'Đã hết hạn',
  prefix = '',
  asBadge = true,
  showIcon = true,
  className = '',
}) {
  const [nowMs, setNowMs] = useState(() => Date.now())
  const expiredNotifiedRef = useRef(false)
  const onExpireRef = useRef(onExpire)

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  const remainingSeconds = getRemainingSeconds(expiresAt, nowMs)

  useEffect(() => {
    expiredNotifiedRef.current = false
  }, [expiresAt])

  useEffect(() => {
    if (!expiresAt) return undefined

    if (remainingSeconds <= 0) {
      if (!expiredNotifiedRef.current && typeof onExpireRef.current === 'function') {
        expiredNotifiedRef.current = true
        onExpireRef.current()
      }
      return undefined
    }

    const intervalId = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)

    return () => clearInterval(intervalId)
  }, [expiresAt, remainingSeconds])

  if (!expiresAt) return null

  const isExpired = remainingSeconds <= 0
  const isUrgent = !isExpired && remainingSeconds <= 120
  const formatted = isExpired ? expiredText : formatCountdown(remainingSeconds)

  if (!asBadge) {
    const colorClass = isExpired
      ? 'text-secondary'
      : isUrgent
        ? 'text-danger fw-semibold'
        : 'text-warning-emphasis fw-semibold'
    return (
      <span className={`d-inline-flex align-items-center gap-1 ${colorClass} ${className}`.trim()}>
        {showIcon && <Timer size={14} className="flex-shrink-0" />}
        <span>
          {prefix}
          {formatted}
        </span>
      </span>
    )
  }

  const bg = isExpired ? 'secondary' : isUrgent ? 'danger' : 'warning'
  const text = isExpired || isUrgent ? 'white' : 'dark'

  return (
    <Badge
      bg={bg}
      text={text}
      className={`d-inline-flex align-items-center gap-1 fw-semibold ${className}`.trim()}
    >
      {showIcon && <Timer size={13} className="flex-shrink-0" />}
      <span>
        {prefix}
        {formatted}
      </span>
    </Badge>
  )
}

export default CountdownTimer
