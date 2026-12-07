import { Alert, Button } from 'react-bootstrap'
import { AlertCircle, RotateCcw } from 'lucide-react'
import { getErrorMessage } from '../utils/errorHelper.js'

export function ErrorMessage({
  error,
  message,
  title = 'Không thể tải dữ liệu',
  onRetry,
  retryLabel = 'Thử lại',
  className = '',
}) {
  const displayMessage =
    message ||
    (typeof error === 'string'
      ? error
      : getErrorMessage(error, 'Đã xảy ra lỗi. Vui lòng thử lại sau.'))

  return (
    <Alert
      variant="danger"
      className={`d-flex flex-column flex-sm-row align-items-start align-items-sm-center justify-content-between gap-3 ${className}`.trim()}
    >
      <div className="d-flex align-items-start gap-2">
        <AlertCircle size={20} className="flex-shrink-0 mt-1" />
        <div>
          {title && <div className="fw-semibold">{title}</div>}
          <div className="small">{displayMessage}</div>
        </div>
      </div>

      {typeof onRetry === 'function' && (
        <Button
          variant="outline-danger"
          size="sm"
          onClick={onRetry}
          className="d-inline-flex align-items-center gap-1 flex-shrink-0"
        >
          <RotateCcw size={15} />
          <span>{retryLabel}</span>
        </Button>
      )}
    </Alert>
  )
}

export default ErrorMessage
