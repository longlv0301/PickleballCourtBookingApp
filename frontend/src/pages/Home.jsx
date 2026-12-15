import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, Col, Container, Form, InputGroup, Row } from 'react-bootstrap'
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import courtApi from '../api/courtApi.js'
import CourtCard from '../components/CourtCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PaginationBar from '../components/PaginationBar.jsx'
import { useFetch } from '../hooks/useFetch.js'

const PAGE_SIZE = 9
const DEFAULT_SORT = 'name,asc'

const SORT_OPTIONS = [
  { value: 'name,asc', label: 'Tên sân (A → Z)' },
  { value: 'name,desc', label: 'Tên sân (Z → A)' },
  { value: 'pricePerHour,asc', label: 'Giá tăng dần' },
  { value: 'pricePerHour,desc', label: 'Giá giảm dần' },
]

const ALLOWED_SORT_VALUES = new Set(SORT_OPTIONS.map((opt) => opt.value))

function parsePageParam(raw) {
  const num = Number(raw)
  return Number.isInteger(num) && num >= 0 ? num : 0
}

function parsePriceInput(raw) {
  if (raw === '' || raw === null || raw === undefined) return null
  const num = Number(raw)
  return Number.isFinite(num) && num >= 0 ? num : null
}

export function Home() {
  const [searchParams, setSearchParams] = useSearchParams()

  const keyword = searchParams.get('keyword') || ''
  const typeId = searchParams.get('typeId') || ''
  const district = searchParams.get('district') || ''
  const facilityId = searchParams.get('facilityId') || ''
  const minPrice = searchParams.get('minPrice') || ''
  const maxPrice = searchParams.get('maxPrice') || ''
  const rawSort = searchParams.get('sort') || DEFAULT_SORT
  const sort = ALLOWED_SORT_VALUES.has(rawSort) ? rawSort : DEFAULT_SORT
  const page = parsePageParam(searchParams.get('page'))

  const [keywordInput, setKeywordInput] = useState(keyword)
  const [minPriceInput, setMinPriceInput] = useState(minPrice)
  const [maxPriceInput, setMaxPriceInput] = useState(maxPrice)
  const [prevUrlInputs, setPrevUrlInputs] = useState({ keyword, minPrice, maxPrice })

  // Đồng bộ input cục bộ khi URL thay đổi (ví dụ bấm Back/Forward trình duyệt hoặc Xóa bộ lọc)
  if (
    prevUrlInputs.keyword !== keyword ||
    prevUrlInputs.minPrice !== minPrice ||
    prevUrlInputs.maxPrice !== maxPrice
  ) {
    setPrevUrlInputs({ keyword, minPrice, maxPrice })
    setKeywordInput(keyword)
    setMinPriceInput(minPrice)
    setMaxPriceInput(maxPrice)
  }

  const updateParams = useCallback(
    (updates, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams)

      Object.entries(updates).forEach(([key, value]) => {
        const strValue = value === undefined || value === null ? '' : String(value).trim()
        if (!strValue || (key === 'sort' && strValue === DEFAULT_SORT) || (key === 'page' && strValue === '0')) {
          next.delete(key)
        } else {
          next.set(key, strValue)
        }
      })

      if (resetPage) {
        next.delete('page')
      }

      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  // Debounce nhẹ khi gõ từ khóa tìm kiếm
  useEffect(() => {
    const trimmed = keywordInput.trim()
    if (trimmed === keyword) return undefined

    const timer = setTimeout(() => {
      updateParams({ keyword: trimmed })
    }, 350)

    return () => clearTimeout(timer)
  }, [keywordInput, keyword, updateParams])

  // Tải dữ liệu cho các bộ lọc (loại sân, quận/huyện, cơ sở ACTIVE)
  const { data: courtTypesData } = useFetch(
    ({ signal }) => courtApi.getCourtTypes({ signal }),
    [],
    { initialData: [] },
  )

  const { data: districtsData } = useFetch(
    ({ signal }) => courtApi.getDistricts({ signal }),
    [],
    { initialData: [] },
  )

  const { data: facilitiesPage } = useFetch(
    ({ signal }) => courtApi.getFacilities({ page: 0, size: 50 }, { signal }),
    [],
    { initialData: null },
  )

  const courtTypes = useMemo(
    () => (Array.isArray(courtTypesData) ? courtTypesData : []),
    [courtTypesData],
  )
  const districts = useMemo(
    () => (Array.isArray(districtsData) ? districtsData : []),
    [districtsData],
  )
  const allFacilities = useMemo(
    () => (Array.isArray(facilitiesPage?.content) ? facilitiesPage.content : []),
    [facilitiesPage],
  )

  const visibleFacilities = useMemo(() => {
    if (!district) return allFacilities
    return allFacilities.filter((f) => f.district === district)
  }, [allFacilities, district])

  const parsedMinPrice = parsePriceInput(minPrice)
  const parsedMaxPrice = parsePriceInput(maxPrice)
  const isPriceRangeInvalid =
    parsedMinPrice !== null && parsedMaxPrice !== null && parsedMinPrice > parsedMaxPrice

  // Tải danh sách sân theo bộ lọc hiện tại
  const {
    data: courtsPage,
    loading: courtsLoading,
    error: courtsError,
    refetch: refetchCourts,
  } = useFetch(
    ({ signal }) =>
      courtApi.getCourts(
        {
          keyword,
          typeId,
          district,
          facilityId,
          minPrice: parsedMinPrice !== null ? parsedMinPrice : undefined,
          maxPrice: parsedMaxPrice !== null ? parsedMaxPrice : undefined,
          sort,
          page,
          size: PAGE_SIZE,
        },
        { signal },
      ),
    [keyword, typeId, district, facilityId, minPrice, maxPrice, sort, page],
    { enabled: !isPriceRangeInvalid },
  )

  const courts = Array.isArray(courtsPage?.content) ? courtsPage.content : []
  const totalElements = courtsPage?.totalElements ?? 0
  const totalPages = courtsPage?.totalPages ?? 0
  const currentPage = courtsPage?.page ?? page

  const hasActiveFilters = Boolean(
    keyword ||
      typeId ||
      district ||
      facilityId ||
      minPrice ||
      maxPrice ||
      sort !== DEFAULT_SORT,
  )

  const handleSearchSubmit = (event) => {
    event.preventDefault()
    updateParams({
      keyword: keywordInput.trim(),
      minPrice: minPriceInput.trim(),
      maxPrice: maxPriceInput.trim(),
    })
  }

  const handleDistrictChange = (nextDistrict) => {
    const updates = { district: nextDistrict }
    if (facilityId && nextDistrict) {
      const selectedFacility = allFacilities.find((f) => String(f.id) === String(facilityId))
      if (selectedFacility && selectedFacility.district !== nextDistrict) {
        updates.facilityId = ''
      }
    }
    updateParams(updates)
  }

  const handleApplyPriceRange = () => {
    updateParams({
      minPrice: minPriceInput.trim(),
      maxPrice: maxPriceInput.trim(),
    })
  }

  const handleResetFilters = () => {
    setKeywordInput('')
    setMinPriceInput('')
    setMaxPriceInput('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const handlePageChange = (nextPage) => {
    updateParams({ page: nextPage }, { resetPage: false })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <Container className="py-4">
      {/* Banner tiêu đề */}
      <div className="bg-primary bg-gradient text-white rounded-4 p-4 p-md-5 mb-4 shadow-sm">
        <Row className="align-items-center g-3">
          <Col lg={8}>
            <h1 className="h2 fw-bold mb-2">Tìm & Đặt sân Pickleball trực tuyến</h1>
            <p className="mb-0 text-white-50">
              Tra cứu sân trống theo khu vực, loại sân và mức giá phù hợp — đặt lịch nhanh chóng,
              minh bạch từ 06:00 đến 22:00 mỗi ngày.
            </p>
          </Col>
        </Row>
      </div>

      {/* Thanh tìm kiếm & bộ lọc */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body className="p-3 p-md-4">
          <Form onSubmit={handleSearchSubmit}>
            <Row className="g-3 align-items-end">
              <Col xs={12} lg={6}>
                <Form.Label htmlFor="court-search-keyword" className="small fw-semibold text-muted">
                  Tìm kiếm sân hoặc cơ sở
                </Form.Label>
                <InputGroup>
                  <InputGroup.Text className="bg-white text-muted">
                    <Search size={16} />
                  </InputGroup.Text>
                  <Form.Control
                    id="court-search-keyword"
                    type="search"
                    placeholder="Nhập tên sân, tên cơ sở hoặc địa chỉ..."
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                  />
                  <Button type="submit" variant="primary">
                    Tìm kiếm
                  </Button>
                </InputGroup>
              </Col>

              <Col xs={12} sm={6} lg={3}>
                <Form.Label htmlFor="court-filter-type" className="small fw-semibold text-muted">
                  Loại sân
                </Form.Label>
                <Form.Select
                  id="court-filter-type"
                  value={typeId}
                  onChange={(e) => updateParams({ typeId: e.target.value })}
                >
                  <option value="">Tất cả loại sân</option>
                  {courtTypes.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.name}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              <Col xs={12} sm={6} lg={3}>
                <Form.Label htmlFor="court-filter-district" className="small fw-semibold text-muted">
                  Quận / Huyện
                </Form.Label>
                <Form.Select
                  id="court-filter-district"
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                >
                  <option value="">Tất cả quận/huyện</option>
                  {districts.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              <Col xs={12} sm={6} lg={3}>
                <Form.Label htmlFor="court-filter-facility" className="small fw-semibold text-muted">
                  Cơ sở
                </Form.Label>
                <Form.Select
                  id="court-filter-facility"
                  value={facilityId}
                  onChange={(e) => updateParams({ facilityId: e.target.value })}
                >
                  <option value="">Tất cả cơ sở</option>
                  {visibleFacilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              <Col xs={6} sm={3} lg={2}>
                <Form.Label htmlFor="court-filter-min-price" className="small fw-semibold text-muted">
                  Giá từ (₫/giờ)
                </Form.Label>
                <Form.Control
                  id="court-filter-min-price"
                  type="number"
                  min={0}
                  step={10000}
                  placeholder="Ví dụ: 100000"
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                  onBlur={handleApplyPriceRange}
                  isInvalid={isPriceRangeInvalid}
                />
              </Col>

              <Col xs={6} sm={3} lg={2}>
                <Form.Label htmlFor="court-filter-max-price" className="small fw-semibold text-muted">
                  Đến (₫/giờ)
                </Form.Label>
                <Form.Control
                  id="court-filter-max-price"
                  type="number"
                  min={0}
                  step={10000}
                  placeholder="Ví dụ: 250000"
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                  onBlur={handleApplyPriceRange}
                  isInvalid={isPriceRangeInvalid}
                />
              </Col>

              <Col xs={12} sm={6} lg={3}>
                <Form.Label htmlFor="court-sort" className="small fw-semibold text-muted">
                  Sắp xếp theo
                </Form.Label>
                <Form.Select
                  id="court-sort"
                  value={sort}
                  onChange={(e) => updateParams({ sort: e.target.value })}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              <Col xs={12} sm={6} lg={2} className="d-grid">
                <Button
                  type="button"
                  variant="outline-secondary"
                  disabled={!hasActiveFilters}
                  onClick={handleResetFilters}
                  className="d-inline-flex align-items-center justify-content-center gap-1"
                >
                  <RotateCcw size={15} />
                  <span>Xóa bộ lọc</span>
                </Button>
              </Col>
            </Row>

            {isPriceRangeInvalid && (
              <div className="text-danger small mt-2">
                Giá tối thiểu không được lớn hơn giá tối đa. Vui lòng kiểm tra lại khoảng giá.
              </div>
            )}
          </Form>
        </Card.Body>
      </Card>

      {/* Thanh tóm tắt kết quả */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <SlidersHorizontal size={18} className="text-primary" />
          <h2 className="h5 fw-semibold mb-0">Danh sách sân</h2>
          {!courtsLoading && !courtsError && !isPriceRangeInvalid && (
            <Badge bg="light" text="dark" className="border fw-normal">
              {totalElements} sân
            </Badge>
          )}
        </div>
      </div>

      {/* 4 trạng thái UX: Loading / Error / Empty / Success */}
      {isPriceRangeInvalid ? (
        <EmptyState
          title="Khoảng giá lọc chưa hợp lệ"
          description="Giá từ phải nhỏ hơn hoặc bằng giá đến. Hãy điều chỉnh lại khoảng giá hoặc xóa bộ lọc."
          actionLabel="Xóa bộ lọc"
          onAction={handleResetFilters}
        />
      ) : courtsLoading ? (
        <Loading text="Đang tải danh sách sân..." />
      ) : courtsError ? (
        <ErrorMessage
          error={courtsError}
          title="Không thể tải danh sách sân"
          onRetry={refetchCourts}
        />
      ) : courts.length === 0 ? (
        <EmptyState
          title="Không tìm thấy sân phù hợp"
          description={
            hasActiveFilters
              ? 'Thử thay đổi từ khóa hoặc nới lỏng bộ lọc để xem thêm sân Pickleball.'
              : 'Hiện chưa có sân nào đang hoạt động trong hệ thống.'
          }
          actionLabel={hasActiveFilters ? 'Xóa bộ lọc' : ''}
          onAction={hasActiveFilters ? handleResetFilters : undefined}
        />
      ) : (
        <>
          <Row xs={1} md={2} lg={3} className="g-4">
            {courts.map((court) => (
              <Col key={court.id}>
                <CourtCard court={court} />
              </Col>
            ))}
          </Row>

          <PaginationBar
            page={currentPage}
            totalPages={totalPages}
            totalElements={totalElements}
            size={PAGE_SIZE}
            onPageChange={handlePageChange}
            className="mt-4"
          />
        </>
      )}
    </Container>
  )
}

export default Home
