import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Breadcrumb, Button, Container } from 'react-bootstrap'
import { ArrowLeft, ExternalLink, Map as MapIcon, ShieldAlert } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import ownerApi from '../../api/ownerApi.js'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { useFetch } from '../../hooks/useFetch.js'
import { ERROR_CODES, FACILITY_STATUS } from '../../utils/constants.js'
import { extractApiError, getErrorMessage } from '../../utils/errorHelper.js'
import {
  createEmptyMapLayout,
  generateAutoLayout,
  parseMapLayout,
  validateMapLayout,
} from '../../utils/mapLayoutHelper.js'

const FacilityMapEditor = lazy(() => import('../../components/map/FacilityMapEditor.jsx'))

export function OwnerFacilityMap() {
  const { id } = useParams()
  const navigate = useNavigate()

  const {
    data: facility,
    loading: facilityLoading,
    error: facilityError,
    refetch: refetchFacility,
  } = useFetch(
    ({ signal }) => ownerApi.getOwnerFacilityById(id, { signal }),
    [id],
    { enabled: Boolean(id) },
  )

  const {
    data: courtsPage,
    loading: courtsLoading,
    error: courtsError,
    refetch: refetchCourts,
  } = useFetch(
    ({ signal }) => ownerApi.getOwnerCourts({ facilityId: id, page: 0, size: 50 }, { signal }),
    [id],
    { enabled: Boolean(id) },
  )

  const [draftState, setDraftState] = useState({
    facilityId: null,
    layout: null,
    isDirty: false,
  })
  const [saving, setSaving] = useState(false)
  const [showResetModal, setShowResetModal] = useState(false)
  const [pendingNavTarget, setPendingNavTarget] = useState(null)

  const courts = useMemo(
    () => (Array.isArray(courtsPage?.content) ? courtsPage.content : []),
    [courtsPage],
  )
  const isCurrentDraft = facility && String(draftState.facilityId) === String(facility.id)
  const activeLayout = isCurrentDraft
    ? draftState.layout
    : parseMapLayout(facility?.mapLayout) || createEmptyMapLayout()
  const isDirty = isCurrentDraft ? draftState.isDirty : false

  // Cảnh báo trình duyệt khi đóng tab / F5 nếu có thay đổi chưa lưu
  useEffect(() => {
    if (!isDirty) return undefined
    const handleBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  const handleLayoutChange = useCallback(
    (nextLayout) => {
      if (!facility) return
      setDraftState({
        facilityId: facility.id,
        layout: nextLayout,
        isDirty: true,
      })
    },
    [facility],
  )

  const handleAutoLayout = useCallback(() => {
    if (!facility || courts.length === 0) return
    const generated = generateAutoLayout(courts)
    setDraftState({
      facilityId: facility.id,
      layout: {
        ...generated,
        decorations: activeLayout?.decorations || [],
      },
      isDirty: true,
    })
    toast.info('Đã tự động xếp lưới các sân. Hãy bấm "Lưu sơ đồ" để áp dụng.')
  }, [facility, courts, activeLayout])

  const handleConfirmReset = useCallback(() => {
    if (!facility) return
    setDraftState({
      facilityId: facility.id,
      layout: createEmptyMapLayout(),
      isDirty: true,
    })
    setShowResetModal(false)
    toast.info('Đã xóa trắng bản nháp sơ đồ. Bấm "Lưu sơ đồ" để xác nhận.')
  }, [facility])

  const handleSave = useCallback(async () => {
    if (!facility || saving) return

    const isEmpty =
      (!activeLayout?.courts || activeLayout.courts.length === 0) &&
      (!activeLayout?.decorations || activeLayout.decorations.length === 0)
    const payload = isEmpty ? null : activeLayout

    const validation = validateMapLayout(payload)
    if (!validation.valid) {
      toast.error(validation.errors[0] || 'Dữ liệu sơ đồ không hợp lệ.')
      return
    }

    setSaving(true)
    try {
      const updated = await ownerApi.updateFacilityMap(facility.id, payload)
      setDraftState({
        facilityId: facility.id,
        layout: parseMapLayout(updated?.mapLayout) || createEmptyMapLayout(),
        isDirty: false,
      })
      toast.success('Đã lưu sơ đồ cụm sân thành công!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể lưu sơ đồ cụm sân. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }, [facility, saving, activeLayout])

  const handleSafeNavigate = useCallback(
    (targetPath) => {
      if (isDirty) {
        setPendingNavTarget(targetPath)
        return
      }
      navigate(targetPath)
    },
    [isDirty, navigate],
  )

  const isLoading = (facilityLoading && !facility) || (courtsLoading && !courtsPage)
  if (isLoading) {
    return (
      <Container className="py-4">
        <Loading text="Đang tải dữ liệu sơ đồ cơ sở..." />
      </Container>
    )
  }

  const pageError = facilityError || courtsError
  if (pageError) {
    const { status, code } = extractApiError(pageError)
    const isForbidden =
      status === 403 || code === ERROR_CODES.NOT_OWNER || code === ERROR_CODES.ROLE_FORBIDDEN
    const isNotFound = status === 404 || code === ERROR_CODES.NOT_FOUND

    return (
      <Container className="py-4">
        {isForbidden ? (
          <EmptyState
            icon={ShieldAlert}
            title="Không có quyền truy cập cơ sở này"
            description="Cơ sở này không thuộc quyền quản lý của bạn."
            actionLabel="Quay về Quản lý cơ sở"
            onAction={() => navigate('/owner/facilities')}
          />
        ) : isNotFound ? (
          <EmptyState
            icon={MapIcon}
            title="Không tìm thấy cơ sở"
            description="Cơ sở bạn đang tìm không tồn tại hoặc đã bị xóa."
            actionLabel="Quay về Quản lý cơ sở"
            onAction={() => navigate('/owner/facilities')}
          />
        ) : (
          <div className="d-flex flex-column gap-3">
            <ErrorMessage
              error={pageError}
              title="Không thể tải dữ liệu thiết kế sơ đồ"
              onRetry={() => {
                refetchFacility()
                refetchCourts()
              }}
            />
            <div>
              <Button as={Link} to="/owner/facilities" variant="outline-secondary" size="sm">
                <ArrowLeft size={15} className="me-1" />
                Quay về Quản lý cơ sở
              </Button>
            </div>
          </div>
        )}
      </Container>
    )
  }

  if (!facility) {
    return (
      <Container className="py-4">
        <EmptyState
          icon={MapIcon}
          title="Không tìm thấy cơ sở"
          description="Không có dữ liệu cho cơ sở này."
          actionLabel="Quay về Quản lý cơ sở"
          onAction={() => navigate('/owner/facilities')}
        />
      </Container>
    )
  }

  return (
    <Container fluid="xl" className="py-4">
      {/* Breadcrumb & nút điều hướng */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <Breadcrumb className="mb-0 small">
          <Breadcrumb.Item
            href="/owner/facilities"
            onClick={(e) => {
              e.preventDefault()
              handleSafeNavigate('/owner/facilities')
            }}
          >
            Quản lý cơ sở
          </Breadcrumb.Item>
          <Breadcrumb.Item active>Sơ đồ sân — {facility.name}</Breadcrumb.Item>
        </Breadcrumb>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {facility.status === FACILITY_STATUS.ACTIVE && (
            <Button
              type="button"
              variant="outline-primary"
              size="sm"
              className="d-inline-flex align-items-center gap-1"
              onClick={() => handleSafeNavigate(`/facilities/${facility.id}`)}
            >
              <ExternalLink size={14} />
              <span>Xem trang công khai</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-1"
            onClick={() => handleSafeNavigate('/owner/facilities')}
          >
            <ArrowLeft size={14} />
            <span>Quay lại</span>
          </Button>
        </div>
      </div>

      {/* Tiêu đề trang */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="h4 fw-bold mb-1 d-inline-flex align-items-center gap-2">
            <MapIcon size={22} className="text-primary" />
            <span>Thiết kế sơ đồ cụm sân: {facility.name}</span>
          </h1>
          <p className="text-muted small mb-0">
            Gắn các sân trực thuộc lên mặt bằng, thêm khối tiện ích và lưu lại để người chơi xem
            trực quan trên trang chi tiết cơ sở.
          </p>
        </div>
        <StatusBadge type="facility" status={facility.status} />
      </div>

      {/* Trình thiết kế sơ đồ (lazy-load) */}
      <Suspense fallback={<Loading text="Đang tải trình thiết kế sơ đồ..." />}>
        <FacilityMapEditor
          layout={activeLayout}
          courts={courts}
          onChange={handleLayoutChange}
          onSave={handleSave}
          onAutoLayout={handleAutoLayout}
          onRequestReset={() => setShowResetModal(true)}
          saving={saving}
          isDirty={isDirty}
        />
      </Suspense>

      {/* Modal xác nhận xóa trắng sơ đồ */}
      <ConfirmModal
        show={showResetModal}
        title="Xóa trắng sơ đồ?"
        message="Toàn bộ sân và khối tiện ích đang đặt trên sơ đồ sẽ bị gỡ khỏi bản nháp hiện tại. Bạn có chắc muốn tiếp tục?"
        confirmLabel="Xóa trắng"
        confirmVariant="danger"
        onConfirm={handleConfirmReset}
        onCancel={() => setShowResetModal(false)}
      />

      {/* Modal cảnh báo rời trang khi có thay đổi chưa lưu */}
      <ConfirmModal
        show={Boolean(pendingNavTarget)}
        title="Thay đổi chưa được lưu"
        message="Bạn có thay đổi sơ đồ chưa lưu. Nếu rời khỏi trang ngay bây giờ, các chỉnh sửa này sẽ bị mất."
        confirmLabel="Rời trang không lưu"
        cancelLabel="Ở lại tiếp tục sửa"
        confirmVariant="warning"
        onConfirm={() => {
          const target = pendingNavTarget
          setPendingNavTarget(null)
          if (target) navigate(target)
        }}
        onCancel={() => setPendingNavTarget(null)}
      />
    </Container>
  )
}

export default OwnerFacilityMap
