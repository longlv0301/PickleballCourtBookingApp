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
 * Chuẩn hóa lỗi từ Axios response theo định dạng BE:
 * { status, code, message, errors: [{ field, message }] }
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
  return {
    status: data.status || response.status,
    code: data.code || null,
    message: data.message || '',
    fieldErrors: Array.isArray(data.errors) ? data.errors : [],
  }
}

/**
 * Lấy thông báo lỗi tiếng Việt thân thiện cho người dùng
 */
export function getErrorMessage(error, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại sau.') {
  const { code, message } = extractApiError(error)
  if (code && ERROR_MESSAGES_VI[code]) {
    return ERROR_MESSAGES_VI[code]
  }
  return message || fallback
}

/**
 * Map danh sách lỗi theo field từ BE vào Formik (setFieldError).
 * Trả về true nếu có ít nhất 1 lỗi field được map.
 */
export function mapApiErrorsToFormik(error, setFieldError) {
  if (typeof setFieldError !== 'function') return false
  const { code, fieldErrors } = extractApiError(error)

  if (fieldErrors.length > 0) {
    fieldErrors.forEach(({ field, message }) => {
      if (field && message) {
        setFieldError(field, message)
      }
    })
    return true
  }

  if (code === ERROR_CODES.EMAIL_EXISTS) {
    setFieldError('email', ERROR_MESSAGES_VI[ERROR_CODES.EMAIL_EXISTS])
    return true
  }

  return false
}
