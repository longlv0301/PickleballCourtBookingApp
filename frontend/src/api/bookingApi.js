import axiosClient from './axiosClient.js'
import { toApiDate } from '../utils/formatDate.js'

const MY_BOOKINGS_QUERY_KEYS = ['status', 'fromDate', 'toDate', 'sort', 'page', 'size']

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
 * Tạo đơn đặt sân mới (trạng thái ban đầu PENDING).
 * POST /api/bookings -> 201
 */
export async function createBooking(data = {}, config = {}) {
  const payload = { ...data }

  if (payload.bookingDate instanceof Date) {
    payload.bookingDate = toApiDate(payload.bookingDate)
  }

  if (typeof payload.note === 'string') {
    const trimmedNote = payload.note.trim()
    if (trimmedNote) {
      payload.note = trimmedNote
    } else {
      delete payload.note
    }
  }

  const response = await axiosClient.post('/bookings', payload, config)
  return response.data
}

/**
 * Lấy danh sách booking của người dùng hiện tại có lọc theo trạng thái, khoảng ngày, sắp xếp và phân trang.
 * GET /api/bookings/me -> 200 (PageResponse)
 */
export async function getMyBookings(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, MY_BOOKINGS_QUERY_KEYS)
  const response = await axiosClient.get('/bookings/me', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Lấy chi tiết một booking của người dùng hiện tại.
 * GET /api/bookings/{id} -> 200
 */
export async function getBookingById(id, config = {}) {
  const response = await axiosClient.get(`/bookings/${encodeURIComponent(id)}`, config)
  return response.data
}

/**
 * Tạo URL thanh toán qua cổng thanh toán (sandbox) cho booking PENDING còn hạn.
 * POST /api/bookings/{id}/pay -> 200 ({ bookingId, paymentUrl, expiresAt })
 */
export async function payBooking(id, config = {}) {
  const response = await axiosClient.post(`/bookings/${encodeURIComponent(id)}/pay`, null, config)
  return response.data
}

/**
 * Hủy một booking của người dùng hiện tại (khi còn PENDING và chưa hết hạn).
 * PATCH /api/bookings/{id}/cancel -> 200
 */
export async function cancelBooking(id, config = {}) {
  const response = await axiosClient.patch(`/bookings/${encodeURIComponent(id)}/cancel`, null, config)
  return response.data
}

const bookingApi = {
  createBooking,
  getMyBookings,
  getBookingById,
  payBooking,
  cancelBooking,
}

export default bookingApi
