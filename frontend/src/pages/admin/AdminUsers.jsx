import { useEffect, useState } from 'react'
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
  Table,
} from 'react-bootstrap'
import {
  ArrowLeftRight,
  Lock,
  Mail,
  Phone,
  RotateCcw,
  Search,
  Shield,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import adminApi from '../../api/adminApi.js'
import CreateUserModal from '../../components/admin/CreateUserModal.jsx'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import PaginationBar from '../../components/PaginationBar.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useFetch } from '../../hooks/useFetch.js'
import {
  DEFAULT_TABLE_PAGE_SIZE,
  ROLE_LABELS,
  ROLES,
  USER_STATUS,
  USER_STATUS_CONFIG,
} from '../../utils/constants.js'
import { getErrorMessage } from '../../utils/errorHelper.js'
import { formatDate } from '../../utils/formatDate.js'

const VALID_ROLES = new Set(Object.values(ROLES))
const VALID_STATUSES = new Set(Object.values(USER_STATUS))

const ROLE_BADGE_CONFIG = {
  [ROLES.ADMIN]: { bg: 'dark', text: 'white' },
  [ROLES.OWNER]: { bg: 'info', text: 'dark' },
  [ROLES.USER]: { bg: 'secondary', text: 'white' },
}

function parsePageParam(rawValue) {
  const parsed = Number.parseInt(rawValue || '0', 10)
  return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed
}

export function AdminUsers() {
  const { user: currentUser } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const keywordParam = searchParams.get('keyword') || ''
  const roleRaw = searchParams.get('role') || ''
  const roleParam = VALID_ROLES.has(roleRaw) ? roleRaw : ''
  const statusRaw = searchParams.get('status') || ''
  const statusParam = VALID_STATUSES.has(statusRaw) ? statusRaw : ''
  const pageParam = parsePageParam(searchParams.get('page'))

  const [keywordInput, setKeywordInput] = useState(keywordParam)
  const [showCreateModal, setShowCreateModal] = useState(false)

  // { type: 'role' | 'status', user, nextValue }
  const [confirmAction, setConfirmAction] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)

  const updateQueryParams = (updates, { resetPage = true } = {}) => {
    const next = new URLSearchParams(searchParams)

    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || value === null || value === '') {
        next.delete(key)
      } else {
        next.set(key, String(value))
      }
    }

    if (resetPage) {
      next.delete('page')
    }

    setSearchParams(next, { replace: true })
  }

  // Debounce từ khóa tìm kiếm 400ms
  useEffect(() => {
    const trimmed = keywordInput.trim()
    if (trimmed === keywordParam) return undefined

    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams)
      if (trimmed) {
        next.set('keyword', trimmed)
      } else {
        next.delete('keyword')
      }
      next.delete('page')
      setSearchParams(next, { replace: true })
    }, 400)

    return () => clearTimeout(timer)
  }, [keywordInput, keywordParam, searchParams, setSearchParams])

  const {
    data: usersPage,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) =>
      adminApi.getUsers(
        {
          keyword: keywordParam,
          role: roleParam,
          status: statusParam,
          page: pageParam,
          size: DEFAULT_TABLE_PAGE_SIZE,
        },
        { signal },
      ),
    [keywordParam, roleParam, statusParam, pageParam],
  )

  const users = Array.isArray(usersPage?.content) ? usersPage.content : []
  const currentPage = typeof usersPage?.page === 'number' ? usersPage.page : pageParam
  const totalPages = typeof usersPage?.totalPages === 'number' ? usersPage.totalPages : 0
  const totalElements =
    typeof usersPage?.totalElements === 'number' ? usersPage.totalElements : users.length
  const pageSize =
    typeof usersPage?.size === 'number' ? usersPage.size : DEFAULT_TABLE_PAGE_SIZE

  const hasActiveFilters = Boolean(keywordParam || roleParam || statusParam)

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    updateQueryParams({ keyword: keywordInput.trim() }, { resetPage: true })
  }

  const handleResetFilters = () => {
    setKeywordInput('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const handlePageChange = (nextPage) => {
    updateQueryParams({ page: nextPage > 0 ? nextPage : '' }, { resetPage: false })
  }

  const handleCreateSuccess = () => {
    if (pageParam !== 0) {
      updateQueryParams({ page: '' }, { resetPage: false })
      return
    }
    refetch()
  }

  const handleOpenRoleConfirm = (targetUser) => {
    const nextRole = targetUser.role === ROLES.OWNER ? ROLES.USER : ROLES.OWNER
    setConfirmAction({
      type: 'role',
      user: targetUser,
      nextValue: nextRole,
    })
  }

  const handleOpenStatusConfirm = (targetUser) => {
    const nextStatus =
      targetUser.status === USER_STATUS.LOCKED ? USER_STATUS.ACTIVE : USER_STATUS.LOCKED
    setConfirmAction({
      type: 'status',
      user: targetUser,
      nextValue: nextStatus,
    })
  }

  const handleCloseConfirm = () => {
    if (actionLoading) return
    setConfirmAction(null)
  }

  const handleExecuteConfirm = async () => {
    if (!confirmAction || actionLoading) return
    const { type, user: targetUser, nextValue } = confirmAction

    setActionLoading(true)
    try {
      if (type === 'role') {
        await adminApi.updateUserRole(targetUser.id, nextValue)
        const nextRoleLabel = ROLE_LABELS[nextValue] || nextValue
        toast.success(`Đã đổi vai trò của "${targetUser.fullName}" sang ${nextRoleLabel}.`)
      } else {
        await adminApi.updateUserStatus(targetUser.id, nextValue)
        const actionText = nextValue === USER_STATUS.LOCKED ? 'khóa' : 'mở khóa'
        toast.success(`Đã ${actionText} tài khoản "${targetUser.fullName}".`)
      }

      setConfirmAction(null)
      refetch()
    } catch (err) {
      const fallback =
        type === 'role'
          ? 'Không thể đổi vai trò tài khoản. Vui lòng thử lại.'
          : 'Không thể cập nhật trạng thái tài khoản. Vui lòng thử lại.'
      toast.error(getErrorMessage(err, fallback))
      setConfirmAction(null)
    } finally {
      setActionLoading(false)
    }
  }

  const renderConfirmContent = () => {
    if (!confirmAction) return null
    const { type, user: targetUser, nextValue } = confirmAction

    if (type === 'role') {
      const isDemotingOwner = targetUser.role === ROLES.OWNER && nextValue === ROLES.USER
      return {
        title: isDemotingOwner ? 'Hạ quyền Chủ sân' : 'Nâng quyền lên Chủ sân',
        message: `Bạn có chắc chắn muốn đổi vai trò của "${targetUser.fullName}" (${targetUser.email}) từ ${ROLE_LABELS[targetUser.role] || targetUser.role} sang ${ROLE_LABELS[nextValue] || nextValue}?`,
        confirmLabel: isDemotingOwner ? 'Hạ về Người chơi' : 'Nâng lên Chủ sân',
        confirmVariant: isDemotingOwner ? 'warning' : 'primary',
        children: isDemotingOwner ? (
          <Alert variant="warning" className="mb-0 small">
            Hệ thống sẽ chặn hạ quyền nếu chủ sân này vẫn còn cơ sở đang hoạt động hoặc đơn đặt sân
            sắp tới (chờ thanh toán / đã xác nhận).
          </Alert>
        ) : null,
      }
    }

    const isLocking = nextValue === USER_STATUS.LOCKED
    const isLockingUser = isLocking && targetUser.role === ROLES.USER
    const isLockingOwner = isLocking && targetUser.role === ROLES.OWNER

    return {
      title: isLocking ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
      message: isLocking
        ? `Bạn có chắc chắn muốn khóa tài khoản "${targetUser.fullName}" (${targetUser.email})? Người dùng này sẽ bị đăng xuất và không thể đăng nhập lại cho đến khi được mở khóa.`
        : `Bạn có chắc chắn muốn mở khóa tài khoản "${targetUser.fullName}" (${targetUser.email})?`,
      confirmLabel: isLocking ? 'Khóa tài khoản' : 'Mở khóa',
      confirmVariant: isLocking ? 'danger' : 'success',
      children: isLockingUser ? (
        <Alert variant="warning" className="mb-0 small">
          Lưu ý: Mọi đơn đặt sân đang chờ thanh toán (PENDING) của người chơi này sẽ tự động bị hủy.
        </Alert>
      ) : isLockingOwner ? (
        <Alert variant="warning" className="mb-0 small">
          Lưu ý: Các cơ sở của chủ sân này sẽ bị ẩn khỏi danh sách công khai; các đơn đặt sân hiện
          có vẫn được giữ nguyên.
        </Alert>
      ) : null,
    }
  }

  const confirmModalProps = renderConfirmContent()

  return (
    <Container className="py-4">
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1 d-inline-flex align-items-center gap-2">
            <Users size={26} className="text-primary" />
            <span>Quản lý tài khoản</span>
          </h1>
          <p className="text-muted mb-0">
            Tìm kiếm, tạo tài khoản chủ sân/người chơi, phân quyền và quản lý trạng thái tài khoản
            trên toàn hệ thống.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => setShowCreateModal(true)}
          className="d-inline-flex align-items-center justify-content-center gap-2 align-self-start align-self-md-center"
        >
          <UserPlus size={18} />
          <span>Tạo tài khoản</span>
        </Button>
      </div>

      {/* Bộ lọc & tìm kiếm */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body>
          <Form onSubmit={handleSearchSubmit}>
            <Row className="g-3 align-items-end">
              <Col md={5} lg={5}>
                <Form.Label htmlFor="adminUserKeyword" className="small fw-medium text-muted">
                  Tìm kiếm theo tên hoặc email
                </Form.Label>
                <InputGroup>
                  <Form.Control
                    id="adminUserKeyword"
                    type="search"
                    placeholder="Nhập họ tên hoặc email..."
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                  />
                  <Button
                    variant="outline-primary"
                    type="submit"
                    aria-label="Tìm kiếm tài khoản"
                    className="d-inline-flex align-items-center gap-1"
                  >
                    <Search size={16} />
                    <span className="d-none d-sm-inline">Tìm</span>
                  </Button>
                </InputGroup>
              </Col>

              <Col sm={6} md={3} lg={2}>
                <Form.Label htmlFor="adminUserRoleFilter" className="small fw-medium text-muted">
                  Vai trò
                </Form.Label>
                <Form.Select
                  id="adminUserRoleFilter"
                  value={roleParam}
                  onChange={(e) => updateQueryParams({ role: e.target.value }, { resetPage: true })}
                >
                  <option value="">Tất cả vai trò</option>
                  <option value={ROLES.USER}>{ROLE_LABELS[ROLES.USER]}</option>
                  <option value={ROLES.OWNER}>{ROLE_LABELS[ROLES.OWNER]}</option>
                  <option value={ROLES.ADMIN}>{ROLE_LABELS[ROLES.ADMIN]}</option>
                </Form.Select>
              </Col>

              <Col sm={6} md={2} lg={3}>
                <Form.Label htmlFor="adminUserStatusFilter" className="small fw-medium text-muted">
                  Trạng thái
                </Form.Label>
                <Form.Select
                  id="adminUserStatusFilter"
                  value={statusParam}
                  onChange={(e) =>
                    updateQueryParams({ status: e.target.value }, { resetPage: true })
                  }
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value={USER_STATUS.ACTIVE}>
                    {USER_STATUS_CONFIG[USER_STATUS.ACTIVE].label}
                  </option>
                  <option value={USER_STATUS.LOCKED}>
                    {USER_STATUS_CONFIG[USER_STATUS.LOCKED].label}
                  </option>
                </Form.Select>
              </Col>

              <Col md={2} lg={2} className="d-grid">
                <Button
                  variant="outline-secondary"
                  type="button"
                  onClick={handleResetFilters}
                  disabled={!hasActiveFilters && !keywordInput}
                  className="d-inline-flex align-items-center justify-content-center gap-1"
                >
                  <RotateCcw size={15} />
                  <span>Xóa lọc</span>
                </Button>
              </Col>
            </Row>
          </Form>
        </Card.Body>
      </Card>

      {/* Danh sách tài khoản */}
      {loading && !usersPage ? (
        <Loading text="Đang tải danh sách tài khoản..." />
      ) : error ? (
        <ErrorMessage
          error={error}
          title="Không thể tải danh sách tài khoản"
          onRetry={refetch}
        />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title={hasActiveFilters ? 'Không tìm thấy tài khoản phù hợp' : 'Chưa có tài khoản nào'}
          description={
            hasActiveFilters
              ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc bỏ bớt bộ lọc vai trò, trạng thái.'
              : 'Bắt đầu bằng cách tạo tài khoản chủ sân hoặc người chơi đầu tiên.'
          }
          actionLabel={hasActiveFilters ? 'Xóa bộ lọc' : 'Tạo tài khoản'}
          onAction={hasActiveFilters ? handleResetFilters : () => setShowCreateModal(true)}
        />
      ) : (
        <>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark">Danh sách tài khoản ({totalElements})</span>
              {loading && <Loading inline text="Đang cập nhật..." size="sm" />}
            </Card.Header>

            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th style={{ minWidth: 210 }}>Người dùng</th>
                    <th style={{ minWidth: 220 }}>Liên hệ</th>
                    <th style={{ minWidth: 130 }}>Vai trò</th>
                    <th style={{ minWidth: 120 }}>Trạng thái</th>
                    <th style={{ minWidth: 120 }}>Ngày tạo</th>
                    <th className="text-end" style={{ minWidth: 240 }}>
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((userItem) => {
                    const isSelf =
                      currentUser && String(userItem.id) === String(currentUser.id)
                    const isAdminRow = userItem.role === ROLES.ADMIN
                    const isLocked = userItem.status === USER_STATUS.LOCKED
                    const roleBadge = ROLE_BADGE_CONFIG[userItem.role] || {
                      bg: 'secondary',
                      text: 'white',
                    }

                    const disableRoleButton = isSelf || isAdminRow
                    const disableStatusButton = isSelf

                    const roleButtonTitle = isSelf
                      ? 'Không thể đổi vai trò của chính mình'
                      : isAdminRow
                        ? 'Không thể đổi vai trò của tài khoản Quản trị viên'
                        : userItem.role === ROLES.OWNER
                          ? 'Hạ vai trò về Người chơi (USER)'
                          : 'Nâng vai trò lên Chủ sân (OWNER)'

                    const statusButtonTitle = isSelf
                      ? 'Không thể tự khóa tài khoản của chính mình'
                      : isLocked
                        ? 'Mở khóa tài khoản'
                        : 'Khóa tài khoản'

                    return (
                      <tr key={userItem.id}>
                        <td>
                          <div className="fw-semibold text-dark d-flex align-items-center gap-2 flex-wrap">
                            <span>{userItem.fullName}</span>
                            {isSelf && (
                              <Badge bg="primary" pill className="fw-normal">
                                Bạn
                              </Badge>
                            )}
                          </div>
                          <div className="small text-muted">ID: #{userItem.id}</div>
                        </td>

                        <td>
                          <div className="small d-flex align-items-center gap-1 text-dark">
                            <Mail size={14} className="text-muted flex-shrink-0" />
                            <span className="text-break">{userItem.email}</span>
                          </div>
                          <div className="small d-flex align-items-center gap-1 text-muted mt-1">
                            <Phone size={14} className="flex-shrink-0" />
                            <span>{userItem.phone || 'Chưa cập nhật'}</span>
                          </div>
                        </td>

                        <td>
                          <Badge
                            bg={roleBadge.bg}
                            text={roleBadge.text}
                            className="d-inline-flex align-items-center gap-1"
                          >
                            {isAdminRow && <Shield size={12} />}
                            <span>{ROLE_LABELS[userItem.role] || userItem.role}</span>
                          </Badge>
                        </td>

                        <td>
                          <StatusBadge type="user" status={userItem.status} />
                        </td>

                        <td className="small text-muted">
                          {userItem.createdAt ? formatDate(userItem.createdAt) : '—'}
                        </td>

                        <td className="text-end">
                          <div className="d-inline-flex align-items-center justify-content-end gap-2">
                            <Button
                              variant="outline-primary"
                              size="sm"
                              disabled={disableRoleButton}
                              title={roleButtonTitle}
                              onClick={() => handleOpenRoleConfirm(userItem)}
                              className="d-inline-flex align-items-center gap-1"
                            >
                              <ArrowLeftRight size={14} />
                              <span>
                                {userItem.role === ROLES.OWNER ? 'Hạ User' : 'Lên Owner'}
                              </span>
                            </Button>

                            <Button
                              variant={isLocked ? 'outline-success' : 'outline-danger'}
                              size="sm"
                              disabled={disableStatusButton}
                              title={statusButtonTitle}
                              onClick={() => handleOpenStatusConfirm(userItem)}
                              className="d-inline-flex align-items-center gap-1"
                            >
                              {isLocked ? <Unlock size={14} /> : <Lock size={14} />}
                              <span>{isLocked ? 'Mở khóa' : 'Khóa'}</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </div>
          </Card>

          <PaginationBar
            page={currentPage}
            totalPages={totalPages}
            totalElements={totalElements}
            size={pageSize}
            onPageChange={handlePageChange}
          />
        </>
      )}

      <CreateUserModal
        show={showCreateModal}
        onHide={() => setShowCreateModal(false)}
        onSuccess={handleCreateSuccess}
      />

      <ConfirmModal
        show={Boolean(confirmAction)}
        title={confirmModalProps?.title}
        message={confirmModalProps?.message}
        confirmLabel={confirmModalProps?.confirmLabel}
        confirmVariant={confirmModalProps?.confirmVariant}
        loading={actionLoading}
        onConfirm={handleExecuteConfirm}
        onCancel={handleCloseConfirm}
      >
        {confirmModalProps?.children}
      </ConfirmModal>
    </Container>
  )
}

export default AdminUsers
