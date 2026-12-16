import axiosClient from './axiosClient.js'
import { COURT_STATUS, FACILITY_STATUS } from '../utils/constants.js'
import { normalizePageResponse, paginateArray } from '../utils/errorHelper.js'
import { formatTime, toApiDate } from '../utils/formatDate.js'
import { parseMapLayout } from '../utils/mapLayoutHelper.js'

const FACILITY_QUERY_KEYS = ['keyword', 'district', 'city', 'status', 'page', 'size']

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

export function normalizeFacilityDto(facility) {
  if (!facility || typeof facility !== 'object') return facility
  return {
    ...facility,
    openTime: facility.openTime ? formatTime(facility.openTime) : '06:00',
    closeTime: facility.closeTime ? formatTime(facility.closeTime) : '22:00',
    mapLayout: facility.mapLayout ? parseMapLayout(facility.mapLayout) : null,
    rawMapLayout: typeof facility.mapLayout === 'string' ? facility.mapLayout : null,
  }
}

export function normalizeCourtDto(court, facilityMap = null) {
  if (!court || typeof court !== 'object') return court

  const matchedFacility =
    court.facility ||
    (facilityMap && court.facilityId !== undefined && court.facilityId !== null
      ? facilityMap.get(String(court.facilityId)) || null
      : null) ||
    (court.facilityId !== undefined && court.facilityId !== null
      ? {
          id: court.facilityId,
          name: court.facilityName || '',
        }
      : null)

  return {
    ...court,
    type: court.type || court.courtTypeName || '',
    facility: matchedFacility,
  }
}

function normalizeSortParam(sortParam) {
  if (!sortParam || typeof sortParam !== 'string') return undefined
  const [rawField, rawDirection = 'asc'] = sortParam.split(',')
  const field = rawField.trim() === 'price' ? 'pricePerHour' : rawField.trim()
  const direction = rawDirection.trim().toLowerCase() === 'desc' ? 'desc' : 'asc'
  return field ? `${field},${direction}` : undefined
}

function sortCourts(courts, sortParam) {
  const normalized = normalizeSortParam(sortParam)
  if (!normalized) return courts
  const [field, direction] = normalized.split(',')
  const dir = direction === 'desc' ? -1 : 1

  return [...courts].sort((a, b) => {
    if (field === 'pricePerHour') {
      const diff = (Number(a.pricePerHour) || 0) - (Number(b.pricePerHour) || 0)
      return diff * dir
    }
    if (field === 'name') {
      return String(a.name || '').localeCompare(String(b.name || ''), 'vi') * dir
    }
    return ((Number(a.id) || 0) - (Number(b.id) || 0)) * dir
  })
}

/**
 * Lấy danh sách sân công khai (thuộc cơ sở ACTIVE, gồm sân ACTIVE & MAINTENANCE) có lọc/sắp xếp/phân trang.
 * BE: GET /api/v1/courts/search + enrich từ GET /api/v1/facilities/search?status=ACTIVE
 */
export async function getCourts(params = {}, config = {}) {
  const page = Number.isInteger(Number(params.page)) && Number(params.page) >= 0 ? Number(params.page) : 0
  const size = Number(params.size) > 0 ? Number(params.size) : 9

  const searchParams = cleanParams({
    facilityId: params.facilityId,
    courtTypeId: params.typeId ?? params.courtTypeId,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    sort: normalizeSortParam(params.sort),
    page: 0,
    size: 200,
  })

  const [courtsRes, facilitiesRes] = await Promise.all([
    axiosClient.get('/courts/search', {
      ...config,
      publicEndpoint: true,
      params: { ...config.params, ...searchParams },
    }),
    axiosClient.get('/facilities/search', {
      ...config,
      publicEndpoint: true,
      params: { status: FACILITY_STATUS.ACTIVE, page: 0, size: 200 },
    }),
  ])

  const activeFacilities = normalizePageResponse(facilitiesRes.data, 200).content.map(
    normalizeFacilityDto,
  )
  const facilityMap = new Map(activeFacilities.map((f) => [String(f.id), f]))

  const rawCourts = normalizePageResponse(courtsRes.data, 200).content

  const normalizedDistrict = typeof params.district === 'string' ? params.district.trim().toLowerCase() : ''
  const normalizedKeyword = typeof params.keyword === 'string' ? params.keyword.trim().toLowerCase() : ''

  let filtered = rawCourts
    .filter((court) => court.status !== COURT_STATUS.INACTIVE)
    .filter((court) => facilityMap.has(String(court.facilityId)))
    .map((court) => normalizeCourtDto(court, facilityMap))

  if (normalizedDistrict) {
    filtered = filtered.filter(
      (court) => String(court.facility?.district || '').trim().toLowerCase() === normalizedDistrict,
    )
  }

  if (normalizedKeyword) {
    filtered = filtered.filter((court) => {
      const haystack = [
        court.name,
        court.type,
        court.surface,
        court.facility?.name,
        court.facility?.address,
        court.facility?.district,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(normalizedKeyword)
    })
  }

  const sorted = sortCourts(filtered, params.sort)
  return paginateArray(sorted, page, size)
}

/**
 * Lấy chi tiết một sân kèm thông tin cơ sở đầy đủ.
 * BE: GET /api/v1/courts/{id} + GET /api/v1/facilities/{facilityId}
 */
export async function getCourtById(id, config = {}) {
  const courtRes = await axiosClient.get(`/courts/${encodeURIComponent(id)}`, {
    ...config,
    publicEndpoint: true,
  })
  const rawCourt = courtRes.data

  if (!rawCourt) return rawCourt

  let facility = rawCourt.facility || null
  if (!facility && rawCourt.facilityId !== undefined && rawCourt.facilityId !== null) {
    try {
      const facilityRes = await axiosClient.get(
        `/facilities/${encodeURIComponent(rawCourt.facilityId)}`,
        {
          ...config,
          publicEndpoint: true,
        },
      )
      facility = normalizeFacilityDto(facilityRes.data)
    } catch {
      facility = {
        id: rawCourt.facilityId,
        name: rawCourt.facilityName || '',
      }
    }
  }

  return normalizeCourtDto({ ...rawCourt, facility })
}

/**
 * Lấy các khung giờ đã đặt (PENDING / APPROVED) của một sân trong ngày (yyyy-MM-dd).
 * BE: GET /api/v1/bookings/booked-slots?courtId={id}&date=yyyy-MM-dd
 */
export async function getCourtAvailability(id, date, config = {}) {
  const normalizedDate = date instanceof Date ? toApiDate(date) : date
  const cleanedParams = cleanParams({ courtId: id, date: normalizedDate })
  const response = await axiosClient.get('/bookings/booked-slots', {
    ...config,
    publicEndpoint: true,
    params: { ...config.params, ...cleanedParams },
  })

  const rawList = Array.isArray(response.data)
    ? response.data
    : Array.isArray(response.data?.bookedSlots)
      ? response.data.bookedSlots
      : []

  const bookedSlots = rawList.map((slot) => ({
    id: slot.id,
    startTime: formatTime(slot.startTime),
    endTime: formatTime(slot.endTime),
    status: slot.status,
  }))

  return {
    courtId: Number(id) || id,
    date: normalizedDate,
    slots: bookedSlots,
    bookedSlots,
  }
}

/**
 * Lấy danh sách loại sân cố định.
 * BE: GET /api/v1/court-types -> 200 (List)
 */
export async function getCourtTypes(config = {}) {
  const response = await axiosClient.get('/court-types', {
    ...config,
    publicEndpoint: true,
  })
  return Array.isArray(response.data) ? response.data : []
}

/**
 * Lấy danh sách cơ sở ACTIVE có tìm kiếm/lọc quận/phân trang.
 * BE: GET /api/v1/facilities/search?status=ACTIVE
 */
export async function getFacilities(params = {}, config = {}) {
  const cleanedParams = cleanParams(
    { status: FACILITY_STATUS.ACTIVE, ...params },
    FACILITY_QUERY_KEYS,
  )
  const response = await axiosClient.get('/facilities/search', {
    ...config,
    publicEndpoint: true,
    params: { ...config.params, ...cleanedParams },
  })
  const pageData = normalizePageResponse(response.data, Number(params.size) || 10)
  return {
    ...pageData,
    content: pageData.content.map(normalizeFacilityDto),
  }
}

/**
 * Lấy chi tiết một cơ sở kèm danh sách sân trực thuộc.
 * BE: GET /api/v1/facilities/{id} + GET /api/v1/courts/facility/{id}
 */
export async function getFacilityById(id, config = {}) {
  const [facilityRes, courtsRes] = await Promise.all([
    axiosClient.get(`/facilities/${encodeURIComponent(id)}`, {
      ...config,
      publicEndpoint: true,
    }),
    axiosClient.get(`/courts/facility/${encodeURIComponent(id)}`, {
      ...config,
      publicEndpoint: true,
      params: { page: 0, size: 100 },
    }),
  ])

  const facility = normalizeFacilityDto(facilityRes.data)
  const rawCourts = normalizePageResponse(courtsRes.data, 100).content
  const courts = rawCourts
    .filter((court) => court.status !== COURT_STATUS.INACTIVE)
    .map((court) => normalizeCourtDto({ ...court, facility }))

  return {
    ...facility,
    courts,
  }
}

/**
 * Lấy danh sách quận/huyện từ các cơ sở đang hoạt động (BE chưa có endpoint /facilities/districts).
 */
export async function getDistricts(config = {}) {
  const response = await axiosClient.get('/facilities/search', {
    ...config,
    publicEndpoint: true,
    params: { status: FACILITY_STATUS.ACTIVE, page: 0, size: 200 },
  })
  const facilities = normalizePageResponse(response.data, 200).content
  const unique = new Set()

  facilities.forEach((facility) => {
    const district = typeof facility?.district === 'string' ? facility.district.trim() : ''
    if (district) unique.add(district)
  })

  return Array.from(unique).sort((a, b) => a.localeCompare(b, 'vi'))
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
