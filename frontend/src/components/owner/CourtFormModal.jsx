import { useMemo, useState } from 'react'
import { Alert, Button, Col, Form, Modal, Row, Spinner } from 'react-bootstrap'
import { Formik } from 'formik'
import { AlertTriangle, MapPin } from 'lucide-react'
import { toast } from 'react-toastify'
import ownerApi from '../../api/ownerApi.js'
import { useFetch } from '../../hooks/useFetch.js'
import { COURT_STATUS, COURT_STATUS_CONFIG, FACILITY_STATUS } from '../../utils/constants.js'
import { getErrorMessage, mapApiErrorsToFormik } from '../../utils/errorHelper.js'
import { formatCurrency } from '../../utils/formatCurrency.js'
import { courtSchema } from '../../utils/validationSchemas.js'
import ErrorMessage from '../ErrorMessage.jsx'
import Loading from '../Loading.jsx'

function resolveCourtTypeId(court, courtTypes) {
  if (!court) return ''
  if (court.courtTypeId !== undefined && court.courtTypeId !== null) {
    return String(court.courtTypeId)
  }
  if (court.type && Array.isArray(courtTypes)) {
    const matched = courtTypes.find((item) => item.name === court.type)
    if (matched) return String(matched.id)
  }
  return ''
}

function buildInitialValues(court, defaultFacilityId, courtTypes) {
  if (!court) {
    return {
      facilityId: defaultFacilityId ? String(defaultFacilityId) : '',
      courtTypeId: '',
      name: '',
      surface: '',
      pricePerHour: '',
      imageUrl: '',
      description: '',
      status: COURT_STATUS.ACTIVE,
    }
  }

  const resolvedFacilityId = court.facilityId ?? court.facility?.id ?? ''

  return {
    facilityId: resolvedFacilityId !== '' ? String(resolvedFacilityId) : '',
    courtTypeId: resolveCourtTypeId(court, courtTypes),
    name: court.name || '',
    surface: court.surface || '',
    pricePerHour:
      court.pricePerHour !== undefined && court.pricePerHour !== null
        ? String(court.pricePerHour)
        : '',
    imageUrl: court.imageUrl || '',
    description: court.description || '',
    status: court.status || COURT_STATUS.ACTIVE,
  }
}

export function CourtFormModal({
  show,
  courtId = null,
  initialCourt = null,
  defaultFacilityId = '',
  facilities = [],
  facilitiesLoading = false,
  courtTypes = [],
  courtTypesLoading = false,
  onHide,
  onSuccess,
}) {
  const isEditMode = courtId !== null && courtId !== undefined
  const [submitError, setSubmitError] = useState('')
  const [isSubmittingModal, setIsSubmittingModal] = useState(false)

  const {
    data: fetchedCourt,
    loading: detailLoading,
    error: detailError,
    refetch: refetchDetail,
  } = useFetch(
    ({ signal }) => ownerApi.getOwnerCourtById(courtId, { signal }),
    [show, courtId],
    { enabled: Boolean(show && isEditMode) },
  )

  const activeCourt = isEditMode ? fetchedCourt || initialCourt : null
  const initialValues = useMemo(
    () => buildInitialValues(activeCourt, defaultFacilityId, courtTypes),
    [activeCourt, defaultFacilityId, courtTypes],
  )

  const handleClose = () => {
    if (isSubmittingModal) return
    setSubmitError('')
    if (typeof onHide === 'function') {
      onHide()
    }
  }

  const handleSubmit = async (values, { setFieldError }) => {
    setSubmitError('')
    setIsSubmittingModal(true)

    const payload = {
      ...values,
      facilityId: Number(values.facilityId) || values.facilityId,
      courtTypeId: Number(values.courtTypeId) || values.courtTypeId,
      pricePerHour: Number(values.pricePerHour),
    }

    try {
      const saved = isEditMode
        ? await ownerApi.updateCourt(courtId, payload)
        : await ownerApi.createCourt(payload)

      toast.success(isEditMode ? 'Đã cập nhật thông tin sân.' : 'Đã thêm sân mới thành công.')
      if (typeof onSuccess === 'function') {
        onSuccess(saved)
      }
      if (typeof onHide === 'function') {
        onHide()
      }
    } catch (error) {
      const hasFieldErrors = mapApiErrorsToFormik(error, setFieldError)
      if (!hasFieldErrors) {
        setSubmitError(
          getErrorMessage(
            error,
            isEditMode
              ? 'Không thể cập nhật sân. Vui lòng thử lại.'
              : 'Không thể tạo sân mới. Vui lòng thử lại.',
          ),
        )
      }
    } finally {
      setIsSubmittingModal(false)
    }
  }

  const showDetailLoading = isEditMode && detailLoading && !fetchedCourt
  const showDetailError = isEditMode && detailError && !fetchedCourt

  return (
    <Modal
      show={show}
      onHide={handleClose}
      size="lg"
      centered
      scrollable
      backdrop={isSubmittingModal ? 'static' : true}
      keyboard={!isSubmittingModal}
      onExited={() => setSubmitError('')}
    >
      <Modal.Header closeButton={!isSubmittingModal}>
        <Modal.Title as="h5" className="d-inline-flex align-items-center gap-2">
          <MapPin size={20} className="text-primary" />
          <span>{isEditMode ? 'Chỉnh sửa sân' : 'Thêm sân mới'}</span>
        </Modal.Title>
      </Modal.Header>

      {showDetailLoading ? (
        <Modal.Body>
          <Loading text="Đang tải thông tin sân..." />
        </Modal.Body>
      ) : showDetailError ? (
        <Modal.Body>
          <ErrorMessage
            error={detailError}
            title="Không thể tải thông tin sân"
            onRetry={refetchDetail}
          />
        </Modal.Body>
      ) : (
        <Formik
          initialValues={initialValues}
          validationSchema={courtSchema}
          enableReinitialize
          onSubmit={handleSubmit}
        >
          {({
            values,
            errors,
            touched,
            handleChange,
            handleBlur,
            handleSubmit: onFormSubmit,
            isSubmitting,
          }) => {
            const isSwitchingToMaintenance =
              isEditMode &&
              activeCourt?.status === COURT_STATUS.ACTIVE &&
              values.status === COURT_STATUS.MAINTENANCE

            const numericPrice = Number(values.pricePerHour)
            const formattedPricePreview =
              values.pricePerHour !== '' && !Number.isNaN(numericPrice) && numericPrice > 0
                ? formatCurrency(numericPrice)
                : ''

            return (
              <Form
                noValidate
                onSubmit={onFormSubmit}
                className="d-flex flex-column flex-grow-1 overflow-hidden"
              >
                <Modal.Body>
                  {submitError && (
                    <Alert variant="danger" className="mb-3">
                      {submitError}
                    </Alert>
                  )}

                  <Row className="g-3">
                    <Col xs={12} md={6}>
                      <Form.Group controlId="court-facilityId">
                        <Form.Label className="fw-medium">
                          Cơ sở <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Select
                          name="facilityId"
                          value={values.facilityId}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.facilityId && errors.facilityId)}
                          disabled={isSubmitting || facilitiesLoading || isEditMode}
                        >
                          <option value="">
                            {facilitiesLoading ? 'Đang tải danh sách cơ sở...' : '-- Chọn cơ sở --'}
                          </option>
                          {facilities.map((facility) => (
                            <option key={facility.id} value={String(facility.id)}>
                              {facility.name}
                              {facility.status === FACILITY_STATUS.INACTIVE
                                ? ' (Ngừng hoạt động)'
                                : ''}
                            </option>
                          ))}
                        </Form.Select>
                        <Form.Control.Feedback type="invalid">
                          {errors.facilityId}
                        </Form.Control.Feedback>
                        {isEditMode && (
                          <Form.Text className="text-muted">
                            Không thể chuyển sân sang cơ sở khác sau khi tạo.
                          </Form.Text>
                        )}
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="court-courtTypeId">
                        <Form.Label className="fw-medium">
                          Loại sân <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Select
                          name="courtTypeId"
                          value={values.courtTypeId}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.courtTypeId && errors.courtTypeId)}
                          disabled={isSubmitting || courtTypesLoading}
                        >
                          <option value="">
                            {courtTypesLoading ? 'Đang tải loại sân...' : '-- Chọn loại sân --'}
                          </option>
                          {courtTypes.map((courtType) => (
                            <option key={courtType.id} value={String(courtType.id)}>
                              {courtType.name}
                            </option>
                          ))}
                        </Form.Select>
                        <Form.Control.Feedback type="invalid">
                          {errors.courtTypeId}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="court-name">
                        <Form.Label className="fw-medium">
                          Tên sân <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="name"
                          placeholder="Ví dụ: Sân A1"
                          value={values.name}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.name && errors.name)}
                          disabled={isSubmitting}
                          maxLength={100}
                        />
                        <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="court-pricePerHour">
                        <Form.Label className="fw-medium">
                          Giá theo giờ (VND) <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="number"
                          name="pricePerHour"
                          placeholder="150000"
                          min={1000}
                          step={10000}
                          value={values.pricePerHour}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.pricePerHour && errors.pricePerHour)}
                          disabled={isSubmitting}
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.pricePerHour}
                        </Form.Control.Feedback>
                        {formattedPricePreview && (
                          <Form.Text className="text-muted">
                            Hiển thị: <strong>{formattedPricePreview}</strong> / giờ
                          </Form.Text>
                        )}
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="court-surface">
                        <Form.Label className="fw-medium">Mặt sân</Form.Label>
                        <Form.Control
                          type="text"
                          name="surface"
                          placeholder="Ví dụ: Acrylic, Cushion, Thảm PVC..."
                          value={values.surface}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.surface && errors.surface)}
                          disabled={isSubmitting}
                          maxLength={50}
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.surface}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="court-status">
                        <Form.Label className="fw-medium">
                          Trạng thái <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Select
                          name="status"
                          value={values.status}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.status && errors.status)}
                          disabled={isSubmitting}
                        >
                          <option value={COURT_STATUS.ACTIVE}>
                            {COURT_STATUS_CONFIG[COURT_STATUS.ACTIVE].label}
                          </option>
                          <option value={COURT_STATUS.MAINTENANCE}>
                            {COURT_STATUS_CONFIG[COURT_STATUS.MAINTENANCE].label}
                          </option>
                          <option value={COURT_STATUS.INACTIVE}>
                            {COURT_STATUS_CONFIG[COURT_STATUS.INACTIVE].label}
                          </option>
                        </Form.Select>
                        <Form.Control.Feedback type="invalid">
                          {errors.status}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    {isSwitchingToMaintenance && (
                      <Col xs={12}>
                        <Alert variant="warning" className="d-flex align-items-start gap-2 mb-0 small">
                          <AlertTriangle size={18} className="flex-shrink-0 mt-1" />
                          <div>
                            <div className="fw-semibold">Lưu ý khi chuyển sang Đang bảo trì</div>
                            <div>
                              Sân sẽ tạm ngừng nhận đơn đặt mới trong thời gian bảo trì. Các đơn đặt
                              sân sắp tới đã có vẫn được giữ nguyên — bạn vui lòng chủ động liên hệ
                              người đặt nếu có thay đổi.
                            </div>
                          </div>
                        </Alert>
                      </Col>
                    )}

                    <Col xs={12}>
                      <Form.Group controlId="court-imageUrl">
                        <Form.Label className="fw-medium">Đường dẫn ảnh (URL)</Form.Label>
                        <Form.Control
                          type="url"
                          name="imageUrl"
                          placeholder="https://example.com/court.jpg"
                          value={values.imageUrl}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.imageUrl && errors.imageUrl)}
                          disabled={isSubmitting}
                          maxLength={255}
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.imageUrl}
                        </Form.Control.Feedback>
                        <Form.Text className="text-muted">
                          Để trống nếu muốn sử dụng ảnh mặc định của hệ thống.
                        </Form.Text>
                      </Form.Group>
                    </Col>

                    <Col xs={12}>
                      <Form.Group controlId="court-description">
                        <Form.Label className="fw-medium">Mô tả sân</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          name="description"
                          placeholder="Mái che, hệ thống đèn LED, khoảng cách lề tiêu chuẩn..."
                          value={values.description}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.description && errors.description)}
                          disabled={isSubmitting}
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.description}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>
                  </Row>
                </Modal.Body>

                <Modal.Footer>
                  <Button variant="outline-secondary" onClick={handleClose} disabled={isSubmitting}>
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isSubmitting}
                    className="d-inline-flex align-items-center gap-2"
                  >
                    {isSubmitting && (
                      <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                    )}
                    <span>{isEditMode ? 'Lưu thay đổi' : 'Tạo sân'}</span>
                  </Button>
                </Modal.Footer>
              </Form>
            )
          }}
        </Formik>
      )}
    </Modal>
  )
}

export default CourtFormModal
