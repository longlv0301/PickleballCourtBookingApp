import axiosClient from './axiosClient.js'
import { toApiDate } from '../utils/formatDate.js'

const COURT_QUERY_KEYS = [
  'keyword',
  'typeId',
  'facilityId',
  'district',
  'minPrice',
  'maxPrice',
  'sort',
  'page',
  'size',
]

const FACILITY_QUERY_KEYS = ['keyword', 'district', 'page', 'size']

/**
 * Loại bỏ các query param rỗng (undefined, null, chuỗi trống/chỉ khoảng trắng, NaN)
 * trước khi gửi lên BE. Giữ nguyên giá trị 0 (ví dụ page=0, minPrice=0).
 */
function cleanParams(params = {}, allowedKeys = null) {
  if (!params || typeof params !== 'object') return {}

  const entries = allowedKeys
    ? allowedKeys.map((key) => [key, params[key]])
    : Object.entries(params)

  const cleaned = {}

  for (const [key, rawValue] of entries) {
    if (rawValue === undefined || rawValue === null) continue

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
 * Lấy danh sách sân công khai (thuộc cơ sở ACTIVE, gồm sân ACTIVE & MAINTENANCE) có lọc/sắp xếp/phân trang.
 * GET /api/courts -> 200 (PageResponse)
 */
export async function getCourts(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, COURT_QUERY_KEYS)
  const response = await axiosClient.get('/courts', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Lấy chi tiết một sân kèm thông tin cơ sở.
 * GET /api/courts/{id} -> 200
 */
export async function getCourtById(id, config = {}) {
  const response = await axiosClient.get(`/courts/${encodeURIComponent(id)}`, config)
  return response.data
}

/**
 * Lấy các khung giờ đã đặt (PENDING / APPROVED) của một sân trong ngày (yyyy-MM-dd).
 * GET /api/courts/{id}/availability?date=yyyy-MM-dd -> 200
 */
export async function getCourtAvailability(id, date, config = {}) {
  const normalizedDate = date instanceof Date ? toApiDate(date) : date
  const cleanedParams = cleanParams({ date: normalizedDate })
  const response = await axiosClient.get(`/courts/${encodeURIComponent(id)}/availability`, {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Lấy danh sách loại sân cố định (Indoor, Outdoor, Covered...).
 * GET /api/court-types -> 200
 */
export async function getCourtTypes(config = {}) {
  const response = await axiosClient.get('/court-types', config)
  return response.data
}

/**
 * Lấy danh sách cơ sở ACTIVE có tìm kiếm/lọc quận/phân trang.
 * GET /api/facilities -> 200 (PageResponse)
 */
export async function getFacilities(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, FACILITY_QUERY_KEYS)
  const response = await axiosClient.get('/facilities', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Lấy chi tiết một cơ sở kèm danh sách sân trực thuộc.
 * GET /api/facilities/{id} -> 200
 */
export async function getFacilityById(id, config = {}) {
  const response = await axiosClient.get(`/facilities/${encodeURIComponent(id)}`, config)
  return response.data
}

/**
 * Lấy danh sách quận/huyện chuẩn hóa cho bộ lọc và form.
 * GET /api/facilities/districts -> 200
 */
export async function getDistricts(config = {}) {
  const response = await axiosClient.get('/facilities/districts', config)
  return response.data
}

const courtApi = {
  getCourts,
  getCourtById,
  getCourtAvailability,
  getCourtTypes,
  getFacilities,
  getFacilityById,
  getDistricts,
}

export default courtApi
