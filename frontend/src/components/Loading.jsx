import { Spinner } from 'react-bootstrap'

export function Loading({
  text = 'Đang tải dữ liệu...',
  fullPage = false,
  inline = false,
  size,
  className = '',
}) {
  if (inline) {
    return (
      <span className={`d-inline-flex align-items-center gap-2 ${className}`.trim()}>
        <Spinner animation="border" size={size || 'sm'} role="status" aria-hidden="true" />
        {text && <span>{text}</span>}
      </span>
    )
  }

  return (
    <div
      className={`d-flex flex-column align-items-center justify-content-center text-muted ${
        fullPage ? 'min-vh-100' : 'py-5'
      } ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      <Spinner animation="border" variant="primary" size={size} className="mb-2" />
      {text && <div className="small">{text}</div>}
    </div>
  )
}

export default Loading
