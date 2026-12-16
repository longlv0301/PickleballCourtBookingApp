import { useMemo, useState } from 'react'
import { Alert, Button, Col, Form, Modal, Row, Spinner } from 'react-bootstrap'
import { Formik } from 'formik'
import { AlertTriangle, Building2 } from 'lucide-react'
import { toast } from 'react-toastify'
import ownerApi from '../../api/ownerApi.js'
import { useFetch } from '../../hooks/useFetch.js'
import { FACILITY_STATUS, FACILITY_STATUS_CONFIG } from '../../utils/constants.js'
import { getErrorMessage, mapApiErrorsToFormik } from '../../utils/errorHelper.js'
import { facilitySchema } from '../../utils/validationSchemas.js'
import ErrorMessage from '../ErrorMessage.jsx'
import Loading from '../Loading.jsx'

const DEFAULT_CITY = 'TP. Hồ Chí Minh'

function buildInitialValues(facility) {
  if (!facility) {
    return {
      name: '',
      address: '',
      district: '',
      city: DEFAULT_CITY,
      phone: '',
      openTime: '06:00',
      closeTime: '22:00',
      description: '',
      imageUrl: '',
      status: FACILITY_STATUS.ACTIVE,
    }
  }

  return {
    name: facility.name || '',
    address: facility.address || '',
    district: facility.district || '',
    city: facility.city || DEFAULT_CITY,
    phone: facility.phone || '',
    openTime: facility.openTime || '06:00',
    closeTime: facility.closeTime || '22:00',
    description: facility.description || '',
    imageUrl: facility.imageUrl || '',
    status: facility.status || FACILITY_STATUS.ACTIVE,
  }
}

export function FacilityFormModal({
  show,
  facilityId = null,
  initialFacility = null,
  districts = [],
  districtsLoading = false,
  onHide,
  onSuccess,
}) {
  const isEditMode = facilityId !== null && facilityId !== undefined
  const [submitError, setSubmitError] = useState('')
  const [isSubmittingModal, setIsSubmittingModal] = useState(false)

  const {
    data: fetchedFacility,
    loading: detailLoading,
    error: detailError,
    refetch: refetchDetail,
  } = useFetch(
    ({ signal }) => ownerApi.getOwnerFacilityById(facilityId, { signal }),
    [show, facilityId],
    { enabled: Boolean(show && isEditMode) },
  )

  const activeFacility = isEditMode ? fetchedFacility || initialFacility : null
  const initialValues = useMemo(() => buildInitialValues(activeFacility), [activeFacility])

  const districtOptions = useMemo(() => {
    const list = Array.isArray(districts) ? [...districts] : []
    const currentDistrict = activeFacility?.district?.trim()
    if (currentDistrict && !list.includes(currentDistrict)) {
      list.unshift(currentDistrict)
    }
    return list
  }, [districts, activeFacility])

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

    try {
      const saved = isEditMode
        ? await ownerApi.updateFacility(facilityId, values)
        : await ownerApi.createFacility(values)

      toast.success(isEditMode ? 'Đã cập nhật thông tin cơ sở.' : 'Đã thêm cơ sở mới thành công.')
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
              ? 'Không thể cập nhật cơ sở. Vui lòng thử lại.'
              : 'Không thể tạo cơ sở mới. Vui lòng thử lại.',
          ),
        )
      }
    } finally {
      setIsSubmittingModal(false)
    }
  }

  const showDetailLoading = isEditMode && detailLoading && !fetchedFacility
  const showDetailError = isEditMode && detailError && !fetchedFacility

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
          <Building2 size={20} className="text-primary" />
          <span>{isEditMode ? 'Chỉnh sửa cơ sở' : 'Thêm cơ sở mới'}</span>
        </Modal.Title>
      </Modal.Header>

      {showDetailLoading ? (
        <Modal.Body>
          <Loading text="Đang tải thông tin cơ sở..." />
        </Modal.Body>
      ) : showDetailError ? (
        <Modal.Body>
          <ErrorMessage
            error={detailError}
            title="Không thể tải thông tin cơ sở"
            onRetry={refetchDetail}
          />
        </Modal.Body>
      ) : (
        <Formik
          initialValues={initialValues}
          validationSchema={facilitySchema}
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
            const isSwitchingToInactive =
              isEditMode &&
              activeFacility?.status === FACILITY_STATUS.ACTIVE &&
              values.status === FACILITY_STATUS.INACTIVE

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
                    <Col xs={12}>
                      <Form.Group controlId="facility-name">
                        <Form.Label className="fw-medium">
                          Tên cơ sở <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="name"
                          placeholder="Ví dụ: Pickle Hub Quận 1"
                          value={values.name}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.name && errors.name)}
                          disabled={isSubmitting}
                          maxLength={150}
                        />
                        <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="facility-district">
                        <Form.Label className="fw-medium">
                          Quận/huyện <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="district"
                          list="facility-district-options"
                          placeholder={
                            districtsLoading
                              ? 'Đang tải gợi ý quận/huyện...'
                              : 'Ví dụ: Quận 1, Cầu Giấy...'
                          }
                          value={values.district}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.district && errors.district)}
                          disabled={isSubmitting}
                          maxLength={100}
                        />
                        <datalist id="facility-district-options">
                          {districtOptions.map((district) => (
                            <option key={district} value={district} />
                          ))}
                        </datalist>
                        <Form.Control.Feedback type="invalid">
                          {errors.district}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="facility-city">
                        <Form.Label className="fw-medium">
                          Tỉnh/thành phố <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="city"
                          placeholder="TP. Hồ Chí Minh"
                          value={values.city}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.city && errors.city)}
                          disabled={isSubmitting}
                          maxLength={100}
                        />
                        <Form.Control.Feedback type="invalid">{errors.city}</Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12}>
                      <Form.Group controlId="facility-address">
                        <Form.Label className="fw-medium">
                          Địa chỉ <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="address"
                          placeholder="Số nhà, tên đường, phường..."
                          value={values.address}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.address && errors.address)}
                          disabled={isSubmitting}
                          maxLength={255}
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.address}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="facility-openTime">
                        <Form.Label className="fw-medium">Giờ mở cửa</Form.Label>
                        <Form.Control
                          type="time"
                          name="openTime"
                          value={values.openTime}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.openTime && errors.openTime)}
                          disabled={isSubmitting}
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.openTime}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="facility-closeTime">
                        <Form.Label className="fw-medium">Giờ đóng cửa</Form.Label>
                        <Form.Control
                          type="time"
                          name="closeTime"
                          value={values.closeTime}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.closeTime && errors.closeTime)}
                          disabled={isSubmitting}
                        />
                        <Form.Control.Feedback type="invalid">
                          {errors.closeTime}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="facility-phone">
                        <Form.Label className="fw-medium">Số điện thoại liên hệ</Form.Label>
                        <Form.Control
                          type="tel"
                          name="phone"
                          placeholder="0901234567"
                          value={values.phone}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          isInvalid={Boolean(touched.phone && errors.phone)}
                          disabled={isSubmitting}
                          maxLength={11}
                        />
                        <Form.Control.Feedback type="invalid">{errors.phone}</Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col xs={12} md={6}>
                      <Form.Group controlId="facility-status">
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
                          <option value={FACILITY_STATUS.ACTIVE}>
                            {FACILITY_STATUS_CONFIG[FACILITY_STATUS.ACTIVE].label}
                          </option>
                          <option value={FACILITY_STATUS.INACTIVE}>
                            {FACILITY_STATUS_CONFIG[FACILITY_STATUS.INACTIVE].label}
                          </option>
                        </Form.Select>
                        <Form.Control.Feedback type="invalid">
                          {errors.status}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    {isSwitchingToInactive && (
                      <Col xs={12}>
                        <Alert variant="warning" className="d-flex align-items-start gap-2 mb-0 small">
                          <AlertTriangle size={18} className="flex-shrink-0 mt-1" />
                          <div>
                            <div className="fw-semibold">Lưu ý khi chuyển sang Ngừng hoạt động</div>
                            <div>
                              Cơ sở và các sân trực thuộc sẽ bị ẩn khỏi trang tìm kiếm và không nhận
                              đặt mới. Các đơn đặt sân sắp tới đã có vẫn được giữ nguyên — bạn vui
                              lòng chủ động liên hệ người đặt nếu có thay đổi.
                            </div>
                          </div>
                        </Alert>
                      </Col>
                    )}

                    <Col xs={12}>
                      <Form.Group controlId="facility-imageUrl">
                        <Form.Label className="fw-medium">Đường dẫn ảnh (URL)</Form.Label>
                        <Form.Control
                          type="url"
                          name="imageUrl"
                          placeholder="https://example.com/facility.jpg"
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
                      <Form.Group controlId="facility-description">
                        <Form.Label className="fw-medium">Mô tả cơ sở</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          name="description"
                          placeholder="Giới thiệu tiện ích, bãi giữ xe, mái che, ánh sáng..."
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
                    <span>{isEditMode ? 'Lưu thay đổi' : 'Tạo cơ sở'}</span>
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

export default FacilityFormModal
