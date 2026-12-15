import axiosClient from './axiosClient.js'
import { BOOKING_STATUS } from '../utils/constants.js'
import { normalizePageResponse, paginateArray } from '../utils/errorHelper.js'
import { formatTime, isBookingCompleted, toApiDate } from '../utils/formatDate.js'

function toApiLocalTime(timeStr) {
  if (!timeStr) return timeStr
  const trimmed = String(timeStr).trim()
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00`
  }
  return trimmed
}

export function normalizeBookingDto(booking) {
  if (!booking || typeof booking !== 'object') return booking
  const isPending = booking.status === BOOKING_STATUS.PENDING
  return {
    ...booking,
    startTime: formatTime(booking.startTime),
    endTime: formatTime(booking.endTime),
    userFullName: booking.userFullName || booking.userName || '',
    userName: booking.userName || booking.userFullName || '',
    canCancel: typeof booking.canCancel === 'boolean' ? booking.canCancel : isPending,
    canPay: typeof booking.canPay === 'boolean' ? booking.canPay : isPending,
  }
}

export function filterAndSortBookings(bookings, params = {}) {
  const status = typeof params.status === 'string' ? params.status.trim() : ''
  const fromDate =
    params.fromDate instanceof Date ? toApiDate(params.fromDate) : String(params.fromDate || '').trim()
  const toDate =
    params.toDate instanceof Date ? toApiDate(params.toDate) : String(params.toDate || '').trim()
  const facilityId = params.facilityId !== undefined && params.facilityId !== null ? String(params.facilityId).trim() : ''
  const courtId = params.courtId !== undefined && params.courtId !== null ? String(params.courtId).trim() : ''

  let list = Array.isArray(bookings) ? [...bookings] : []

  if (status === BOOKING_STATUS.COMPLETED) {
    list = list.filter((item) => isBookingCompleted(item))
  } else if (status) {
    list = list.filter((item) => item.status === status)
  }
  if (fromDate) {
    list = list.filter((item) => String(item.bookingDate || '') >= fromDate)
  }
  if (toDate) {
    list = list.filter((item) => String(item.bookingDate || '') <= toDate)
  }
  if (facilityId) {
    list = list.filter((item) => String(item.facilityId) === facilityId)
  }
  if (courtId) {
    list = list.filter((item) => String(item.courtId) === courtId)
  }

  const sortParam = typeof params.sort === 'string' ? params.sort.trim() : 'bookingDate,desc'
  const [rawField, rawDir = 'desc'] = sortParam.split(',')
  const field = rawField.trim()
  const dir = rawDir.trim().toLowerCase() === 'asc' ? 1 : -1

  list.sort((a, b) => {
    if (field === 'bookingDate') {
      const dateCmp = String(a.bookingDate || '').localeCompare(String(b.bookingDate || ''))
      if (dateCmp !== 0) return dateCmp * dir
      const timeCmp = String(a.startTime || '').localeCompare(String(b.startTime || ''))
      if (timeCmp !== 0) return timeCmp * dir
    }
    return ((Number(a.id) || 0) - (Number(b.id) || 0)) * dir
  })

  return list
}

/**
 * Tạo đơn đặt sân mới (trạng thái ban đầu PENDING).
 * BE: POST /api/v1/bookings -> 201
 */
export async function createBooking(data = {}, config = {}) {
  const payload = { ...data }

  if (payload.bookingDate instanceof Date) {
    payload.bookingDate = toApiDate(payload.bookingDate)
  }

  if (payload.startTime) {
    payload.startTime = toApiLocalTime(payload.startTime)
  }

  if (payload.endTime) {
    payload.endTime = toApiLocalTime(payload.endTime)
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
  return normalizeBookingDto(response.data)
}

/**
 * Lấy danh sách booking của người dùng hiện tại có lọc theo trạng thái, khoảng ngày, sắp xếp và phân trang.
 * BE: GET /api/v1/bookings/me -> 200 (Spring Page<BookingResponse>)
 */
export async function getMyBookings(params = {}, config = {}) {
  const page = Number.isInteger(Number(params.page)) && Number(params.page) >= 0 ? Number(params.page) : 0
  const size = Number(params.size) > 0 ? Number(params.size) : 10

  const hasClientFilters = Boolean(params.status || params.fromDate || params.toDate)

  if (!hasClientFilters) {
    const response = await axiosClient.get('/bookings/me', {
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

  const response = await axiosClient.get('/bookings/me', {
    ...config,
    params: {
      ...config.params,
      page: 0,
      size: 200,
    },
  })
  const allItems = normalizePageResponse(response.data, 200).content.map(normalizeBookingDto)
  const filtered = filterAndSortBookings(allItems, params)
  return paginateArray(filtered, page, size)
}

/**
 * Lấy chi tiết một booking của người dùng hiện tại.
 * BE: GET /api/v1/bookings/{id} -> 200
 */
export async function getBookingById(id, config = {}) {
  const response = await axiosClient.get(`/bookings/${encodeURIComponent(id)}`, config)
  return normalizeBookingDto(response.data)
}

/**
 * Tạo URL thanh toán qua cổng thanh toán (sandbox) cho booking PENDING còn hạn.
 * BE tạo URL VNPAY đã ký; giá tiền luôn lấy từ booking trong database.
 */
export async function payBooking(id, config = {}) {
  try {
    const response = await axiosClient.post(`/bookings/${encodeURIComponent(id)}/pay`, null, config)
    return response.data
  } catch (error) {
    if (error?.response?.status === 404) {
      const friendlyError = new Error(
        'Không tìm thấy đơn đặt sân hoặc dịch vụ thanh toán. Vui lòng tải lại trang.',
      )
      friendlyError.response = {
        ...error.response,
        data: {
          ...error.response.data,
          message: 'Không tìm thấy đơn đặt sân hoặc dịch vụ thanh toán. Vui lòng tải lại trang.',
        },
      }
      throw friendlyError
    }
    throw error
  }
}

/**
 * Hủy một booking của người dùng hiện tại.
 * BE: PATCH /api/v1/bookings/{id}/cancel -> 200
 */
export async function cancelBooking(id, config = {}) {
  const response = await axiosClient.patch(`/bookings/${encodeURIComponent(id)}/cancel`, null, config)
  return normalizeBookingDto(response.data)
}

const bookingApi = {
  createBooking,
  getMyBookings,
  getBookingById,
  payBooking,
  cancelBooking,
}

export default bookingApi
