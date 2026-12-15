import test from 'node:test'
import assert from 'node:assert/strict'
import { buildChatHistory, getChatErrorMessage, normalizeChatResponse } from '../src/utils/chatUtils.js'

test('history sends only the last five completed exchanges, excluding failed and pending questions', () => {
  const completed = Array.from({ length: 8 }, (_, i) => ({ status: 'done', question: `Q${i}`, answer: `A${i}` }))
  const history = buildChatHistory([...completed, { status: 'error', question: 'failed' }, { status: 'pending', question: 'pending' }])
  assert.equal(history.length, 10)
  assert.deepEqual(history[0], { role: 'user', content: 'Q3' })
  assert.deepEqual(history.at(-1), { role: 'assistant', content: 'A7' })
  assert.equal(history.some((message) => message.content === 'failed' || message.content === 'pending'), false)
})

test('long answers respect backend history limits without splitting a surrogate pair', () => {
  const history = buildChatHistory([{ status: 'done', question: 'a'.repeat(1999) + '🎾', answer: 'b'.repeat(6000) }])
  assert.equal(history[0].content.length, 1999)
  assert.equal(history[1].content.length, 2000)
})

test('plain answer text is preserved and unsafe or duplicate card identifiers cannot become routes', () => {
  const court = { id: 1, name: 'Sân A', facilityName: 'Cơ sở A', city: 'Hà Nội', courtType: 'Trong nhà', pricePerHour: 180000 }
  const normalized = normalizeChatResponse({ answer: '<b>Văn bản</b>\nDòng thứ hai', recommendedCourts: [
    court, court, { ...court, id: 'https://other.example' }, { ...court, id: -1 }, { ...court, id: 2, pricePerHour: NaN },
  ] })
  assert.equal(normalized.answer, '<b>Văn bản</b>\nDòng thứ hai')
  assert.deepEqual(normalized.recommendedCourts, [court])
})

test('a malformed successful response becomes a friendly chat error', () => {
  assert.throws(() => normalizeChatResponse({ answer: '', recommendedCourts: [] }), { code: 'CHAT_RESPONSE_INVALID' })
  assert.throws(() => normalizeChatResponse({ answer: 'x', recommendedCourts: null }), { code: 'CHAT_RESPONSE_INVALID' })
})

test('quota, timeout and changed catalog errors have actionable Vietnamese messages', () => {
  assert.match(getChatErrorMessage({ response: { status: 503, data: { code: 'CHAT_QUOTA_EXCEEDED' } } }), /hạn mức/)
  assert.match(getChatErrorMessage({ code: 'ECONNABORTED' }), /quá lâu/)
  assert.match(getChatErrorMessage({ response: { status: 409, data: { code: 'CHAT_CATALOG_CHANGED' } } }), /thông tin mới/)
  assert.match(getChatErrorMessage({ code: 'ERR_NETWORK' }), /kết nối/)
})
