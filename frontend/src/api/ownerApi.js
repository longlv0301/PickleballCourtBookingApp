import axiosClient from './axiosClient.js'
import { filterAndSortBookings, normalizeBookingDto } from './bookingApi.js'
import { normalizeCourtDto, normalizeFacilityDto } from './courtApi.js'
import { BOOKING_STATUS, FACILITY_STATUS } from '../utils/constants.js'
import { normalizePageResponse, paginateArray } from '../utils/errorHelper.js'
import { toApiDate } from '../utils/formatDate.js'
import { serializeMapLayout } from '../utils/mapLayoutHelper.js'

const DEFAULT_CITY = 'TP. Hồ Chí Minh'
const DEFAULT_OPEN_TIME = '06:00:00'
const DEFAULT_CLOSE_TIME = '22:00:00'

function toApiLocalTime(timeStr, fallback) {
  if (!timeStr) return fallback
  const trimmed = String(timeStr).trim()
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed
  return fallback
}

function serializeMapLayoutToString(mapLayout) {
  if (mapLayout === null || mapLayout === undefined || mapLayout === '') return null
  if (typeof mapLayout === 'string') return mapLayout
  return JSON.stringify(serializeMapLayout(mapLayout))
}

function normalizeFacilityPayload(data = {}, existingFacility = null) {
  const payload = {
    name: typeof data.name === 'string' ? data.name.trim() : existingFacility?.name || '',
    address:
      typeof data.address === 'string' ? data.address.trim() : existingFacility?.address || '',
    district:
      typeof data.district === 'string' ? data.district.trim() : existingFacility?.district || '',
    city:
      (typeof data.city === 'string' ? data.city.trim() : '') ||
      existingFacility?.city ||
      DEFAULT_CITY,
    phone:
      typeof data.phone === 'string'
        ? data.phone.trim() || null
        : existingFacility?.phone || null,
    openTime: toApiLocalTime(data.openTime ?? existingFacility?.openTime, DEFAULT_OPEN_TIME),
    closeTime: toApiLocalTime(data.closeTime ?? existingFacility?.closeTime, DEFAULT_CLOSE_TIME),
    description:
      typeof data.description === 'string'
        ? data.description.trim()
        : existingFacility?.description || '',
    imageUrl:
      typeof data.imageUrl === 'string'
        ? data.imageUrl.trim() || null
        : existingFacility?.imageUrl || null,
    status: data.status || existingFacility?.status || FACILITY_STATUS.ACTIVE,
  }

  if ('mapLayout' in data) {
    payload.mapLayout = serializeMapLayoutToString(data.mapLayout)
  } else if (existingFacility) {
    payload.mapLayout =
      existingFacility.rawMapLayout ?? serializeMapLayoutToString(existingFacility.mapLayout)
  }

  return payload
}

function normalizeCourtPayload(data = {}) {
  const payload = { ...data }
  const stringFields = ['name', 'surface', 'description', 'imageUrl']

  for (const field of stringFields) {
    if (typeof payload[field] === 'string') {
      payload[field] = payload[field].trim()
    }
  }

  if (payload.facilityId !== undefined && payload.facilityId !== null && payload.facilityId !== '') {
    payload.facilityId = Number(payload.facilityId)
  }

  if (
    payload.courtTypeId !== undefined &&
    payload.courtTypeId !== null &&
    payload.courtTypeId !== ''
  ) {
    payload.courtTypeId = Number(payload.courtTypeId)
  }

  if (
    payload.pricePerHour !== undefined &&
    payload.pricePerHour !== null &&
    payload.pricePerHour !== ''
  ) {
    const parsedPrice = Number(payload.pricePerHour)
    if (!Number.isNaN(parsedPrice)) {
      payload.pricePerHour = parsedPrice
    }
  }

  return payload
}

// --- Facilities ---

/**
 * Lấy danh sách cơ sở của Owner hiện tại (có phân trang).
 * BE: GET /api/v1/facilities/me -> 200 (Spring Page<FacilityResponse>)
 */
export async function getOwnerFacilities(params = {}, config = {}) {
  const page =
    Number.isInteger(Number(params.page)) && Number(params.page) >= 0 ? Number(params.page) : 0
  const size = Number(params.size) > 0 ? Number(params.size) : 10
  const hasFilters = Boolean(params.keyword?.trim() || params.status)

  if (!hasFilters) {
    const response = await axiosClient.get('/facilities/me', {
      ...config,
      params: { ...config.params, page, size },
    })
    const normalized = normalizePageResponse(response.data, size)
    return {
      ...normalized,
      content: normalized.content.map(normalizeFacilityDto),
    }
  }

  const response = await axiosClient.get('/facilities/me', {
    ...config,
    params: { ...config.params, page: 0, size: 200 },
  })
  let list = normalizePageResponse(response.data, 200).content.map(normalizeFacilityDto)

  if (params.status) {
    list = list.filter((f) => f.status === params.status)
  }
  if (params.keyword?.trim()) {
    const kw = params.keyword.trim().toLowerCase()
    list = list.filter((f) =>
      [f.name, f.address, f.district, f.city].filter(Boolean).join(' ').toLowerCase().includes(kw),
    )
  }

  return paginateArray(list, page, size)
}

/**
 * Lấy chi tiết một cơ sở của Owner (kể cả INACTIVE).
 * BE: GET /api/v1/facilities/{id} -> 200
 */
export async function getOwnerFacilityById(id, config = {}) {
  const response = await axiosClient.get(`/facilities/${encodeURIComponent(id)}`, config)
  return normalizeFacilityDto(response.data)
}

/**
 * Tạo cơ sở mới thuộc Owner hiện tại.
 * BE: POST /api/v1/facilities -> 201
 */
export async function createFacility(data = {}, config = {}) {
  const payload = normalizeFacilityPayload(data)
  const response = await axiosClient.post('/facilities', payload, config)
  return normalizeFacilityDto(response.data)
}

/**
 * Cập nhật thông tin một cơ sở thuộc Owner hiện tại (tự bảo toàn mapLayout cũ nếu form không gửi).
 * BE: PUT /api/v1/facilities/{id} -> 200
 */
export async function updateFacility(id, data = {}, config = {}) {
  let existing = null
  if (!('mapLayout' in data) || !data.openTime || !data.closeTime) {
    try {
      existing = await getOwnerFacilityById(id, config)
    } catch {
      existing = null
    }
  }
  const payload = normalizeFacilityPayload(data, existing)
  const response = await axiosClient.put(`/facilities/${encodeURIComponent(id)}`, payload, config)
  return normalizeFacilityDto(response.data)
}

/**
 * Cập nhật JSON sơ đồ cụm sân (`mapLayout`) cho cơ sở của Owner.
 * BE lưu mapLayout dạng JSON string trong PUT /api/v1/facilities/{id}.
 */
export async function updateFacilityMap(id, mapLayout, config = {}) {
  const existing = await getOwnerFacilityById(id, config)
  const payload = normalizeFacilityPayload(
    {
      mapLayout: mapLayout === null ? null : serializeMapLayout(mapLayout),
    },
    existing,
  )
  const response = await axiosClient.put(`/facilities/${encodeURIComponent(id)}`, payload, config)
  return normalizeFacilityDto(response.data)
}

/**
 * Ngừng hoạt động / xóa cơ sở (BE soft-delete sang INACTIVE).
 * BE: DELETE /api/v1/facilities/{id} -> 204
 */
export async function deleteFacility(id, config = {}) {
  const response = await axiosClient.delete(`/facilities/${encodeURIComponent(id)}`, config)
  return response.data
}

// --- Courts ---

/**
 * Lấy danh sách sân thuộc các cơ sở của Owner (lọc facilityId, keyword, phân trang).
 * BE: GET /api/v1/facilities/me + GET /api/v1/courts/facility/{facilityId}
 */
export async function getOwnerCourts(params = {}, config = {}) {
  const page =
    Number.isInteger(Number(params.page)) && Number(params.page) >= 0 ? Number(params.page) : 0
  const size = Number(params.size) > 0 ? Number(params.size) : 10
  const facilityIdFilter =
    params.facilityId !== undefined && params.facilityId !== null && String(params.facilityId).trim()
      ? String(params.facilityId).trim()
      : ''

  const facilitiesRes = await axiosClient.get('/facilities/me', {
    ...config,
    params: { page: 0, size: 100 },
  })
  const myFacilities = normalizePageResponse(facilitiesRes.data, 100).content.map(
    normalizeFacilityDto,
  )
  const facilityMap = new Map(myFacilities.map((f) => [String(f.id), f]))

  const targetFacilities = facilityIdFilter
    ? myFacilities.filter((f) => String(f.id) === facilityIdFilter)
    : myFacilities

  if (targetFacilities.length === 0) {
    return paginateArray([], page, size)
  }

  const courtResponses = await Promise.all(
    targetFacilities.map((facility) =>
      axiosClient.get(`/courts/facility/${encodeURIComponent(facility.id)}`, {
        ...config,
        params: { page: 0, size: 100 },
      }),
    ),
  )

  let allCourts = courtResponses.flatMap((res) =>
    normalizePageResponse(res.data, 100).content.map((court) =>
      normalizeCourtDto(court, facilityMap),
    ),
  )

  if (params.keyword?.trim()) {
    const kw = params.keyword.trim().toLowerCase()
    allCourts = allCourts.filter((court) =>
      [court.name, court.type, court.surface, court.facility?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(kw),
    )
  }

  allCourts.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))
  return paginateArray(allCourts, page, size)
}

/**
 * Lấy chi tiết một sân của Owner (kể cả MAINTENANCE / INACTIVE).
 * BE: GET /api/v1/courts/{id} -> 200
 */
export async function getOwnerCourtById(id, config = {}) {
  const response = await axiosClient.get(`/courts/${encodeURIComponent(id)}`, config)
  const raw = response.data
  if (!raw) return raw

  let facility = raw.facility || null
  if (!facility && raw.facilityId !== undefined && raw.facilityId !== null) {
    try {
      facility = await getOwnerFacilityById(raw.facilityId, config)
    } catch {
      facility = { id: raw.facilityId, name: raw.facilityName || '' }
    }
  }

  return normalizeCourtDto({ ...raw, facility })
}

/**
 * Tạo sân mới thuộc một cơ sở của Owner hiện tại.
 * BE: POST /api/v1/courts -> 201
 */
export async function createCourt(data = {}, config = {}) {
  const payload = normalizeCourtPayload(data)
  const response = await axiosClient.post('/courts', payload, config)
  return normalizeCourtDto(response.data)
}

/**
 * Cập nhật thông tin một sân thuộc Owner hiện tại.
 * BE: PUT /api/v1/courts/{id} -> 200
 */
export async function updateCourt(id, data = {}, config = {}) {
  const payload = normalizeCourtPayload(data)
  const response = await axiosClient.put(`/courts/${encodeURIComponent(id)}`, payload, config)
  return normalizeCourtDto(response.data)
}

/**
 * Ngừng hoạt động / xóa sân thuộc Owner hiện tại (BE soft-delete sang INACTIVE).
 * BE: DELETE /api/v1/courts/{id} -> 204
 */
export async function deleteCourt(id, config = {}) {
  const response = await axiosClient.delete(`/courts/${encodeURIComponent(id)}`, config)
  return response.data
}

// --- Bookings & Stats ---

/**
 * Lấy lịch sử booking của một sân cụ thể thuộc Owner.
 * BE: GET /api/v1/bookings/owner + lọc theo courtId phía client
 */
export async function getCourtBookings(courtId, params = {}, config = {}) {
  const page =
    Number.isInteger(Number(params.page)) && Number(params.page) >= 0 ? Number(params.page) : 0
  const size = Number(params.size) > 0 ? Number(params.size) : 10

  const response = await axiosClient.get('/bookings/owner', {
    ...config,
    params: { ...config.params, page: 0, size: 500 },
  })
  const allItems = normalizePageResponse(response.data, 500).content.map(normalizeBookingDto)
  const filtered = filterAndSortBookings(allItems, { ...params, courtId })
  return paginateArray(filtered, page, size)
}

/**
 * Lấy danh sách booking thuộc các sân của Owner (chỉ xem).
 * BE: GET /api/v1/bookings/owner -> 200 (Spring Page<BookingResponse>)
 */
export async function getOwnerBookings(params = {}, config = {}) {
  const page =
    Number.isInteger(Number(params.page)) && Number(params.page) >= 0 ? Number(params.page) : 0
  const size = Number(params.size) > 0 ? Number(params.size) : 10

  const hasClientFilters = Boolean(
    params.status || params.facilityId || params.courtId || params.fromDate || params.toDate,
  )

  if (!hasClientFilters) {
    const response = await axiosClient.get('/bookings/owner', {
      ...config,
      params: {
        ...config.params,
        page,
        size,
        ...(params.sort ? { sort: params.sort } : {}),
      },
    })
    const normalized = normalizePageResponse(response.data, size)
    return {
      ...normalized,
      content: normalized.content.map(normalizeBookingDto),
    }
  }

  const response = await axiosClient.get('/bookings/owner', {
    ...config,
    params: { ...config.params, page: 0, size: 500 },
  })
  const allItems = normalizePageResponse(response.data, 500).content.map(normalizeBookingDto)
  const filtered = filterAndSortBookings(allItems, params)
  return paginateArray(filtered, page, size)
}

/**
 * Thống kê doanh thu & lượt đặt theo ngày/sân của Owner trong khoảng ngày (fromDate, toDate).
 * BE chưa có /owner/stats → tổng hợp từ GET /api/v1/bookings/owner (chỉ tính APPROVED).
 */
export async function getOwnerStats(params = {}, config = {}) {
  const fromDate =
    params.fromDate instanceof Date
      ? toApiDate(params.fromDate)
      : String(params.fromDate || '').trim()
  const toDate =
    params.toDate instanceof Date ? toApiDate(params.toDate) : String(params.toDate || '').trim()

  const response = await axiosClient.get('/bookings/owner', {
    ...config,
    params: { ...config.params, page: 0, size: 1000 },
  })
  const allBookings = normalizePageResponse(response.data, 1000).content.map(normalizeBookingDto)

  const approvedInRange = filterAndSortBookings(allBookings, {
    status: BOOKING_STATUS.APPROVED,
    fromDate,
    toDate,
  })

  const byDateMap = new Map()
  const byCourtMap = new Map()
  let totalRevenue = 0

  approvedInRange.forEach((booking) => {
    const price = Number(booking.totalPrice) || 0
    totalRevenue += price

    const dateKey = booking.bookingDate || ''
    if (dateKey) {
      byDateMap.set(dateKey, (byDateMap.get(dateKey) || 0) + 1)
    }

    const courtKey = String(booking.courtId)
    const currentCourt = byCourtMap.get(courtKey) || {
      courtId: booking.courtId,
      courtName: booking.courtName || `Sân #${booking.courtId}`,
      facilityName: booking.facilityName || '',
      revenue: 0,
      bookingsCount: 0,
    }
    currentCourt.revenue += price
    currentCourt.bookingsCount += 1
    byCourtMap.set(courtKey, currentCourt)
  })

  const bookingsByDate = Array.from(byDateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }))

  const revenueByCourt = Array.from(byCourtMap.values()).sort((a, b) => b.revenue - a.revenue)

  return {
    fromDate,
    toDate,
    totalRevenue,
    bookingsByDate,
    revenueByCourt,
  }
}

const ownerApi = {
  getOwnerFacilities,
  getOwnerFacilityById,
  createFacility,
  updateFacility,
  updateFacilityMap,
  deleteFacility,
  getOwnerCourts,
  getOwnerCourtById,
  createCourt,
  updateCourt,
  deleteCourt,
  getCourtBookings,
  getOwnerBookings,
  getOwnerStats,
}

export default ownerApi
