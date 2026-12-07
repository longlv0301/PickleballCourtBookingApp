import { useState } from 'react'
import { Button, Form, Modal, Spinner } from 'react-bootstrap'

export function ConfirmModal({
  show,
  title = 'Xác nhận thao tác',
  message = 'Bạn có chắc chắn muốn thực hiện thao tác này?',
  children = null,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  confirmVariant = 'danger',
  loading = false,
  requireReason = false,
  reasonLabel = 'Lý do',
  reasonPlaceholder = 'Nhập lý do...',
  reasonMaxLength = 255,
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')

  const resetReason = () => {
    setReason('')
    setReasonError('')
  }

  const handleClose = () => {
    if (loading) return
    resetReason()
    if (typeof onCancel === 'function') {
      onCancel()
    }
  }

  const handleConfirm = () => {
    if (loading) return

    if (requireReason) {
      const trimmed = reason.trim()
      if (!trimmed) {
        setReasonError('Vui lòng nhập lý do.')
        return
      }
      if (trimmed.length > reasonMaxLength) {
        setReasonError(`Lý do không được vượt quá ${reasonMaxLength} ký tự.`)
        return
      }
      if (typeof onConfirm === 'function') {
        onConfirm(trimmed)
      }
      return
    }

    if (typeof onConfirm === 'function') {
      onConfirm()
    }
  }

  return (
    <Modal
      show={show}
      onHide={handleClose}
      onExited={resetReason}
      centered
      backdrop={loading ? 'static' : true}
      keyboard={!loading}
    >
      <Modal.Header closeButton={!loading}>
        <Modal.Title as="h5">{title}</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {message && <p className={children || requireReason ? 'mb-3' : 'mb-0'}>{message}</p>}
        {children}

        {requireReason && (
          <Form.Group controlId="confirm-modal-reason" className={children ? 'mt-3' : ''}>
            <Form.Label className="fw-medium">
              {reasonLabel} <span className="text-danger">*</span>
            </Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={reason}
              maxLength={reasonMaxLength}
              placeholder={reasonPlaceholder}
              disabled={loading}
              isInvalid={Boolean(reasonError)}
              onChange={(e) => {
                setReason(e.target.value)
                if (reasonError) setReasonError('')
              }}
            />
            <div className="d-flex justify-content-between align-items-start mt-1">
              <Form.Control.Feedback type="invalid" className="d-block">
                {reasonError}
              </Form.Control.Feedback>
              <small className="text-muted ms-auto">
                {reason.length}/{reasonMaxLength}
              </small>
            </div>
          </Form.Group>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button variant="outline-secondary" onClick={handleClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          variant={confirmVariant}
          onClick={handleConfirm}
          disabled={loading}
          className="d-inline-flex align-items-center gap-2"
        >
          {loading && <Spinner animation="border" size="sm" role="status" aria-hidden="true" />}
          <span>{confirmLabel}</span>
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default ConfirmModal
