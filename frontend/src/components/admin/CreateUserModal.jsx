import { useState } from 'react'
import { Alert, Button, Col, Form, InputGroup, Modal, Row, Spinner } from 'react-bootstrap'
import { Formik } from 'formik'
import { Eye, EyeOff, UserPlus } from 'lucide-react'
import { toast } from 'react-toastify'
import adminApi from '../../api/adminApi.js'
import { ROLE_LABELS, ROLES } from '../../utils/constants.js'
import { getErrorMessage, mapApiErrorsToFormik } from '../../utils/errorHelper.js'
import { adminCreateUserSchema } from '../../utils/validationSchemas.js'

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  role: ROLES.OWNER,
}

export function CreateUserModal({ show, onHide, onSuccess }) {
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const handleClose = () => {
    if (submitting) return
    setSubmitError('')
    setShowPassword(false)
    if (typeof onHide === 'function') {
      onHide()
    }
  }

  const handleSubmit = async (values, { setFieldError, resetForm }) => {
    setSubmitError('')
    setSubmitting(true)

    try {
      const createdUser = await adminApi.createUser(values)
      const roleLabel = ROLE_LABELS[createdUser?.role || values.role] || values.role
      toast.success(
        `Đã tạo tài khoản ${roleLabel} "${createdUser?.fullName || values.fullName.trim()}" thành công.`,
      )
      resetForm()
      setShowPassword(false)
      if (typeof onSuccess === 'function') {
        onSuccess(createdUser)
      }
      if (typeof onHide === 'function') {
        onHide()
      }
    } catch (err) {
      const hasFieldErrors = mapApiErrorsToFormik(err, setFieldError)
      if (!hasFieldErrors) {
        setSubmitError(getErrorMessage(err, 'Không thể tạo tài khoản. Vui lòng thử lại.'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      show={show}
      onHide={handleClose}
      centered
      scrollable
      backdrop={submitting ? 'static' : true}
      keyboard={!submitting}
    >
      <Modal.Header closeButton={!submitting}>
        <Modal.Title as="h5" className="d-inline-flex align-items-center gap-2">
          <UserPlus size={20} className="text-primary" />
          <span>Tạo tài khoản mới</span>
        </Modal.Title>
      </Modal.Header>

      {show && (
        <Formik
          initialValues={INITIAL_VALUES}
          validationSchema={adminCreateUserSchema}
          onSubmit={handleSubmit}
        >
          {({
            values,
            errors,
            touched,
            handleChange,
            handleBlur,
            handleSubmit: formikSubmit,
          }) => (
            <Form
              noValidate
              onSubmit={formikSubmit}
              className="d-flex flex-column flex-grow-1 overflow-hidden"
            >
              <Modal.Body>
                {submitError && (
                  <Alert
                    variant="danger"
                    dismissible
                    onClose={() => setSubmitError('')}
                    className="mb-3"
                  >
                    {submitError}
                  </Alert>
                )}

                <Form.Group className="mb-3" controlId="createUserFullName">
                  <Form.Label className="fw-medium">
                    Họ và tên <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="text"
                    name="fullName"
                    placeholder="Ví dụ: Nguyễn Văn An"
                    value={values.fullName}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    isInvalid={Boolean(touched.fullName && errors.fullName)}
                    disabled={submitting}
                    autoComplete="name"
                    maxLength={100}
                  />
                  <Form.Control.Feedback type="invalid">{errors.fullName}</Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-3" controlId="createUserEmail">
                  <Form.Label className="fw-medium">
                    Email <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="email"
                    name="email"
                    placeholder="owner@example.com"
                    value={values.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    isInvalid={Boolean(touched.email && errors.email)}
                    disabled={submitting}
                    autoComplete="email"
                    maxLength={150}
                  />
                  <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
                </Form.Group>

                <Row className="g-3 mb-3">
                  <Col md={6}>
                    <Form.Group controlId="createUserPhone">
                      <Form.Label className="fw-medium">Số điện thoại</Form.Label>
                      <Form.Control
                        type="tel"
                        name="phone"
                        placeholder="0901234567"
                        value={values.phone}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        isInvalid={Boolean(touched.phone && errors.phone)}
                        disabled={submitting}
                        autoComplete="tel"
                        maxLength={11}
                      />
                      <Form.Control.Feedback type="invalid">{errors.phone}</Form.Control.Feedback>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group controlId="createUserRole">
                      <Form.Label className="fw-medium">
                        Vai trò <span className="text-danger">*</span>
                      </Form.Label>
                      <Form.Select
                        name="role"
                        value={values.role}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        isInvalid={Boolean(touched.role && errors.role)}
                        disabled={submitting}
                      >
                        <option value={ROLES.OWNER}>{ROLE_LABELS[ROLES.OWNER]} (OWNER)</option>
                        <option value={ROLES.USER}>{ROLE_LABELS[ROLES.USER]} (USER)</option>
                      </Form.Select>
                      <Form.Control.Feedback type="invalid">{errors.role}</Form.Control.Feedback>
                    </Form.Group>
                  </Col>
                </Row>

                <Form.Group controlId="createUserPassword">
                  <Form.Label className="fw-medium">
                    Mật khẩu khởi tạo <span className="text-danger">*</span>
                  </Form.Label>
                  <InputGroup hasValidation>
                    <Form.Control
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      placeholder="Tối thiểu 6 ký tự"
                      value={values.password}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      isInvalid={Boolean(touched.password && errors.password)}
                      disabled={submitting}
                      autoComplete="new-password"
                      maxLength={100}
                    />
                    <Button
                      variant="outline-secondary"
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={submitting}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </Button>
                    <Form.Control.Feedback type="invalid">{errors.password}</Form.Control.Feedback>
                  </InputGroup>
                  <Form.Text className="text-muted">
                    Tài khoản mới sẽ ở trạng thái hoạt động ngay sau khi tạo.
                  </Form.Text>
                </Form.Group>
              </Modal.Body>

              <Modal.Footer>
                <Button variant="outline-secondary" onClick={handleClose} disabled={submitting}>
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                  className="d-inline-flex align-items-center gap-2"
                >
                  {submitting && (
                    <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                  )}
                  <span>Tạo tài khoản</span>
                </Button>
              </Modal.Footer>
            </Form>
          )}
        </Formik>
      )}
    </Modal>
  )
}

export default CreateUserModal
