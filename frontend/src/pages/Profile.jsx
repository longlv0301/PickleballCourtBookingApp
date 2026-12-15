import { useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  InputGroup,
  Row,
  Spinner,
} from 'react-bootstrap'
import { useFormik } from 'formik'
import { Eye, EyeOff, KeyRound, Mail, Save, Shield, User } from 'lucide-react'
import { toast } from 'react-toastify'
import authApi from '../api/authApi.js'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import LoyaltyPanel from '../components/LoyaltyPanel.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { useFetch } from '../hooks/useFetch.js'
import { ROLE_LABELS, ROLES, USER_STATUS } from '../utils/constants.js'
import { getErrorMessage, mapApiErrorsToFormik } from '../utils/errorHelper.js'
import { formatDate } from '../utils/formatDate.js'
import { changePasswordSchema, profileSchema } from '../utils/validationSchemas.js'

export function Profile() {
  const { user, updateUser } = useAuth()
  const [profileError, setProfileError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [showPasswords, setShowPasswords] = useState({
    oldPassword: false,
    newPassword: false,
    confirmNewPassword: false,
  })

  const {
    data: fetchedProfile,
    loading,
    error,
    refetch,
    setData: setFetchedProfile,
  } = useFetch(
    async ({ signal }) => {
      const fresh = await authApi.getMe({ signal })
      updateUser(fresh)
      return fresh
    },
    [],
    { initialData: user },
  )

  const profile = fetchedProfile || user

  const profileFormik = useFormik({
    enableReinitialize: true,
    initialValues: {
      fullName: profile?.fullName || '',
      phone: profile?.phone || '',
    },
    validationSchema: profileSchema,
    onSubmit: async (values, { setFieldError }) => {
      setProfileError('')

      const payload = {
        fullName: values.fullName.trim(),
        phone: values.phone.trim() || null,
      }

      try {
        const updated = await authApi.updateMe(payload, { userId: profile?.id })
        const nextUser =
          updated && typeof updated === 'object'
            ? { ...profile, ...updated }
            : { ...profile, ...payload }

        setFetchedProfile(nextUser)
        updateUser(nextUser)
        toast.success('Cập nhật hồ sơ thành công!')
      } catch (err) {
        const mapped = mapApiErrorsToFormik(err, setFieldError)
        if (!mapped) {
          setProfileError(getErrorMessage(err, 'Không thể cập nhật hồ sơ. Vui lòng thử lại.'))
        }
      }
    },
  })

  const passwordFormik = useFormik({
    initialValues: {
      oldPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
    validationSchema: changePasswordSchema,
    onSubmit: async (values, { setFieldError, resetForm }) => {
      setPasswordError('')

      try {
        await authApi.changePassword(
          {
            oldPassword: values.oldPassword,
            newPassword: values.newPassword,
          },
          { userId: profile?.id },
        )
        resetForm()
        toast.success('Đổi mật khẩu thành công!')
      } catch (err) {
        const mapped = mapApiErrorsToFormik(err, setFieldError)
        if (!mapped) {
          setPasswordError(getErrorMessage(err, 'Đổi mật khẩu thất bại. Vui lòng kiểm tra lại.'))
        }
      }
    },
  })

  const togglePasswordVisibility = (field) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  if (loading && !profile) {
    return (
      <Container className="py-5">
        <Loading text="Đang tải thông tin hồ sơ..." />
      </Container>
    )
  }

  return (
    <Container className="py-4 py-md-5">
      <div className="mb-4">
        <h1 className="h3 fw-bold mb-1">Hồ sơ cá nhân</h1>
        <p className="text-muted mb-0">
          Xem thông tin tài khoản, cập nhật họ tên/số điện thoại và đổi mật khẩu
        </p>
      </div>

      {error && (
        <ErrorMessage
          error={error}
          title="Không thể đồng bộ thông tin tài khoản mới nhất"
          onRetry={refetch}
          className="mb-4"
        />
      )}

      {profile?.role !== ROLES.ADMIN && <LoyaltyPanel />}
      <Row className="g-4">
        {/* Thông tin tài khoản (chỉ đọc) */}
        <Col lg={4}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <div className="d-flex align-items-center gap-3 mb-4">
                <div className="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary p-3">
                  <User size={28} strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <h2 className="h5 fw-bold mb-1 text-truncate">
                    {profile?.fullName || 'Chưa cập nhật'}
                  </h2>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    {profile?.role && (
                      <Badge bg="light" text="dark" className="border fw-medium">
                        {ROLE_LABELS[profile.role] || profile.role}
                      </Badge>
                    )}
                    <StatusBadge
                      type="user"
                      status={profile?.status || USER_STATUS.ACTIVE}
                    />
                  </div>
                </div>
              </div>

              <div className="border-top pt-3 d-flex flex-column gap-3 small">
                <div className="d-flex align-items-start gap-2">
                  <Mail size={16} className="text-muted mt-1 flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-muted">Email đăng nhập</div>
                    <div className="fw-medium text-break">{profile?.email || '—'}</div>
                  </div>
                </div>

                <div className="d-flex align-items-start gap-2">
                  <Shield size={16} className="text-muted mt-1 flex-shrink-0" />
                  <div>
                    <div className="text-muted">Vai trò & trạng thái</div>
                    <div className="fw-medium">
                      {ROLE_LABELS[profile?.role] || profile?.role || '—'} ·{' '}
                      {profile?.status === USER_STATUS.LOCKED ? 'Đã khóa' : 'Hoạt động'}
                    </div>
                  </div>
                </div>

                {profile?.createdAt && (
                  <div className="text-muted pt-2 border-top">
                    Ngày tạo tài khoản:{' '}
                    <span className="fw-medium text-dark">{formatDate(profile.createdAt)}</span>
                  </div>
                )}
              </div>

              <div className="mt-3 pt-3 border-top small text-muted">
                Email, vai trò và trạng thái tài khoản chỉ hiển thị để xem và không thể chỉnh sửa
                tại đây.
              </div>
            </Card.Body>
          </Card>
        </Col>

        {/* Form sửa hồ sơ + Form đổi mật khẩu */}
        <Col lg={8}>
          <div className="d-flex flex-column gap-4">
            {/* Cập nhật thông tin cá nhân */}
            <Card className="border-0 shadow-sm">
              <Card.Header className="bg-white py-3 px-4 border-bottom">
                <h2 className="h5 fw-semibold mb-0 d-flex align-items-center gap-2">
                  <User size={18} className="text-primary" />
                  <span>Cập nhật thông tin cá nhân</span>
                </h2>
              </Card.Header>
              <Card.Body className="p-4">
                {profileError && (
                  <Alert variant="danger" dismissible onClose={() => setProfileError('')}>
                    {profileError}
                  </Alert>
                )}

                <Form noValidate onSubmit={profileFormik.handleSubmit}>
                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Group controlId="profile-email-readonly">
                        <Form.Label className="fw-medium">Email</Form.Label>
                        <Form.Control
                          type="email"
                          value={profile?.email || ''}
                          readOnly
                          disabled
                          className="bg-light"
                        />
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group controlId="profile-role-readonly">
                        <Form.Label className="fw-medium">Vai trò</Form.Label>
                        <Form.Control
                          type="text"
                          value={ROLE_LABELS[profile?.role] || profile?.role || ''}
                          readOnly
                          disabled
                          className="bg-light"
                        />
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group controlId="profile-fullName">
                        <Form.Label className="fw-medium">
                          Họ và tên <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          name="fullName"
                          placeholder="Nhập họ và tên"
                          maxLength={100}
                          value={profileFormik.values.fullName}
                          onChange={profileFormik.handleChange}
                          onBlur={profileFormik.handleBlur}
                          disabled={profileFormik.isSubmitting}
                          isInvalid={
                            profileFormik.touched.fullName &&
                            Boolean(profileFormik.errors.fullName)
                          }
                        />
                        <Form.Control.Feedback type="invalid">
                          {profileFormik.errors.fullName}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group controlId="profile-phone">
                        <Form.Label className="fw-medium">Số điện thoại</Form.Label>
                        <Form.Control
                          type="tel"
                          name="phone"
                          placeholder="0901234567 (tùy chọn)"
                          maxLength={11}
                          value={profileFormik.values.phone}
                          onChange={profileFormik.handleChange}
                          onBlur={profileFormik.handleBlur}
                          disabled={profileFormik.isSubmitting}
                          isInvalid={
                            profileFormik.touched.phone && Boolean(profileFormik.errors.phone)
                          }
                        />
                        <Form.Control.Feedback type="invalid">
                          {profileFormik.errors.phone}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>
                  </Row>

                  <div className="d-flex justify-content-end mt-4">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={!profileFormik.dirty || profileFormik.isSubmitting}
                      className="d-inline-flex align-items-center gap-2"
                    >
                      {profileFormik.isSubmitting ? (
                        <>
                          <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                          <span>Đang lưu...</span>
                        </>
                      ) : (
                        <>
                          <Save size={16} />
                          <span>Lưu thay đổi</span>
                        </>
                      )}
                    </Button>
                  </div>
                </Form>
              </Card.Body>
            </Card>

            {/* Đổi mật khẩu */}
            <Card className="border-0 shadow-sm">
              <Card.Header className="bg-white py-3 px-4 border-bottom">
                <h2 className="h5 fw-semibold mb-0 d-flex align-items-center gap-2">
                  <KeyRound size={18} className="text-primary" />
                  <span>Đổi mật khẩu</span>
                </h2>
              </Card.Header>
              <Card.Body className="p-4">
                {passwordError && (
                  <Alert variant="danger" dismissible onClose={() => setPasswordError('')}>
                    {passwordError}
                  </Alert>
                )}

                <Form noValidate onSubmit={passwordFormik.handleSubmit}>
                  <Row className="g-3">
                    <Col xs={12}>
                      <Form.Group controlId="profile-oldPassword">
                        <Form.Label className="fw-medium">
                          Mật khẩu hiện tại <span className="text-danger">*</span>
                        </Form.Label>
                        <InputGroup hasValidation>
                          <Form.Control
                            type={showPasswords.oldPassword ? 'text' : 'password'}
                            name="oldPassword"
                            placeholder="Nhập mật khẩu hiện tại"
                            autoComplete="current-password"
                            value={passwordFormik.values.oldPassword}
                            onChange={passwordFormik.handleChange}
                            onBlur={passwordFormik.handleBlur}
                            disabled={passwordFormik.isSubmitting}
                            isInvalid={
                              passwordFormik.touched.oldPassword &&
                              Boolean(passwordFormik.errors.oldPassword)
                            }
                          />
                          <Button
                            variant="outline-secondary"
                            type="button"
                            onClick={() => togglePasswordVisibility('oldPassword')}
                            disabled={passwordFormik.isSubmitting}
                            aria-label={
                              showPasswords.oldPassword
                                ? 'Ẩn mật khẩu hiện tại'
                                : 'Hiện mật khẩu hiện tại'
                            }
                          >
                            {showPasswords.oldPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </Button>
                          <Form.Control.Feedback type="invalid">
                            {passwordFormik.errors.oldPassword}
                          </Form.Control.Feedback>
                        </InputGroup>
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group controlId="profile-newPassword">
                        <Form.Label className="fw-medium">
                          Mật khẩu mới <span className="text-danger">*</span>
                        </Form.Label>
                        <InputGroup hasValidation>
                          <Form.Control
                            type={showPasswords.newPassword ? 'text' : 'password'}
                            name="newPassword"
                            placeholder="Tối thiểu 6 ký tự"
                            autoComplete="new-password"
                            value={passwordFormik.values.newPassword}
                            onChange={passwordFormik.handleChange}
                            onBlur={passwordFormik.handleBlur}
                            disabled={passwordFormik.isSubmitting}
                            isInvalid={
                              passwordFormik.touched.newPassword &&
                              Boolean(passwordFormik.errors.newPassword)
                            }
                          />
                          <Button
                            variant="outline-secondary"
                            type="button"
                            onClick={() => togglePasswordVisibility('newPassword')}
                            disabled={passwordFormik.isSubmitting}
                            aria-label={
                              showPasswords.newPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'
                            }
                          >
                            {showPasswords.newPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </Button>
                          <Form.Control.Feedback type="invalid">
                            {passwordFormik.errors.newPassword}
                          </Form.Control.Feedback>
                        </InputGroup>
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group controlId="profile-confirmNewPassword">
                        <Form.Label className="fw-medium">
                          Xác nhận mật khẩu mới <span className="text-danger">*</span>
                        </Form.Label>
                        <InputGroup hasValidation>
                          <Form.Control
                            type={showPasswords.confirmNewPassword ? 'text' : 'password'}
                            name="confirmNewPassword"
                            placeholder="Nhập lại mật khẩu mới"
                            autoComplete="new-password"
                            value={passwordFormik.values.confirmNewPassword}
                            onChange={passwordFormik.handleChange}
                            onBlur={passwordFormik.handleBlur}
                            disabled={passwordFormik.isSubmitting}
                            isInvalid={
                              passwordFormik.touched.confirmNewPassword &&
                              Boolean(passwordFormik.errors.confirmNewPassword)
                            }
                          />
                          <Button
                            variant="outline-secondary"
                            type="button"
                            onClick={() => togglePasswordVisibility('confirmNewPassword')}
                            disabled={passwordFormik.isSubmitting}
                            aria-label={
                              showPasswords.confirmNewPassword
                                ? 'Ẩn mật khẩu xác nhận'
                                : 'Hiện mật khẩu xác nhận'
                            }
                          >
                            {showPasswords.confirmNewPassword ? (
                              <EyeOff size={16} />
                            ) : (
                              <Eye size={16} />
                            )}
                          </Button>
                          <Form.Control.Feedback type="invalid">
                            {passwordFormik.errors.confirmNewPassword}
                          </Form.Control.Feedback>
                        </InputGroup>
                      </Form.Group>
                    </Col>
                  </Row>

                  <div className="d-flex justify-content-end mt-4">
                    <Button
                      type="submit"
                      variant="outline-primary"
                      disabled={passwordFormik.isSubmitting}
                      className="d-inline-flex align-items-center gap-2"
                    >
                      {passwordFormik.isSubmitting ? (
                        <>
                          <Spinner animation="border" size="sm" role="status" aria-hidden="true" />
                          <span>Đang đổi mật khẩu...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound size={16} />
                          <span>Đổi mật khẩu</span>
                        </>
                      )}
                    </Button>
                  </div>
                </Form>
              </Card.Body>
            </Card>
          </div>
        </Col>
      </Row>
    </Container>
  )
}

export default Profile
