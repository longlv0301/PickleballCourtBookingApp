import { useState } from 'react'
import { Button, Card, Col, Container, Form, InputGroup, Row, Table } from 'react-bootstrap'
import {
  Building2,
  ExternalLink,
  History,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react'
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
import CourtFormModal from '../../components/owner/CourtFormModal.jsx'
import { useFetch } from '../../hooks/useFetch.js'
import { COURT_STATUS, FACILITY_STATUS } from '../../utils/constants.js'
import { getErrorMessage } from '../../utils/errorHelper.js'
import { formatCurrency } from '../../utils/formatCurrency.js'

const PAGE_SIZE = 10

export function OwnerCourts() {
  const [facilityId, setFacilityId] = useState('')
  const [keywordInput, setKeywordInput] = useState('')
  const [appliedKeyword, setAppliedKeyword] = useState('')
  const [page, setPage] = useState(0)

  const [formModalState, setFormModalState] = useState({
    show: false,
    courtId: null,
    initialCourt: null,
  })

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const {
    data: courtsPage,
    loading,
    error,
    refetch,
  } = useFetch(
    ({ signal }) =>
      ownerApi.getOwnerCourts(
        {
          facilityId,
          keyword: appliedKeyword,
          page,
          size: PAGE_SIZE,
        },
        { signal },
      ),
    [facilityId, appliedKeyword, page],
  )

  const { data: facilitiesPage, loading: facilitiesLoading } = useFetch(
    ({ signal }) => ownerApi.getOwnerFacilities({ page: 0, size: 50 }, { signal }),
    [],
  )

  const { data: courtTypesData, loading: courtTypesLoading } = useFetch(
    ({ signal }) => courtApi.getCourtTypes({ signal }),
    [],
  )

  const courts = Array.isArray(courtsPage?.content) ? courtsPage.content : []
  const currentPage = typeof courtsPage?.page === 'number' ? courtsPage.page : page
  const totalPages = typeof courtsPage?.totalPages === 'number' ? courtsPage.totalPages : 0
  const totalElements =
    typeof courtsPage?.totalElements === 'number' ? courtsPage.totalElements : courts.length
  const pageSize = typeof courtsPage?.size === 'number' ? courtsPage.size : PAGE_SIZE

  const facilities = Array.isArray(facilitiesPage?.content) ? facilitiesPage.content : []
  const courtTypes = Array.isArray(courtTypesData) ? courtTypesData : []

  const hasActiveFilters = Boolean(facilityId || appliedKeyword)
  const hasFacilities = facilities.length > 0

  const handleFacilityFilterChange = (event) => {
    setFacilityId(event.target.value)
    setPage(0)
  }

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    setAppliedKeyword(keywordInput.trim())
    setPage(0)
  }

  const handleResetFilters = () => {
    setFacilityId('')
    setKeywordInput('')
    setAppliedKeyword('')
    setPage(0)
  }

  const handleOpenCreate = () => {
    setFormModalState({
      show: true,
      courtId: null,
      initialCourt: null,
    })
  }

  const handleOpenEdit = (court) => {
    setFormModalState({
      show: true,
      courtId: court.id,
      initialCourt: court,
    })
  }

  const handleCloseFormModal = () => {
    setFormModalState({
      show: false,
      courtId: null,
      initialCourt: null,
    })
  }

  const handleFormSuccess = () => {
    if (formModalState.courtId === null && page !== 0) {
      setPage(0)
      return
    }
    refetch()
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)

    try {
      await ownerApi.deleteCourt(deleteTarget.id)
      toast.success(`Đã chuyển sân "${deleteTarget.name}" sang Ngừng hoạt động.`)
      setDeleteTarget(null)
      refetch()
    } catch (err) {
      toast.error(
        getErrorMessage(err, 'Không thể ngừng hoạt động sân. Vui lòng thử lại.'),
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
            <MapPin size={26} className="text-primary" />
            <span>Quản lý sân</span>
          </h1>
          <p className="text-muted mb-0">
            Quản lý danh sách sân, giá thuê theo giờ, trạng thái hoạt động và lịch sử đặt từng sân.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenCreate}
          disabled={!facilitiesLoading && !hasFacilities}
          title={!facilitiesLoading && !hasFacilities ? 'Hãy tạo ít nhất một cơ sở trước khi thêm sân' : undefined}
          className="d-inline-flex align-items-center justify-content-center gap-2 align-self-start align-self-md-center"
        >
          <Plus size={18} />
          <span>Thêm sân</span>
        </Button>
      </div>

      {/* Bộ lọc cơ sở & từ khóa */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body>
          <Form onSubmit={handleSearchSubmit}>
            <Row className="g-3 align-items-end">
              <Col xs={12} md={4}>
                <Form.Group controlId="owner-courts-facility-filter">
                  <Form.Label className="small fw-medium text-muted mb-1">Lọc theo cơ sở</Form.Label>
                  <Form.Select
                    value={facilityId}
                    onChange={handleFacilityFilterChange}
                    disabled={facilitiesLoading}
                  >
                    <option value="">Tất cả cơ sở của tôi</option>
                    {facilities.map((facility) => (
                      <option key={facility.id} value={String(facility.id)}>
                        {facility.name}
                        {facility.status === FACILITY_STATUS.INACTIVE ? ' (Ngừng hoạt động)' : ''}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col xs={12} md={5}>
                <Form.Group controlId="owner-courts-keyword">
                  <Form.Label className="small fw-medium text-muted mb-1">Tìm kiếm theo tên sân</Form.Label>
                  <InputGroup>
                    <Form.Control
                      type="text"
                      placeholder="Nhập tên sân cần tìm..."
                      value={keywordInput}
                      onChange={(event) => setKeywordInput(event.target.value)}
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      className="d-inline-flex align-items-center gap-1"
                    >
                      <Search size={16} />
                      <span>Tìm</span>
                    </Button>
                  </InputGroup>
                </Form.Group>
              </Col>

              <Col xs={12} md={3} className="d-flex justify-content-md-end">
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline-secondary"
                    onClick={handleResetFilters}
                    className="d-inline-flex align-items-center justify-content-center gap-1 w-100 w-md-auto"
                  >
                    <RotateCcw size={15} />
                    <span>Xóa bộ lọc</span>
                  </Button>
                )}
              </Col>
            </Row>
          </Form>
        </Card.Body>
      </Card>

      {loading && !courtsPage ? (
        <Loading text="Đang tải danh sách sân..." />
      ) : error ? (
        <ErrorMessage error={error} title="Không thể tải danh sách sân" onRetry={refetch} />
      ) : !facilitiesLoading && !hasFacilities ? (
        <EmptyState
          icon={Building2}
          title="Bạn chưa có cơ sở nào"
          description="Mỗi sân cần trực thuộc một cơ sở. Hãy tạo cơ sở đầu tiên trước khi thêm sân."
          action={
            <Button as={Link} to="/owner/facilities" variant="primary">
              Đi tới Quản lý cơ sở
            </Button>
          }
        />
      ) : courts.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={Search}
            title="Không tìm thấy sân phù hợp"
            description="Thử thay đổi cơ sở đang chọn hoặc xóa từ khóa tìm kiếm để xem tất cả các sân."
            actionLabel="Xóa bộ lọc"
            actionVariant="outline-primary"
            onAction={handleResetFilters}
          />
        ) : (
          <EmptyState
            icon={MapPin}
            title="Bạn chưa có sân nào"
            description="Hãy thêm sân đầu tiên để hiển thị cho người chơi tìm kiếm và đặt lịch."
            actionLabel="Thêm sân đầu tiên"
            onAction={handleOpenCreate}
          />
        )
      ) : (
        <>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white py-3 d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-dark">Danh sách sân ({totalElements})</span>
              {loading && <Loading inline text="Đang cập nhật..." size="sm" />}
            </Card.Header>

            <div className="table-responsive">
              <Table hover className="mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th style={{ minWidth: 200 }}>Tên sân</th>
                    <th style={{ minWidth: 210 }}>Cơ sở</th>
                    <th style={{ minWidth: 120 }}>Loại sân</th>
                    <th style={{ minWidth: 130 }}>Giá / giờ</th>
                    <th style={{ minWidth: 140 }}>Trạng thái</th>
                    <th className="text-end" style={{ minWidth: 260 }}>
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {courts.map((court) => {
                    const isFacilityInactive = court.facility?.status === FACILITY_STATUS.INACTIVE

                    return (
                      <tr key={court.id}>
                        <td>
                          <div className="fw-semibold text-dark d-flex align-items-center gap-2">
                            <span>{court.name}</span>
                            {!isFacilityInactive && (
                              <Link
                                to={`/courts/${court.id}`}
                                className="text-muted d-inline-flex align-items-center"
                                title="Xem trang công khai của sân"
                                aria-label={`Xem trang công khai ${court.name}`}
                              >
                                <ExternalLink size={14} />
                              </Link>
                            )}
                          </div>
                          {court.surface && (
                            <div className="small text-muted">Mặt sân: {court.surface}</div>
                          )}
                        </td>

                        <td>
                          <div className="fw-medium text-dark">{court.facility?.name || '—'}</div>
                          <div className="small text-muted d-flex align-items-center gap-2 flex-wrap">
                            {court.facility?.district && <span>{court.facility.district}</span>}
                            {isFacilityInactive && (
                              <StatusBadge
                                type="facility"
                                status={FACILITY_STATUS.INACTIVE}
                                className="fw-normal"
                              />
                            )}
                          </div>
                        </td>

                        <td>{court.type || '—'}</td>

                        <td className="fw-semibold text-primary text-nowrap">
                          {formatCurrency(court.pricePerHour)}
                        </td>

                        <td>
                          <StatusBadge type="court" status={court.status} />
                        </td>

                        <td className="text-end">
                          <div className="d-inline-flex align-items-center gap-2 flex-nowrap">
                            <Button
                              as={Link}
                              to={`/owner/courts/${court.id}/bookings`}
                              variant="outline-secondary"
                              size="sm"
                              className="d-inline-flex align-items-center gap-1 text-nowrap"
                            >
                              <History size={14} />
                              <span>Xem lịch sử</span>
                            </Button>
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => handleOpenEdit(court)}
                              className="d-inline-flex align-items-center gap-1 text-nowrap"
                            >
                              <Pencil size={14} className="flex-shrink-0" />
                              <span>Sửa</span>
                            </Button>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => setDeleteTarget(court)}
                              disabled={court.status === COURT_STATUS.INACTIVE}
                              className="d-inline-flex align-items-center gap-1 text-nowrap"
                              title={
                                court.status === COURT_STATUS.INACTIVE
                                  ? 'Sân đã ngừng hoạt động'
                                  : 'Ngừng hoạt động sân'
                              }
                            >
                              <Trash2 size={14} className="flex-shrink-0" />
                              <span>Ngừng HĐ</span>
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
            onPageChange={setPage}
          />
        </>
      )}

      <CourtFormModal
        show={formModalState.show}
        courtId={formModalState.courtId}
        initialCourt={formModalState.initialCourt}
        defaultFacilityId={facilityId}
        facilities={facilities}
        facilitiesLoading={facilitiesLoading}
        courtTypes={courtTypes}
        courtTypesLoading={courtTypesLoading}
        onHide={handleCloseFormModal}
        onSuccess={handleFormSuccess}
      />

      <ConfirmModal
        show={Boolean(deleteTarget)}
        title="Xác nhận ngừng hoạt động sân"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn chuyển sân "${deleteTarget.name}" sang trạng thái Ngừng hoạt động?`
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
          Sân sẽ bị ẩn khỏi danh sách công khai và không nhận đặt mới. Bạn có thể kích hoạt lại bất
          cứ lúc nào trong phần <strong>Sửa</strong>.
        </p>
      </ConfirmModal>
    </Container>
  )
}

export default OwnerCourts
