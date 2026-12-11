import { useState } from 'react'
import { Alert, Button, Card, Container, Form, InputGroup, Spinner } from 'react-bootstrap'
import { useFormik } from 'formik'
import { Eye, EyeOff, UserPlus } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import authApi from '../api/authApi.js'
import { getErrorMessage, mapApiErrorsToFormik } from '../utils/errorHelper.js'
import { registerSchema } from '../utils/validationSchemas.js'

export function Register() {
  const navigate = useNavigate()
  const location = useLocation()
  const [submitError, setSubmitError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const formik = useFormik({
    initialValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
    validationSchema: registerSchema,
    onSubmit: async (values, { setFieldError }) => {
      setSubmitError('')

      const trimmedPhone = values.phone.trim()
      const payload = {
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
      }

      try {
        await authApi.register(payload)
        toast.success('Đăng ký tài khoản thành công! Vui lòng đăng nhập.')
        navigate('/login', { replace: true, state: location.state })
      } catch (error) {
        const mapped = mapApiErrorsToFormik(error, setFieldError)
        if (!mapped) {
          setSubmitError(getErrorMessage(error, 'Đăng ký thất bại. Vui lòng thử lại.'))
        }
      }
    },
  })

  return (
    <Container className="py-5">
      <div className="d-flex justify-content-center">
        <Card className="border-0 shadow-sm" style={{ maxWidth: 480, width: '100%' }}>
          <Card.Body className="p-4 p-md-5">
            <div className="text-center mb-4">
              <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary p-3 mb-3">
                <UserPlus size={28} strokeWidth={1.75} />
              </div>
              <h1 className="h4 fw-bold mb-1">Đăng ký tài khoản</h1>
              <p className="text-muted small mb-0">
                Tạo tài khoản người chơi để đặt sân Pickleball trực tuyến
              </p>
            </div>

            {submitError && (
              <Alert variant="danger" dismissible onClose={() => setSubmitError('')}>
                {submitError}
              </Alert>
            )}

            <Form noValidate onSubmit={formik.handleSubmit}>
              <Form.Group className="mb-3" controlId="register-fullName">
                <Form.Label className="fw-medium">
                  Họ và tên <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  type="text"
                  name="fullName"
                  placeholder="Nguyễn Văn A"
                  autoComplete="name"
                  maxLength={100}
                  value={formik.values.fullName}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  disabled={formik.isSubmitting}
                  isInvalid={formik.touched.fullName && Boolean(formik.errors.fullName)}
                />
                <Form.Control.Feedback type="invalid">
                  {formik.errors.fullName}
                </Form.Control.Feedback>
              </Form.Group>

              <Form.Group className="mb-3" controlId="register-email">
                <Form.Label className="fw-medium">
                  Email <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  type="email"
                  name="email"
                  placeholder="ban@example.com"
                  autoComplete="email"
                  maxLength={150}
                  value={formik.values.email}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  disabled={formik.isSubmitting}
                  isInvalid={formik.touched.email && Boolean(formik.errors.email)}
                />
                <Form.Control.Feedback type="invalid">{formik.errors.email}</Form.Control.Feedback>
              </Form.Group>

              <Form.Group className="mb-3" controlId="register-phone">
                <Form.Label className="fw-medium">Số điện thoại</Form.Label>
                <Form.Control
                  type="tel"
                  name="phone"
                  placeholder="0901234567 (tùy chọn)"
                  autoComplete="tel"
                  maxLength={11}
                  value={formik.values.phone}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  disabled={formik.isSubmitting}
                  isInvalid={formik.touched.phone && Boolean(formik.errors.phone)}
                />
                <Form.Control.Feedback type="invalid">{formik.errors.phone}</Form.Control.Feedback>
              </Form.Group>

              <Form.Group className="mb-3" controlId="register-password">
                <Form.Label className="fw-medium">
                  Mật khẩu <span className="text-danger">*</span>
                </Form.Label>
                <InputGroup hasValidation>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete="new-password"
                    value={formik.values.password}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    disabled={formik.isSubmitting}
                    isInvalid={formik.touched.password && Boolean(formik.errors.password)}
                  />
                  <Button
                    variant="outline-secondary"
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={formik.isSubmitting}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </Button>
                  <Form.Control.Feedback type="invalid">
                    {formik.errors.password}
                  </Form.Control.Feedback>
                </InputGroup>
              </Form.Group>

              <Form.Group className="mb-4" controlId="register-confirmPassword">
                <Form.Label className="fw-medium">
                  Xác nhận mật khẩu <span className="text-danger">*</span>
                </Form.Label>
                <InputGroup hasValidation>
                  <Form.Control
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder="Nhập lại mật khẩu"
                    autoComplete="new-password"
                    value={formik.values.confirmPassword}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    disabled={formik.isSubmitting}
                    isInvalid={
                      formik.touched.confirmPassword && Boolean(formik.errors.confirmPassword)
                    }
                  />
                  <Button
                    variant="outline-secondary"
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    disabled={formik.isSubmitting}
                    aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </Button>
                  <Form.Control.Feedback type="invalid">
                    {formik.errors.confirmPassword}
                  </Form.Control.Feedback>
                </InputGroup>
              </Form.Group>

              <Button
                type="submit"
                variant="primary"
                className="w-100 d-inline-flex align-items-center justify-content-center gap-2 py-2"
                disabled={formik.isSubmitting}
              >
                {formik.isSubmitting ? (
                  <>
                    <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                    <span>Đang đăng ký...</span>
                  </>
                ) : (
                  <span>Đăng ký</span>
                )}
              </Button>
            </Form>

            <div className="text-center mt-4 small text-muted">
              Đã có tài khoản?{' '}
              <Link to="/login" state={location.state} className="fw-medium text-decoration-none">
                Đăng nhập ngay
              </Link>
            </div>
          </Card.Body>
        </Card>
      </div>
    </Container>
  )
}

export default Register
