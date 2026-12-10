import axiosClient from './axiosClient.js'
import { toApiDate } from '../utils/formatDate.js'
import { serializeMapLayout } from '../utils/mapLayoutHelper.js'

const OWNER_FACILITIES_QUERY_KEYS = ['keyword', 'status', 'page', 'size']
const OWNER_COURTS_QUERY_KEYS = ['facilityId', 'keyword', 'page', 'size']
const OWNER_COURT_BOOKINGS_QUERY_KEYS = ['status', 'fromDate', 'toDate', 'sort', 'page', 'size']
const OWNER_BOOKINGS_QUERY_KEYS = [
  'status',
  'facilityId',
  'courtId',
  'fromDate',
  'toDate',
  'sort',
  'page',
  'size',
]
const OWNER_STATS_QUERY_KEYS = ['fromDate', 'toDate']

/**
 * Loại bỏ các query param rỗng (undefined, null, chuỗi trống/chỉ khoảng trắng, NaN)
 * trước khi gửi lên BE. Giữ nguyên giá trị 0 (ví dụ page=0) và chuẩn hóa Date sang yyyy-MM-dd.
 */
function cleanParams(params = {}, allowedKeys = null) {
  if (!params || typeof params !== 'object') return {}

  const entries = allowedKeys
    ? allowedKeys.map((key) => [key, params[key]])
    : Object.entries(params)

  const cleaned = {}

  for (const [key, rawValue] of entries) {
    if (rawValue === undefined || rawValue === null) continue

    if (rawValue instanceof Date) {
      const formatted = toApiDate(rawValue)
      if (formatted) {
        cleaned[key] = formatted
      }
      continue
    }

    if (typeof rawValue === 'string') {
      const trimmed = rawValue.trim()
      if (!trimmed) continue
      cleaned[key] = trimmed
      continue
    }

    if (typeof rawValue === 'number' && Number.isNaN(rawValue)) continue

    cleaned[key] = rawValue
  }

  return cleaned
}

/**
 * Chuẩn hóa payload cơ sở (trim các trường chuỗi trước khi gửi).
 */
function normalizeFacilityPayload(data = {}) {
  const payload = { ...data }
  const stringFields = ['name', 'address', 'district', 'city', 'phone', 'description', 'imageUrl']

  for (const field of stringFields) {
    if (typeof payload[field] === 'string') {
      payload[field] = payload[field].trim()
    }
  }

  return payload
}

/**
 * Chuẩn hóa payload sân (trim các trường chuỗi, ép kiểu số cho pricePerHour nếu hợp lệ).
 */
function normalizeCourtPayload(data = {}) {
  const payload = { ...data }
  const stringFields = ['name', 'surface', 'description', 'imageUrl']

  for (const field of stringFields) {
    if (typeof payload[field] === 'string') {
      payload[field] = payload[field].trim()
    }
  }

  if (payload.pricePerHour !== undefined && payload.pricePerHour !== null && payload.pricePerHour !== '') {
    const parsedPrice = Number(payload.pricePerHour)
    if (!Number.isNaN(parsedPrice)) {
      payload.pricePerHour = parsedPrice
    }
  }

  return payload
}

// --- Facilities (5 endpoints) ---

/**
 * Lấy danh sách cơ sở của Owner hiện tại (có phân trang).
 * GET /api/owner/facilities -> 200 (PageResponse)
 */
export async function getOwnerFacilities(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, OWNER_FACILITIES_QUERY_KEYS)
  const response = await axiosClient.get('/owner/facilities', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Lấy chi tiết một cơ sở của Owner (kể cả INACTIVE).
 * GET /api/owner/facilities/{id} -> 200
 */
export async function getOwnerFacilityById(id, config = {}) {
  const response = await axiosClient.get(`/owner/facilities/${encodeURIComponent(id)}`, config)
  return response.data
}

/**
 * Tạo cơ sở mới thuộc Owner hiện tại.
 * POST /api/owner/facilities -> 201
 */
export async function createFacility(data = {}, config = {}) {
  const payload = normalizeFacilityPayload(data)
  const response = await axiosClient.post('/owner/facilities', payload, config)
  return response.data
}

/**
 * Cập nhật thông tin một cơ sở thuộc Owner hiện tại.
 * PUT /api/owner/facilities/{id} -> 200
 */
export async function updateFacility(id, data = {}, config = {}) {
  const payload = normalizeFacilityPayload(data)
  const response = await axiosClient.put(
    `/owner/facilities/${encodeURIComponent(id)}`,
    payload,
    config,
  )
  return response.data
}

/**
 * Cập nhật JSON sơ đồ cụm sân (`mapLayout`) cho cơ sở của Owner.
 * PUT /api/owner/facilities/{id}/map -> 200
 */
export async function updateFacilityMap(id, mapLayout, config = {}) {
  const normalizedLayout = mapLayout === null ? null : serializeMapLayout(mapLayout)
  const response = await axiosClient.put(
    `/owner/facilities/${encodeURIComponent(id)}/map`,
    { mapLayout: normalizedLayout },
    config,
  )
  return response.data
}

/**
 * Xóa một cơ sở thuộc Owner hiện tại (chặn 409 HAS_BOOKINGS nếu còn sân/booking).
 * DELETE /api/owner/facilities/{id} -> 204
 */
export async function deleteFacility(id, config = {}) {
  const response = await axiosClient.delete(`/owner/facilities/${encodeURIComponent(id)}`, config)
  return response.data
}

// --- Courts (5 endpoints) ---

/**
 * Lấy danh sách sân thuộc các cơ sở của Owner (lọc facilityId, keyword, phân trang).
 * GET /api/owner/courts -> 200 (PageResponse)
 */
export async function getOwnerCourts(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, OWNER_COURTS_QUERY_KEYS)
  const response = await axiosClient.get('/owner/courts', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Lấy chi tiết một sân của Owner (kể cả MAINTENANCE).
 * GET /api/owner/courts/{id} -> 200
 */
export async function getOwnerCourtById(id, config = {}) {
  const response = await axiosClient.get(`/owner/courts/${encodeURIComponent(id)}`, config)
  return response.data
}

/**
 * Tạo sân mới thuộc một cơ sở của Owner hiện tại.
 * POST /api/owner/courts -> 201
 */
export async function createCourt(data = {}, config = {}) {
  const payload = normalizeCourtPayload(data)
  const response = await axiosClient.post('/owner/courts', payload, config)
  return response.data
}

/**
 * Cập nhật thông tin một sân thuộc Owner hiện tại.
 * PUT /api/owner/courts/{id} -> 200
 */
export async function updateCourt(id, data = {}, config = {}) {
  const payload = normalizeCourtPayload(data)
  const response = await axiosClient.put(`/owner/courts/${encodeURIComponent(id)}`, payload, config)
  return response.data
}

/**
 * Xóa một sân thuộc Owner hiện tại (chặn 409 HAS_BOOKINGS nếu đã có booking).
 * DELETE /api/owner/courts/{id} -> 204
 */
export async function deleteCourt(id, config = {}) {
  const response = await axiosClient.delete(`/owner/courts/${encodeURIComponent(id)}`, config)
  return response.data
}

// --- Bookings & Stats (3 endpoints) ---

/**
 * Lấy lịch sử booking của một sân cụ thể thuộc Owner (lọc status, fromDate, toDate, sort, page, size).
 * GET /api/owner/courts/{id}/bookings -> 200 (PageResponse)
 */
export async function getCourtBookings(courtId, params = {}, config = {}) {
  const cleanedParams = cleanParams(params, OWNER_COURT_BOOKINGS_QUERY_KEYS)
  const response = await axiosClient.get(
    `/owner/courts/${encodeURIComponent(courtId)}/bookings`,
    {
      ...config,
      params: { ...config.params, ...cleanedParams },
    },
  )
  return response.data
}

/**
 * Lấy danh sách booking thuộc các sân của Owner (chỉ xem: lọc status, facilityId, courtId, fromDate, toDate, page, size).
 * GET /api/owner/bookings -> 200 (PageResponse)
 */
export async function getOwnerBookings(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, OWNER_BOOKINGS_QUERY_KEYS)
  const response = await axiosClient.get('/owner/bookings', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Lấy thống kê doanh thu & lượt đặt theo ngày/sân của Owner trong khoảng ngày (fromDate, toDate).
 * GET /api/owner/stats -> 200
 */
export async function getOwnerStats(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, OWNER_STATS_QUERY_KEYS)
  const response = await axiosClient.get('/owner/stats', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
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
