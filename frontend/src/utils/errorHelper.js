import { ERROR_CODES, MAX_PENDING_BOOKINGS, PAYMENT_HOLD_MINUTES } from './constants.js'

export const ERROR_MESSAGES_VI = {
  [ERROR_CODES.VALIDATION_FAILED]: 'Dữ liệu nhập chưa hợp lệ. Vui lòng kiểm tra lại.',
  [ERROR_CODES.BAD_CREDENTIALS]: 'Email hoặc mật khẩu không chính xác.',
  [ERROR_CODES.TOKEN_INVALID]: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  [ERROR_CODES.ACCOUNT_LOCKED]: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.',
  [ERROR_CODES.ROLE_FORBIDDEN]: 'Bạn không có quyền truy cập chức năng này.',
  [ERROR_CODES.NOT_OWNER]: 'Bạn không có quyền thao tác trên tài nguyên này.',
  [ERROR_CODES.NOT_FOUND]: 'Không tìm thấy dữ liệu yêu cầu.',
  [ERROR_CODES.EMAIL_EXISTS]: 'Email này đã được sử dụng.',
  [ERROR_CODES.BOOKING_OVERLAP]: 'Khung giờ bạn chọn đã có người đặt. Vui lòng chọn khung giờ khác.',
  [ERROR_CODES.BOOKING_EXPIRED]: `Đơn đặt sân đã quá hạn thanh toán ${PAYMENT_HOLD_MINUTES} phút.`,
  [ERROR_CODES.COURT_NOT_BOOKABLE]: 'Sân hiện đang bảo trì hoặc cơ sở đã ngừng hoạt động.',
  [ERROR_CODES.TOO_MANY_PENDING]: `Bạn đã đạt giới hạn tối đa ${MAX_PENDING_BOOKINGS} đơn đặt sân đang chờ thanh toán.`,
  [ERROR_CODES.INVALID_BOOKING_STATE]: 'Trạng thái đơn đặt sân không còn hợp lệ để thực hiện thao tác này.',
  [ERROR_CODES.INVALID_PAYMENT_SIGNATURE]: 'Chữ ký xác thực từ cổng thanh toán không hợp lệ.',
  [ERROR_CODES.HAS_BOOKINGS]: 'Không thể xóa vì đã có lịch sử đặt sân hoặc cơ sở vẫn còn sân. Hãy chuyển trạng thái sang ngừng hoạt động/bảo trì.',
  [ERROR_CODES.OWNER_HAS_ACTIVE_DATA]: 'Không thể hạ quyền chủ sân khi vẫn còn cơ sở đang hoạt động hoặc đơn đặt sân sắp tới.',
}

/**
 * Suy luận mã lỗi chuẩn khi Spring Boot BE chưa trả trường `code` trong ErrorResponse.
 */
function inferErrorCode(status, message, rawCode) {
  if (rawCode) return rawCode

  const normalizedMsg = String(message || '').toLowerCase()

  if (status === 400 || status === 409) {
    if (normalizedMsg.includes('email đã được sử dụng') || normalizedMsg.includes('email already')) {
      return ERROR_CODES.EMAIL_EXISTS
    }
    if (
      normalizedMsg.includes('đã có người đặt') ||
      normalizedMsg.includes('trùng khung giờ') ||
      normalizedMsg.includes('trùng lịch')
    ) {
      return ERROR_CODES.BOOKING_OVERLAP
    }
    if (
      normalizedMsg.includes('bảo trì') ||
      normalizedMsg.includes('ngừng hoạt động') ||
      normalizedMsg.includes('ngưng hoạt động')
    ) {
      return ERROR_CODES.COURT_NOT_BOOKABLE
    }
    if (normalizedMsg.includes('quá hạn') || normalizedMsg.includes('hết hạn thanh toán')) {
      return ERROR_CODES.BOOKING_EXPIRED
    }
    if (
      normalizedMsg.includes('chỉ có thể hủy đơn') ||
      normalizedMsg.includes('không thể cập nhật trạng thái')
    ) {
      return ERROR_CODES.INVALID_BOOKING_STATE
    }
  }

  if (status === 401) {
    if (
      normalizedMsg.includes('email hoặc mật khẩu không chính xác') ||
      normalizedMsg.includes('bad credentials')
    ) {
      return ERROR_CODES.BAD_CREDENTIALS
    }
  }

  if (status === 403) {
    if (
      normalizedMsg.includes('bị khóa') ||
      normalizedMsg.includes('chưa được kích hoạt') ||
      normalizedMsg.includes('disabled')
    ) {
      return ERROR_CODES.ACCOUNT_LOCKED
    }
    if (
      normalizedMsg.includes('không có quyền chỉnh sửa') ||
      normalizedMsg.includes('không có quyền quản lý sân') ||
      normalizedMsg.includes('không có quyền xem đơn đặt sân') ||
      normalizedMsg.includes('của chính mình') ||
      normalizedMsg.includes('chỉ chủ cơ sở')
    ) {
      return ERROR_CODES.NOT_OWNER
    }
    if (
      normalizedMsg.includes('không có quyền truy cập') ||
      normalizedMsg.includes('chỉ tài khoản') ||
      normalizedMsg.includes('không có quyền tạo tài khoản')
    ) {
      return ERROR_CODES.ROLE_FORBIDDEN
    }
  }

  if (status === 404) {
    return ERROR_CODES.NOT_FOUND
  }

  return null
}

/**
 * Chuẩn hóa lỗi từ Axios response (hỗ trợ cả chuẩn { code, errors: [] }
 * và chuẩn Spring Boot { status, error, message, validationErrors: { field: msg } }).
 */
export function extractApiError(error) {
  const response = error?.response
  if (!response) {
    return {
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.',
      fieldErrors: [],
    }
  }

  const data = response.data || {}
  const status = data.status || response.status
  const message = data.message || ''

  let fieldErrors = []
  if (Array.isArray(data.errors)) {
    fieldErrors = data.errors
  } else if (data.validationErrors && typeof data.validationErrors === 'object') {
    fieldErrors = Object.entries(data.validationErrors).map(([field, msg]) => ({
      field,
      message: String(msg),
    }))
  }

  const code = inferErrorCode(status, message, data.code || null)

  return {
    status,
    code,
    message,
    fieldErrors,
  }
}

/**
 * Chuẩn hóa phân trang Spring Page<T> (hỗ trợ cả Spring Boot 3 flat `{ number, size, totalElements, totalPages }`
 * và Spring Boot 4 VIA_DTO `{ content, page: { number, size, totalElements, totalPages } }`) sang chuẩn FE (`page`).
 */
export function normalizePageResponse(data, fallbackSize = 10) {
  if (!data || typeof data !== 'object') {
    return {
      content: [],
      page: 0,
      size: fallbackSize,
      totalElements: 0,
      totalPages: 0,
    }
  }

  if (Array.isArray(data)) {
    return {
      content: data,
      page: 0,
      size: data.length || fallbackSize,
      totalElements: data.length,
      totalPages: data.length > 0 ? 1 : 0,
    }
  }

  const content = Array.isArray(data.content) ? data.content : []
  const pageMeta = data.page && typeof data.page === 'object' ? data.page : null

  const rawSize = pageMeta?.size ?? data.size
  const size = typeof rawSize === 'number' && rawSize > 0 ? rawSize : fallbackSize

  const rawTotalElements = pageMeta?.totalElements ?? data.totalElements
  const totalElements =
    typeof rawTotalElements === 'number' ? rawTotalElements : content.length

  const rawTotalPages = pageMeta?.totalPages ?? data.totalPages
  const totalPages =
    typeof rawTotalPages === 'number'
      ? rawTotalPages
      : totalElements > 0
        ? Math.ceil(totalElements / size)
        : 0

  const rawPage =
    typeof data.page === 'number'
      ? data.page
      : typeof pageMeta?.number === 'number'
        ? pageMeta.number
        : typeof data.number === 'number'
          ? data.number
          : 0

  return {
    ...data,
    content,
    page: rawPage,
    size,
    totalElements,
    totalPages,
  }
}

/**
 * Phân trang một mảng phía client theo chuẩn PageResponse (0-indexed).
 */
export function paginateArray(items = [], page = 0, size = 10) {
  const safeList = Array.isArray(items) ? items : []
  const safeSize = Number(size) > 0 ? Number(size) : 10
  const safePage = Number(page) >= 0 ? Number(page) : 0
  const totalElements = safeList.length
  const totalPages = totalElements > 0 ? Math.ceil(totalElements / safeSize) : 0
  const start = safePage * safeSize

  return {
    content: safeList.slice(start, start + safeSize),
    page: safePage,
    size: safeSize,
    totalElements,
    totalPages,
  }
}

/**
 * Lấy thông báo lỗi tiếng Việt thân thiện cho người dùng.
 * Ưu tiên message chi tiết bằng tiếng Việt từ BE; nếu BE trả message tiếng Anh kèm mã `code`
 * đã định nghĩa ở mục 7.3 thì dùng bản dịch chuẩn tiếng Việt trong `ERROR_MESSAGES_VI`.
 */
export function getErrorMessage(error, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại sau.') {
  const { code, message } = extractApiError(error)
  const trimmedMessage = typeof message === 'string' ? message.trim() : ''
  const hasVietnameseChars = /[^\x20-\x7E]/.test(trimmedMessage)

  if (trimmedMessage && hasVietnameseChars) {
    return trimmedMessage
  }
  if (code && ERROR_MESSAGES_VI[code]) {
    return ERROR_MESSAGES_VI[code]
  }
  if (trimmedMessage) {
    return trimmedMessage
  }
  return fallback
}

/**
 * Map danh sách lỗi theo field từ BE vào Formik (setFieldError).
 * Trả về true nếu có ít nhất 1 lỗi field được map.
 */
export function mapApiErrorsToFormik(error, setFieldError) {
  if (typeof setFieldError !== 'function') return false
  const { code, fieldErrors } = extractApiError(error)

  if (fieldErrors.length > 0) {
    let mappedCount = 0
    fieldErrors.forEach(({ field, message }) => {
      if (field && message) {
        setFieldError(field, message)
        mappedCount += 1
      }
    })
    if (mappedCount > 0) {
      return true
    }
  }

  if (code === ERROR_CODES.EMAIL_EXISTS) {
    setFieldError('email', ERROR_MESSAGES_VI[ERROR_CODES.EMAIL_EXISTS])
    return true
  }

  return false
}
