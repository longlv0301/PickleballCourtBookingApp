import { useState } from 'react'
import { Button, Card, Container, Table } from 'react-bootstrap'
import { Building2, ExternalLink, Map as MapIcon, MapPin, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import courtApi from '../../api/courtApi.js'
import ownerApi from '../../api/ownerApi.js'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import ErrorMessage from '../../components/ErrorMessage.jsx'
import Loading from '../../components/Loading.jsx'
import PaginationBar from '../../components/PaginationBar.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import FacilityFormModal from '../../components/owner/FacilityFormModal.jsx'
import { useFetch } from '../../hooks/useFetch.js'
import { FACILITY_STATUS } from '../../utils/constants.js'
import { getErrorMessage } from '../../utils/errorHelper.js'

const PAGE_SIZE = 10

export function OwnerFacilities() {
  const [page, setPage] = useState(0)

  const [formModalState, setFormModalState] = useState({
    show: false,
    facilityId: null,
    initialFacility: null,
  })

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const {
    data: facilitiesPage,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) => ownerApi.getOwnerFacilities({ page, size: PAGE_SIZE }, { signal }),
    [page],
  )

  const { data: districtsData, loading: districtsLoading } = useFetch(
    ({ signal }) => courtApi.getDistricts({ signal }),
    [],
  )

  const facilities = Array.isArray(facilitiesPage?.content) ? facilitiesPage.content : []
  const currentPage = typeof facilitiesPage?.page === 'number' ? facilitiesPage.page : page
  const totalPages = typeof facilitiesPage?.totalPages === 'number' ? facilitiesPage.totalPages : 0
  const totalElements =
    typeof facilitiesPage?.totalElements === 'number'
      ? facilitiesPage.totalElements
      : facilities.length
  const pageSize = typeof facilitiesPage?.size === 'number' ? facilitiesPage.size : PAGE_SIZE
  const districts = Array.isArray(districtsData) ? districtsData : []

  const handleOpenCreate = () => {
    setFormModalState({
      show: true,
      facilityId: null,
      initialFacility: null,
    })
  }

  const handleOpenEdit = (facility) => {
    setFormModalState({
      show: true,
      facilityId: facility.id,
      initialFacility: facility,
    })
  }

  const handleCloseFormModal = () => {
    setFormModalState({
      show: false,
      facilityId: null,
      initialFacility: null,
    })
  }

  const handleFormSuccess = () => {
    if (formModalState.facilityId === null && page !== 0) {
      setPage(0)
      return
    }
    refetch()
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)

    try {
      await ownerApi.deleteFacility(deleteTarget.id)
      toast.success(`Đã chuyển cơ sở "${deleteTarget.name}" sang Ngừng hoạt động.`)
      setDeleteTarget(null)
      refetch()
    } catch (err) {
      toast.error(
        getErrorMessage(err, 'Không thể ngừng hoạt động cơ sở. Vui lòng thử lại.'),
      )
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Container className="py-4">
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1 d-inline-flex align-items-center gap-2">
            <Building2 size={26} className="text-primary" />
            <span>Quản lý cơ sở</span>
          </h1>
          <p className="text-muted mb-0">
            Thêm, chỉnh sửa và quản lý trạng thái các cụm sân Pickleball thuộc quyền sở hữu của bạn.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenCreate}
          className="d-inline-flex align-items-center justify-content-center gap-2 align-self-start align-self-md-center"
        >
          <Plus size={18} />
          <span>Thêm cơ sở</span>
        </Button>
      </div>

      {loading && !facilitiesPage ? (
        <Loading text="Đang tải danh sách cơ sở..." />
      ) : error ? (
        <ErrorMessage
          error={error}
          title="Không thể tải danh sách cơ sở"
          onRetry={refetch}
        />
      ) : facilities.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Bạn chưa có cơ sở nào"
          description="Hãy tạo cơ sở đầu tiên để bắt đầu thêm sân và nhận lịch đặt từ người chơi."
          actionLabel="Thêm cơ sở đầu tiên"
          onAction={handleOpenCreate}
        />
      ) : (
        <>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark">
                Danh sách cơ sở ({totalElements})
              </span>
              {loading && <Loading inline text="Đang cập nhật..." size="sm" />}
            </Card.Header>

            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th style={{ minWidth: 230 }}>Cơ sở</th>
                    <th style={{ minWidth: 240 }}>Địa chỉ</th>
                    <th style={{ minWidth: 130 }}>Liên hệ</th>
                    <th style={{ minWidth: 140 }}>Trạng thái</th>
                    <th className="text-end" style={{ minWidth: 240 }}>
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {facilities.map((facility) => (
                    <tr key={facility.id}>
                      <td>
                        <div className="fw-semibold text-dark d-flex align-items-center gap-2">
                          <span>{facility.name}</span>
                          {facility.status === FACILITY_STATUS.ACTIVE && (
                            <Link
                              to={`/facilities/${facility.id}`}
                              className="text-muted d-inline-flex align-items-center"
                              title="Xem trang công khai của cơ sở"
                              aria-label={`Xem trang công khai ${facility.name}`}
                            >
                              <ExternalLink size={14} />
                            </Link>
                          )}
                        </div>
                        {facility.description && (
                          <div
                            className="small text-muted text-truncate"
                            style={{ maxWidth: 280 }}
                            title={facility.description}
                          >
                            {facility.description}
                          </div>
                        )}
                      </td>

                      <td>
                        <div className="d-flex align-items-start gap-1 text-dark">
                          <MapPin size={15} className="text-muted flex-shrink-0 mt-1" />
                          <div>
                            <div>{facility.address}</div>
                            <div className="small text-muted">
                              {[facility.district, facility.city].filter(Boolean).join(', ')}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        {facility.phone ? (
                          <span className="d-inline-flex align-items-center gap-1 text-nowrap">
                            <Phone size={14} className="text-muted" />
                            <span>{facility.phone}</span>
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>

                      <td>
                        <StatusBadge type="facility" status={facility.status} />
                      </td>

                      <td className="text-end">
                        <div className="d-inline-flex align-items-center gap-2 flex-nowrap">
                          <Button
                            as={Link}
                            to={`/owner/facilities/${facility.id}/map`}
                            variant="outline-success"
                            size="sm"
                            className="d-inline-flex align-items-center gap-1 text-nowrap"
                            title="Thiết kế sơ đồ cụm sân"
                          >
                            <MapIcon size={14} className="flex-shrink-0" />
                            <span>Sơ đồ sân</span>
                          </Button>
                          <Button
                            variant="outline-primary"
                            size="sm"
                            onClick={() => handleOpenEdit(facility)}
                            className="d-inline-flex align-items-center gap-1 text-nowrap"
                          >
                            <Pencil size={14} className="flex-shrink-0" />
                            <span>Sửa</span>
                          </Button>
                          <Button
                            variant="outline-danger"
                            size="sm"
                            onClick={() => setDeleteTarget(facility)}
                            disabled={facility.status === FACILITY_STATUS.INACTIVE}
                            className="d-inline-flex align-items-center gap-1 text-nowrap"
                            title={
                              facility.status === FACILITY_STATUS.INACTIVE
                                ? 'Cơ sở đã ngừng hoạt động'
                                : 'Ngừng hoạt động cơ sở'
                            }
                          >
                            <Trash2 size={14} className="flex-shrink-0" />
                            <span>Ngừng HĐ</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Card>

          <PaginationBar
            page={currentPage}
            totalPages={totalPages}
            totalElements={totalElements}
            size={pageSize}
            onPageChange={setPage}
          />
        </>
      )}

      <FacilityFormModal
        show={formModalState.show}
        facilityId={formModalState.facilityId}
        initialFacility={formModalState.initialFacility}
        districts={districts}
        districtsLoading={districtsLoading}
        onHide={handleCloseFormModal}
        onSuccess={handleFormSuccess}
      />

      <ConfirmModal
        show={Boolean(deleteTarget)}
        title="Xác nhận ngừng hoạt động cơ sở"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn chuyển cơ sở "${deleteTarget.name}" sang trạng thái Ngừng hoạt động?`
            : ''
        }
        confirmLabel="Ngừng hoạt động"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null)
        }}
      >
        <p className="small text-muted mb-0">
          Cơ sở sẽ bị ẩn khỏi trang tìm kiếm công khai và không nhận đặt mới. Bạn có thể kích hoạt
          lại bất cứ lúc nào trong phần <strong>Sửa</strong>.
        </p>
      </ConfirmModal>
    </Container>
  )
}

export default OwnerFacilities
