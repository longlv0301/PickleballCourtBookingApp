import { useState } from 'react'
import { Alert, Button, Card, Container, Form, InputGroup, Spinner } from 'react-bootstrap'
import { useFormik } from 'formik'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { useAuth } from '../hooks/useAuth.js'
import { ROLE_DEFAULT_ROUTE } from '../utils/constants.js'
import { getErrorMessage, mapApiErrorsToFormik } from '../utils/errorHelper.js'
import { loginSchema } from '../utils/validationSchemas.js'

function resolvePostLoginTarget(locationState, role) {
  const from = locationState?.from
  if (from && from !== '/login' && from !== '/register') {
    if (typeof from === 'string') {
      return {
        to: from,
        state: locationState?.bookingDraft
          ? { bookingDraft: locationState.bookingDraft }
          : undefined,
      }
    }

    if (
      typeof from === 'object' &&
      from.pathname &&
      from.pathname !== '/login' &&
      from.pathname !== '/register'
    ) {
      const to = `${from.pathname}${from.search || ''}${from.hash || ''}`
      const state = locationState?.bookingDraft
        ? { ...(from.state || {}), bookingDraft: locationState.bookingDraft }
        : from.state
      return { to, state }
    }
  }

  return {
    to: ROLE_DEFAULT_ROUTE[role] || '/',
    state: undefined,
  }
}

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [submitError, setSubmitError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const formik = useFormik({
    initialValues: {
      email: '',
      password: '',
    },
    validationSchema: loginSchema,
    onSubmit: async (values, { setFieldError }) => {
      setSubmitError('')

      try {
        const data = await login({
          email: values.email.trim().toLowerCase(),
          password: values.password,
        })

        const userRole = data?.user?.role
        const { to, state } = resolvePostLoginTarget(location.state, userRole)

        toast.success('Đăng nhập thành công!')
        navigate(to, { replace: true, state })
      } catch (error) {
        const mapped = mapApiErrorsToFormik(error, setFieldError)
        if (!mapped) {
          setSubmitError(getErrorMessage(error, 'Đăng nhập thất bại. Vui lòng thử lại.'))
        }
      }
    },
  })

  return (
    <Container className="py-5">
      <div className="d-flex justify-content-center">
        <Card className="border-0 shadow-sm" style={{ maxWidth: 440, width: '100%' }}>
          <Card.Body className="p-4 p-md-5">
            <div className="text-center mb-4">
              <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary p-3 mb-3">
                <LogIn size={28} strokeWidth={1.75} />
              </div>
              <h1 className="h4 fw-bold mb-1">Đăng nhập</h1>
              <p className="text-muted small mb-0">
                Đăng nhập để đặt sân và quản lý lịch đặt của bạn
              </p>
            </div>

            {location.state?.bookingDraft && (
              <Alert variant="info" className="small py-2 px-3">
                Vui lòng đăng nhập để tiếp tục đặt sân. Lựa chọn ngày và khung giờ của bạn sẽ được
                tự động khôi phục.
              </Alert>
            )}

            {submitError && (
              <Alert variant="danger" dismissible onClose={() => setSubmitError('')}>
                {submitError}
              </Alert>
            )}

            <Form noValidate onSubmit={formik.handleSubmit}>
              <Form.Group className="mb-3" controlId="login-email">
                <Form.Label className="fw-medium">
                  Email <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  type="email"
                  name="email"
                  placeholder="ban@example.com"
                  autoComplete="email"
                  value={formik.values.email}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  disabled={formik.isSubmitting}
                  isInvalid={formik.touched.email && Boolean(formik.errors.email)}
                />
                <Form.Control.Feedback type="invalid">{formik.errors.email}</Form.Control.Feedback>
              </Form.Group>

              <Form.Group className="mb-4" controlId="login-password">
                <Form.Label className="fw-medium">
                  Mật khẩu <span className="text-danger">*</span>
                </Form.Label>
                <InputGroup hasValidation>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Nhập mật khẩu"
                    autoComplete="current-password"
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

              <Button
                type="submit"
                variant="primary"
                className="w-100 d-inline-flex align-items-center justify-content-center gap-2 py-2"
                disabled={formik.isSubmitting}
              >
                {formik.isSubmitting ? (
                  <>
                    <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                    <span>Đang đăng nhập...</span>
                  </>
                ) : (
                  <span>Đăng nhập</span>
                )}
              </Button>
            </Form>

            <div className="text-center mt-4 small text-muted">
              Chưa có tài khoản?{' '}
              <Link
                to="/register"
                state={location.state}
                className="fw-medium text-decoration-none"
              >
                Đăng ký ngay
              </Link>
            </div>
          </Card.Body>
        </Card>
      </div>
    </Container>
  )
}

export default Login
