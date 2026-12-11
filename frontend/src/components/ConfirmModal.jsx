import { Button, Modal, Spinner } from 'react-bootstrap'

export function ConfirmModal({
  show,
  title = 'Xác nhận thao tác',
  message = 'Bạn có chắc chắn muốn thực hiện thao tác này?',
  children = null,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  confirmVariant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const handleClose = () => {
    if (loading) return
    if (typeof onCancel === 'function') {
      onCancel()
    }
  }

  const handleConfirm = () => {
    if (loading) return
    if (typeof onConfirm === 'function') {
      onConfirm()
    }
  }

  return (
    <Modal
      show={show}
      onHide={handleClose}
      centered
      backdrop={loading ? 'static' : true}
      keyboard={!loading}
    >
      <Modal.Header closeButton={!loading}>
        <Modal.Title as="h5">{title}</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {message && <p className={children ? 'mb-3' : 'mb-0'}>{message}</p>}
        {children}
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
