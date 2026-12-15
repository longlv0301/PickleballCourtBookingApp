import { extractApiError, getErrorMessage } from './errorHelper.js'

export const CHAT_MESSAGE_LIMIT = 2000
export const CHAT_TURN_LIMIT = 20

function clipHistoryText(text) {
  let clipped = text.slice(0, CHAT_MESSAGE_LIMIT)
  const last = clipped.charCodeAt(clipped.length - 1)
  if (last >= 0xd800 && last <= 0xdbff) clipped = clipped.slice(0, -1)
  return clipped
}

export function buildChatHistory(turns) {
  return turns.filter((turn) => turn.status === 'done').slice(-5).flatMap((turn) => [
    { role: 'user', content: clipHistoryText(turn.question) },
    { role: 'assistant', content: clipHistoryText(turn.answer) },
  ])
}

export function normalizeChatResponse(data) {
  if (typeof data?.answer !== 'string' || !data.answer.trim() || !Array.isArray(data.recommendedCourts)) {
    const error = new Error('Phản hồi trợ lý chưa hợp lệ. Vui lòng thử lại.')
    error.code = 'CHAT_RESPONSE_INVALID'
    throw error
  }
  const seen = new Set()
  const courts = data.recommendedCourts.filter((court) => {
    if (!court || !Number.isSafeInteger(court.id) || court.id <= 0 || seen.has(court.id)) return false
    if (typeof court.name !== 'string' || typeof court.facilityName !== 'string'
      || typeof court.city !== 'string' || typeof court.courtType !== 'string'
      || typeof court.pricePerHour !== 'number' || !Number.isFinite(court.pricePerHour) || court.pricePerHour < 0) return false
    seen.add(court.id)
    return true
  }).slice(0, 3)
  return { answer: data.answer.trim(), recommendedCourts: courts }
}

const CHAT_ERRORS = {
  CHAT_DISABLED: 'Trợ lý AI đang tạm tắt. Bạn có thể tìm sân trên Trang chủ.',
  CHAT_NOT_CONFIGURED: 'Trợ lý AI chưa sẵn sàng. Vui lòng thử lại sau.',
  CHAT_PROVIDER_AUTH: 'Trợ lý AI chưa kết nối được. Vui lòng thử lại sau.',
  CHAT_MODEL_UNAVAILABLE: 'Trợ lý AI hiện chưa khả dụng. Vui lòng thử lại sau.',
  CHAT_QUOTA_EXCEEDED: 'Trợ lý đã hết hạn mức lượt dùng. Vui lòng quay lại sau.',
  CHAT_RATE_LIMITED: 'Bạn đã hỏi 5 lần trong một phút. Hãy đợi khoảng một phút rồi thử lại.',
  CHAT_BUSY: 'Trợ lý đang bận. Hãy thử lại sau vài giây.',
  CHAT_TIMEOUT: 'Trợ lý phản hồi quá lâu. Bạn có thể thử lại hoặc hỏi ngắn gọn hơn.',
  CHAT_CATALOG_CHANGED: 'Thông tin sân vừa thay đổi. Hãy thử lại để nhận thông tin mới.',
  CHAT_RESPONSE_INVALID: 'Phản hồi trợ lý chưa hợp lệ. Vui lòng thử lại.',
  CHAT_RESPONSE_INCOMPLETE: 'Câu trả lời chưa hoàn tất. Hãy thử lại hoặc hỏi ngắn gọn hơn.',
  CHAT_BLOCKED: 'Trợ lý chưa thể trả lời nội dung này. Hãy hỏi về sân, thanh toán hoặc ưu đãi.',
  CHAT_PROVIDER_UNAVAILABLE: 'Trợ lý đang mất kết nối. Vui lòng thử lại sau.',
}

export function getChatErrorMessage(error) {
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') return CHAT_ERRORS.CHAT_TIMEOUT
  if (error?.code === 'CHAT_RESPONSE_INVALID') return CHAT_ERRORS.CHAT_RESPONSE_INVALID
  const { code } = extractApiError(error)
  return CHAT_ERRORS[code] || getErrorMessage(error, 'Chưa thể gửi câu hỏi. Vui lòng thử lại.')
}
