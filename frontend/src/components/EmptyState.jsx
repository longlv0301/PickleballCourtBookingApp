import { isValidElement } from 'react'
import { Button } from 'react-bootstrap'
import { Inbox } from 'lucide-react'

export function EmptyState({
  icon,
  title = 'Không có dữ liệu',
  description = '',
  actionLabel = '',
  onAction,
  actionVariant = 'primary',
  action = null,
  className = '',
}) {
  let iconElement
  if (isValidElement(icon)) {
    iconElement = icon
  } else if (icon) {
    const IconComponent = icon
    iconElement = <IconComponent size={40} strokeWidth={1.5} />
  } else {
    iconElement = <Inbox size={40} strokeWidth={1.5} />
  }

  return (
    <div
      className={`text-center py-5 px-3 bg-white border rounded-3 ${className}`.trim()}
    >
      <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-light text-secondary p-3 mb-3">
        {iconElement}
      </div>
      <h5 className="fw-semibold text-dark mb-2">{title}</h5>
      {description && (
        <p className="text-muted mb-3 mx-auto" style={{ maxWidth: 460 }}>
          {description}
        </p>
      )}
      {action}
      {!action && actionLabel && typeof onAction === 'function' && (
        <Button variant={actionVariant} onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export default EmptyState
