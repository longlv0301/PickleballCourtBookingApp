import { useEffect, useId, useRef, useState } from 'react'
import { Bot, LoaderCircle, MessageCircle, Plus, RotateCcw, Send, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { sendChatMessage } from '../api/chatApi.js'
import { useAuth } from '../hooks/useAuth.js'
import { buildChatHistory, CHAT_MESSAGE_LIMIT, CHAT_TURN_LIMIT, getChatErrorMessage } from '../utils/chatUtils.js'
import { ROLES } from '../utils/constants.js'
import ChatCourtCard from './ChatCourtCard.jsx'

const SUGGESTIONS = [
  'Tìm sân trong nhà ở Hà Nội dưới 200.000đ/giờ',
  'Đặt trên 5 giờ được ưu đãi thế nào?',
  'Làm sao nhận voucher từ giờ chơi tích lũy?',
]

export default function AIChatBox() {
  const { user, isAuthenticated, authLoading } = useAuth()
  if (user?.role === ROLES.ADMIN) return null
  // Remount the session on logout/account changes, clearing both history and in-flight requests.
  return <ChatSession key={isAuthenticated ? user.id : 'guest'} authenticated={isAuthenticated} authLoading={authLoading} />
}

function ChatSession({ authenticated, authLoading }) {
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState('')
  const requestRef = useRef(null)
  const inputRef = useRef(null)
  const logRef = useRef(null)
  const panelRef = useRef(null)
  const launcherRef = useRef(null)
  const id = useId()

  useEffect(() => () => {
    const controller = requestRef.current
    requestRef.current = null
    controller?.abort()
  }, [])

  useEffect(() => {
    if (open) (inputRef.current || panelRef.current)?.focus()
  }, [open, authenticated, authLoading])

  useEffect(() => {
    if (open && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [open, turns, sending])

  function closeChat() {
    setOpen(false)
    launcherRef.current?.focus()
  }

  function clearChat() {
    const controller = requestRef.current
    requestRef.current = null
    controller?.abort()
    setTurns([])
    setInput('')
    setSending(false)
    setFormError('')
    inputRef.current?.focus()
  }

  async function sendQuestion(raw, retryId = null) {
    if (!authenticated || authLoading || requestRef.current) return
    const question = raw.trim()
    if (!question) return
    if (question.length > CHAT_MESSAGE_LIMIT) {
      setFormError('Câu hỏi tối đa 2.000 ký tự.')
      return
    }
    const controller = new AbortController()
    const turnId =
      retryId ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `turn-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    const history = buildChatHistory(turns)
    requestRef.current = controller
    setSending(true)
    setFormError('')
    if (retryId) {
      setTurns((previous) => previous.map((turn) => turn.id === retryId ? { ...turn, status: 'pending', error: '' } : turn))
    } else {
      setTurns((previous) => [...previous.slice(-(CHAT_TURN_LIMIT - 1)), { id: turnId, question, status: 'pending' }])
      setInput('')
    }
    try {
      const reply = await sendChatMessage({ message: question, history }, { signal: controller.signal })
      if (requestRef.current !== controller) return
      setTurns((previous) => previous.map((turn) => turn.id === turnId
        ? { ...turn, status: 'done', answer: reply.answer, courts: reply.recommendedCourts } : turn))
    } catch (error) {
      if (controller.signal.aborted || requestRef.current !== controller) return
      setTurns((previous) => previous.map((turn) => turn.id === turnId
        ? { ...turn, status: 'error', error: getChatErrorMessage(error) } : turn))
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setSending(false)
      }
    }
  }

  return (
    <>
      {open && (
        <section className="ai-chat-window" role="dialog" aria-modal="false" aria-labelledby={`${id}-title`}
          id={`${id}-panel`} ref={panelRef} tabIndex={-1}
          onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); closeChat() } }}>
          <header className="ai-chat-header">
            <span className="ai-chat-avatar"><Bot size={23} aria-hidden="true" /></span>
            <div className="flex-grow-1">
              <h2 id={`${id}-title`} className="fs-6 fw-semibold mb-1">Trợ lý Pickleball</h2>
              <p className="small mb-0 opacity-75">Tìm sân · Ưu đãi · Thanh toán</p>
            </div>
            {authenticated && <button type="button" className="ai-chat-header-button" onClick={clearChat}
              aria-label="Bắt đầu cuộc trò chuyện mới" title="Cuộc trò chuyện mới"><Plus size={19} /></button>}
            <button type="button" className="ai-chat-header-button" onClick={closeChat}
              aria-label="Đóng trợ lý AI" title="Thu gọn"><X size={20} /></button>
          </header>

          <div className="ai-chat-log" ref={logRef} role="log" aria-label="Hội thoại với trợ lý AI" aria-live="polite" aria-relevant="additions text">
            {turns.length === 0 && (
              <div className="ai-chat-welcome">
                <span className="ai-chat-welcome-icon"><Bot size={30} aria-hidden="true" /></span>
                <h3 className="h5 fw-semibold mt-3">Bạn muốn tìm sân nào?</h3>
                <p className="small text-secondary mb-3">Mình có thể gợi ý sân theo khu vực, ngân sách và giải thích ưu đãi khi đặt sân.</p>
                <p className="ai-chat-disclosure">Câu hỏi được gửi tới Gemini để hỗ trợ tư vấn.</p>
                {authLoading ? <p className="small text-secondary" role="status">Đang kiểm tra đăng nhập...</p> : !authenticated ? (
                  <Link to="/login" className="btn btn-primary btn-sm" onClick={closeChat}>Đăng nhập để trò chuyện</Link>
                ) : (
                  <div className="d-flex flex-column gap-2 text-start">
                    <span className="small text-secondary">Gợi ý câu hỏi</span>
                    {SUGGESTIONS.map((suggestion) => <button key={suggestion} type="button" className="ai-chat-suggestion"
                      onClick={() => { setInput(suggestion); inputRef.current?.focus() }}>{suggestion}</button>)}
                  </div>
                )}
              </div>
            )}
            {turns.map((turn, index) => (
              <div key={turn.id} className="ai-chat-turn">
                <div className="ai-chat-message ai-chat-user"><span className="visually-hidden">Bạn: </span>{turn.question}</div>
                {turn.status === 'pending' && <div className="ai-chat-pending" role="status"><LoaderCircle size={16} className="spin-icon" aria-hidden="true" /> Đang tìm câu trả lời...</div>}
                {turn.status === 'done' && (
                  <div className="ai-chat-reply">
                    <div className="ai-chat-speaker"><Bot size={14} aria-hidden="true" /> Trợ lý AI</div>
                    <div className="ai-chat-message ai-chat-assistant">{turn.answer}</div>
                    {turn.courts.length > 0 && <div className="d-flex flex-column gap-2 mt-2" aria-label="Các sân gợi ý">
                      {turn.courts.map((court) => <ChatCourtCard key={court.id} court={court} onSelect={closeChat} />)}
                    </div>}
                  </div>
                )}
                {turn.status === 'error' && <div className="ai-chat-error" role="alert">
                  <p className="small mb-2">{turn.error}</p>
                  {index === turns.length - 1 && <button type="button" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                    disabled={sending} onClick={() => sendQuestion(turn.question, turn.id)}><RotateCcw size={13} aria-hidden="true" /> Thử lại câu hỏi</button>}
                </div>}
              </div>
            ))}
          </div>

          {authenticated && !authLoading && <form className="ai-chat-form" onSubmit={(event) => { event.preventDefault(); sendQuestion(input) }}>
            <label htmlFor={`${id}-input`} className="visually-hidden">Nhập câu hỏi cho trợ lý AI</label>
            <div className="d-flex align-items-end gap-2">
              <textarea id={`${id}-input`} ref={inputRef} className="form-control ai-chat-input" rows={2}
                placeholder="Bạn cần tìm sân hay hỏi về ưu đãi?" maxLength={CHAT_MESSAGE_LIMIT} value={input}
                aria-describedby={`${id}-hint${formError ? ` ${id}-error` : ''}`} aria-invalid={!!formError}
                onChange={(event) => { setInput(event.target.value); setFormError('') }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    sendQuestion(input)
                  }
                }} />
              <button className="btn btn-primary ai-chat-send" type="submit" disabled={sending || !input.trim()} aria-label="Gửi câu hỏi">
                {sending ? <LoaderCircle size={19} className="spin-icon" aria-hidden="true" /> : <Send size={19} aria-hidden="true" />}
              </button>
            </div>
            {formError && <p className="small text-danger mb-1 mt-1" id={`${id}-error`} role="alert">{formError}</p>}
            <div className="d-flex justify-content-between gap-2 mt-1 ai-chat-input-hint" id={`${id}-hint`}>
              <span>Enter gửi · Shift + Enter xuống dòng</span><span>{input.length}/2000</span>
            </div>
          </form>}
          <p className="ai-chat-footnote">AI có thể nhầm. Kiểm tra giá và lịch trống khi đặt sân.</p>
        </section>
      )}
      <button type="button" className="btn btn-primary ai-chat-launcher" ref={launcherRef}
        aria-label={open ? 'Thu gọn trợ lý AI' : 'Mở trợ lý AI'} aria-expanded={open} aria-controls={open ? `${id}-panel` : undefined}
        onClick={() => open ? closeChat() : setOpen(true)}>
        {sending ? <LoaderCircle size={21} className="spin-icon" aria-hidden="true" /> : <MessageCircle size={21} aria-hidden="true" />}
        <span>Trợ lý AI</span>
      </button>
    </>
  )
}
