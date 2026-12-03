const pad2 = (num) => String(num).padStart(2, '0')

/**
 * Chuyển chuỗi yyyy-MM-dd sang Date theo giờ local (tránh lệch múi giờ UTC).
 */
export function parseApiDate(dateStr) {
  if (!dateStr) return null
  if (dateStr instanceof Date) {
    return Number.isNaN(dateStr.getTime()) ? null : new Date(dateStr.getFullYear(), dateStr.getMonth(), dateStr.getDate())
  }
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) {
    const [, year, month, day] = match
    return new Date(Number(year), Number(month) - 1, Number(day))
  }
  const parsed = new Date(dateStr)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * Định dạng ngày hiển thị: dd/MM/yyyy
 */
export function formatDate(value) {
  const date = parseApiDate(value)
  if (!date) return ''
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`
}

/**
 * Định dạng ngày giờ hiển thị: dd/MM/yyyy HH:mm
 */
export function formatDateTime(value) {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/**
 * Định dạng ngày gửi lên BE: yyyy-MM-dd
 */
export function toApiDate(value) {
  const date = parseApiDate(value)
  if (!date) return ''
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * Lấy ngày hôm nay theo định dạng yyyy-MM-dd (giờ local)
 */
export function getTodayApiDate() {
  return toApiDate(new Date())
}

/**
 * Chuẩn hóa giờ HH:mm (cắt giây nếu BE trả HH:mm:ss)
 */
export function formatTime(timeStr) {
  if (!timeStr) return ''
  return String(timeStr).slice(0, 5)
}

/**
 * Hiển thị khung giờ: 18:00 - 20:00
 */
export function formatTimeRange(startTime, endTime) {
  const start = formatTime(startTime)
  const end = formatTime(endTime)
  if (!start || !end) return ''
  return `${start} - ${end}`
}

/**
 * Tạo Date từ bookingDate (yyyy-MM-dd) và time (HH:mm)
 */
function combineDateAndTime(bookingDate, timeStr) {
  const date = parseApiDate(bookingDate)
  if (!date || !timeStr) return null
  const [hours, minutes = 0] = formatTime(timeStr).split(':').map(Number)
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes, 0, 0)
}

/**
 * Kiểm tra booking đã đến hoặc qua giờ bắt đầu chưa
 */
export function isBookingPastStart(bookingDate, startTime, now = new Date()) {
  const startDateTime = combineDateAndTime(bookingDate, startTime)
  if (!startDateTime) return false
  return startDateTime.getTime() <= now.getTime()
}

/**
 * BR-17: Booking APPROVED đã qua giờ kết thúc được FE hiển thị là "Đã hoàn thành"
 */
export function isBookingCompleted(booking, now = new Date()) {
  if (!booking || booking.status !== 'APPROVED') return false
  const endDateTime = combineDateAndTime(booking.bookingDate, booking.endTime)
  if (!endDateTime) return false
  return endDateTime.getTime() <= now.getTime()
}
