import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DB_PATH = path.join(__dirname, 'db.json')

const DEFAULT_DISTRICTS = [
  'Quận 1',
  'Quận 3',
  'Quận 4',
  'Quận 5',
  'Quận 7',
  'Quận 10',
  'Quận Bình Thạnh',
  'Quận Phú Nhuận',
  'Quận Tân Bình',
  'Thành phố Thủ Đức',
]

const SEED_DEMO_PASSWORDS = new Set(['Password123', 'Secret123'])
const JWT_SECRET = 'pickleball-mock-jwt-secret-2026'
const PAYMENT_SECRET = 'pickleball-mock-payment-hmac-secret-2026'
const TOKEN_TTL_SECONDS = 24 * 60 * 60
const PAYMENT_HOLD_MINUTES = 10
const MAX_PENDING_BOOKINGS = 2
const DEFAULT_FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173'
const ALLOWED_SORTS = new Set(['price', 'name', 'bookingDate'])

function parsePort() {
  const portArgIndex = process.argv.indexOf('--port')
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const parsed = Number(process.argv[portArgIndex + 1])
    if (Number.isInteger(parsed) && parsed > 0) return parsed
  }
  if (process.env.MOCK_PORT) {
    const parsed = Number(process.env.MOCK_PORT)
    if (Number.isInteger(parsed) && parsed > 0) return parsed
  }
  return 8080
}

function readDb() {
  const raw = fs.readFileSync(DB_PATH, 'utf8')
  return JSON.parse(raw)
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, `${JSON.stringify(db, null, 2)}\n`, 'utf8')
}

function nowIso() {
  return new Date().toISOString()
}

function nextId(collection) {
  const maxId = collection.reduce((max, item) => {
    const num = Number(item.id)
    return Number.isFinite(num) && num > max ? num : max
  }, 0)
  return String(maxId + 1)
}

function hashPassword(plainPassword) {
  const digest = crypto.createHash('sha256').update(String(plainPassword)).digest('hex')
  return `$mock$sha256$${digest}`
}

function verifyPassword(plainPassword, storedHash) {
  if (!storedHash || typeof plainPassword !== 'string') return false
  if (storedHash.startsWith('$mock$sha256$')) {
    return hashPassword(plainPassword) === storedHash
  }
  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$')) {
    return SEED_DEMO_PASSWORDS.has(plainPassword)
  }
  return false
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

function base64UrlDecode(input) {
  const normalized = input.replaceAll('-', '+').replaceAll('_', '/')
  const padLen = (4 - (normalized.length % 4)) % 4
  return Buffer.from(normalized + '='.repeat(padLen), 'base64').toString('utf8')
}

function signToken(user) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: String(user.id),
      email: user.email,
      role: user.role,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
    }),
  )
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')
  return `${header}.${payload}.${signature}`
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, payload, signature] = parts
  const expected = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')
  if (signature !== expected) return null

  try {
    const decoded = JSON.parse(base64UrlDecode(payload))
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null
    return decoded
  } catch {
    return null
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  })
  if (status === 204) {
    res.end()
    return
  }
  res.end(JSON.stringify(data))
}

function sendError(res, status, code, message, errors = []) {
  sendJson(res, status, { status, code, message, errors })
}

function sendHtml(res, status, html) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
  })
  res.end(html)
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function signPaymentPayload({ bookingId, paymentRef, amount, resultCode }) {
  return crypto
    .createHmac('sha256', PAYMENT_SECRET)
    .update(`${bookingId}|${paymentRef}|${amount}|${resultCode}`)
    .digest('hex')
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) {
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (!text) return {}
  return JSON.parse(text)
}

function sanitizeUser(user) {
  return {
    id: Number(user.id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? '',
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

function toFacilityDto(facility) {
  return {
    id: Number(facility.id),
    ownerId: Number(facility.ownerId),
    name: facility.name,
    address: facility.address,
    district: facility.district,
    city: facility.city ?? '',
    phone: facility.phone ?? '',
    description: facility.description ?? '',
    imageUrl: facility.imageUrl ?? '',
    status: facility.status,
    mapLayout: facility.mapLayout ?? null,
    createdAt: facility.createdAt,
    updatedAt: facility.updatedAt,
  }
}

function toCourtDto(court, db) {
  const facility = db.facilities.find((f) => String(f.id) === String(court.facilityId))
  const courtType = db['court-types'].find((t) => String(t.id) === String(court.courtTypeId))
  return {
    id: Number(court.id),
    facilityId: Number(court.facilityId),
    courtTypeId: Number(court.courtTypeId),
    name: court.name,
    type: courtType ? courtType.name : '',
    surface: court.surface ?? '',
    description: court.description ?? '',
    pricePerHour: Number(court.pricePerHour),
    imageUrl: court.imageUrl ?? '',
    status: court.status,
    createdAt: court.createdAt,
    updatedAt: court.updatedAt,
    facility: facility
      ? {
          id: Number(facility.id),
          name: facility.name,
          address: facility.address,
          district: facility.district,
          city: facility.city ?? '',
          phone: facility.phone ?? '',
          status: facility.status,
        }
      : null,
  }
}

function parseBookingStartDateTime(bookingDate, startTime) {
  return new Date(`${bookingDate}T${startTime}:00+07:00`)
}

function computeExpiresAt(bookingDate, startTime, nowMs = Date.now()) {
  const holdDeadlineMs = nowMs + PAYMENT_HOLD_MINUTES * 60 * 1000
  const startMs = parseBookingStartDateTime(bookingDate, startTime).getTime()
  return new Date(Math.min(holdDeadlineMs, startMs)).toISOString()
}

function isBookingExpired(booking, nowMs = Date.now()) {
  if (booking.expiresAt) {
    const expiresMs = new Date(booking.expiresAt).getTime()
    if (Number.isFinite(expiresMs)) {
      return expiresMs <= nowMs
    }
  }
  return parseBookingStartDateTime(booking.bookingDate, booking.startTime).getTime() <= nowMs
}

function isPendingActive(booking, nowMs = Date.now()) {
  return booking.status === 'PENDING' && !isBookingExpired(booking, nowMs)
}

function expireOverdueBookings(db, nowMs = Date.now()) {
  let changed = false
  const timestamp = new Date(nowMs).toISOString()
  for (const booking of db.bookings) {
    if (booking.status === 'PENDING' && isBookingExpired(booking, nowMs)) {
      booking.status = 'EXPIRED'
      booking.updatedAt = timestamp
      changed = true
    }
  }
  if (changed) {
    writeDb(db)
  }
}

function isOwnerActive(facility, db) {
  const owner = db.users.find((u) => String(u.id) === String(facility.ownerId))
  return Boolean(owner && owner.status !== 'LOCKED')
}

function isBookingUpcoming(booking) {
  return parseBookingStartDateTime(booking.bookingDate, booking.startTime).getTime() > Date.now()
}

function computeCanPay(booking, nowMs = Date.now()) {
  return isPendingActive(booking, nowMs)
}

function computeCanCancel(booking, nowMs = Date.now()) {
  return isPendingActive(booking, nowMs)
}

function toBookingDto(booking, db, { includeUserContact = false } = {}) {
  const court = db.courts.find((c) => String(c.id) === String(booking.courtId))
  const facility = court
    ? db.facilities.find((f) => String(f.id) === String(court.facilityId))
    : null
  const user = db.users.find((u) => String(u.id) === String(booking.userId))
  const nowMs = Date.now()

  const dto = {
    id: Number(booking.id),
    courtId: Number(booking.courtId),
    courtName: court ? court.name : '',
    facilityId: facility ? Number(facility.id) : null,
    facilityName: facility ? facility.name : '',
    address: facility ? facility.address : '',
    bookingDate: booking.bookingDate,
    startTime: booking.startTime,
    endTime: booking.endTime,
    totalPrice: Number(booking.totalPrice),
    status: booking.status,
    note: booking.note ?? null,
    expiresAt: booking.expiresAt ?? null,
    paidAt: booking.paidAt ?? null,
    paymentRef: booking.paymentRef ?? null,
    canPay: computeCanPay(booking, nowMs),
    canCancel: computeCanCancel(booking, nowMs),
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  }

  if (includeUserContact) {
    dto.userFullName = user ? user.fullName : ''
    dto.userPhone = user ? user.phone ?? '' : ''
  }

  return dto
}

function paginate(items, searchParams, defaultSize = 10) {
  const pageRaw = Number(searchParams.get('page') ?? 0)
  const sizeRaw = Number(searchParams.get('size') ?? defaultSize)
  const page = Number.isInteger(pageRaw) && pageRaw >= 0 ? pageRaw : 0
  const size =
    Number.isInteger(sizeRaw) && sizeRaw >= 1 ? Math.min(sizeRaw, 50) : defaultSize
  const totalElements = items.length
  const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size)
  const start = page * size
  const content = items.slice(start, start + size)
  return { content, page, size, totalElements, totalPages }
}

function parseSort(searchParams, defaultField, defaultDir = 'desc') {
  const raw = searchParams.get('sort')
  if (!raw) return { field: defaultField, dir: defaultDir, valid: true }
  const [field, dirRaw = 'asc'] = raw.split(',')
  const dir = dirRaw.toLowerCase()
  if (!ALLOWED_SORTS.has(field) || (dir !== 'asc' && dir !== 'desc')) {
    return { valid: false }
  }
  return { field, dir, valid: true }
}

function validateDateRange(fromDate, toDate) {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/
  if (fromDate && !dateRegex.test(fromDate)) {
    return { field: 'fromDate', message: 'Ngày bắt đầu phải có định dạng yyyy-MM-dd' }
  }
  if (toDate && !dateRegex.test(toDate)) {
    return { field: 'toDate', message: 'Ngày kết thúc phải có định dạng yyyy-MM-dd' }
  }
  if (fromDate && toDate) {
    const start = new Date(`${fromDate}T00:00:00Z`)
    const end = new Date(`${toDate}T00:00:00Z`)
    if (start > end) {
      return { field: 'fromDate', message: 'Ngày bắt đầu không được sau ngày kết thúc' }
    }
    const diffDays = (end - start) / (1000 * 60 * 60 * 24)
    if (diffDays > 366) {
      return { field: 'toDate', message: 'Khoảng ngày lọc tối đa là 366 ngày' }
    }
  }
  return null
}

function parseHour(timeStr) {
  if (typeof timeStr !== 'string' || !/^\d{2}:00$/.test(timeStr)) return null
  const hour = Number(timeStr.slice(0, 2))
  return Number.isInteger(hour) ? hour : null
}

function authenticate(req, res, db, allowedRoles = null) {
  const authHeader = req.headers.authorization || ''
  if (!authHeader.startsWith('Bearer ')) {
    sendError(res, 401, 'TOKEN_INVALID', 'Thiếu hoặc sai token xác thực')
    return null
  }

  const decoded = verifyToken(authHeader.slice(7).trim())
  if (!decoded) {
    sendError(res, 401, 'TOKEN_INVALID', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn')
    return null
  }

  const user = db.users.find((u) => String(u.id) === String(decoded.sub))
  if (!user) {
    sendError(res, 401, 'TOKEN_INVALID', 'Tài khoản không tồn tại')
    return null
  }

  if (user.status === 'LOCKED') {
    sendError(res, 403, 'ACCOUNT_LOCKED', 'Tài khoản của bạn đã bị khóa')
    return null
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    sendError(res, 403, 'ROLE_FORBIDDEN', 'Bạn không có quyền truy cập chức năng này')
    return null
  }

  return user
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function matchRoute(pathname, pattern) {
  const pathParts = pathname.split('/').filter(Boolean)
  const patternParts = pattern.split('/').filter(Boolean)
  if (pathParts.length !== patternParts.length) return null
  const params = {}
  for (let i = 0; i < patternParts.length; i += 1) {
    if (patternParts[i].startsWith(':')) {
      params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i])
    } else if (patternParts[i] !== pathParts[i]) {
      return null
    }
  }
  return params
}

async function handleRequest(req, res) {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, null)
    return
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/'
  const searchParams = parsedUrl.searchParams
  const method = req.method.toUpperCase()
  const db = readDb()
  expireOverdueBookings(db)

  try {
    // 0. GET /mock-payment (Giả lập trang cổng thanh toán sandbox)
    if (method === 'GET' && pathname === '/mock-payment') {
      const bookingId = String(searchParams.get('bookingId') || '').trim()
      const returnUrlRaw = String(searchParams.get('returnUrl') || `${DEFAULT_FRONTEND_URL}/payment/result`).trim()
      const booking = db.bookings.find((b) => String(b.id) === bookingId)

      if (!booking) {
        sendHtml(
          res,
          404,
          `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Không tìm thấy đơn thanh toán</title></head><body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center"><h2>Không tìm thấy đơn đặt sân #${escapeHtml(bookingId)}</h2><p><a href="${escapeHtml(returnUrlRaw)}">Quay lại ứng dụng</a></p></body></html>`,
        )
        return
      }

      const dto = toBookingDto(booking, db)
      const paymentRef = `MOCK${Date.now()}`
      const successSignature = signPaymentPayload({
        bookingId: dto.id,
        paymentRef,
        amount: dto.totalPrice,
        resultCode: '00',
      })
      const canPayNow = computeCanPay(booking)
      const formattedPrice = `${dto.totalPrice.toLocaleString('vi-VN')} ₫`

      const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cổng thanh toán Sandbox — Đơn #${dto.id}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f3f6fb; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 520px; margin: 24px auto; background: #fff; border-radius: 14px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08); overflow: hidden; }
    .header { background: linear-gradient(135deg, #0d6efd, #0a58ca); color: #fff; padding: 20px 24px; }
    .header h1 { margin: 0; font-size: 1.25rem; }
    .header p { margin: 6px 0 0; opacity: 0.9; font-size: 0.9rem; }
    .body { padding: 24px; }
    .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eef2f7; gap: 12px; }
    .row:last-of-type { border-bottom: none; }
    .label { color: #64748b; font-size: 0.9rem; }
    .value { font-weight: 600; text-align: right; }
    .amount { color: #0d6efd; font-size: 1.15rem; }
    .timer { margin: 16px 0; padding: 12px 14px; border-radius: 8px; background: #fff8e1; border: 1px solid #ffe082; color: #7c4d00; font-size: 0.92rem; text-align: center; }
    .alert { margin: 16px 0; padding: 12px 14px; border-radius: 8px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; font-size: 0.92rem; }
    .actions { display: flex; gap: 12px; margin-top: 20px; flex-wrap: wrap; }
    button { flex: 1; min-width: 180px; border: none; border-radius: 8px; padding: 12px 16px; font-size: 0.95rem; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-success { background: #198754; color: #fff; }
    .btn-success:hover:not(:disabled) { background: #157347; }
    .btn-cancel { background: #e2e8f0; color: #334155; }
    .btn-cancel:hover:not(:disabled) { background: #cbd5e1; }
    .note { margin-top: 16px; font-size: 0.82rem; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1>Cổng thanh toán Sandbox (Mock)</h1>
      <p>Hệ thống Đặt sân Pickleball — Xác nhận tự động qua Webhook</p>
    </div>
    <div class="body">
      <div class="row"><span class="label">Mã đơn đặt sân</span><span class="value">#${dto.id}</span></div>
      <div class="row"><span class="label">Sân</span><span class="value">${escapeHtml(dto.courtName)}</span></div>
      <div class="row"><span class="label">Cơ sở</span><span class="value">${escapeHtml(dto.facilityName)}</span></div>
      <div class="row"><span class="label">Ngày chơi</span><span class="value">${escapeHtml(dto.bookingDate)}</span></div>
      <div class="row"><span class="label">Khung giờ</span><span class="value">${escapeHtml(dto.startTime)} - ${escapeHtml(dto.endTime)}</span></div>
      <div class="row"><span class="label">Trạng thái hiện tại</span><span class="value">${escapeHtml(dto.status)}</span></div>
      <div class="row"><span class="label">Số tiền thanh toán</span><span class="value amount">${escapeHtml(formattedPrice)}</span></div>

      ${
        canPayNow
          ? '<div class="timer" id="timer">Thời gian thanh toán còn lại: <strong id="countdown">--:--</strong></div>'
          : '<div class="alert">Đơn đặt sân này không còn ở trạng thái chờ thanh toán hoặc đã quá hạn.</div>'
      }
      <div class="alert" id="errorBox" style="display:none"></div>

      <div class="actions">
        <button id="paySuccessBtn" class="btn-success" ${canPayNow ? '' : 'disabled'}>Thanh toán thành công</button>
        <button id="payFailBtn" class="btn-cancel">Hủy / Thanh toán thất bại</button>
      </div>
      <p class="note">Trang mô phỏng cổng thanh toán dùng cho môi trường phát triển nội bộ.</p>
    </div>
  </div>
  <script>
    const bookingId = ${JSON.stringify(dto.id)};
    const paymentRef = ${JSON.stringify(paymentRef)};
    const amount = ${JSON.stringify(dto.totalPrice)};
    const signature = ${JSON.stringify(successSignature)};
    const returnUrl = ${JSON.stringify(returnUrlRaw)};
    const expiresAt = ${JSON.stringify(dto.expiresAt)};
    const paySuccessBtn = document.getElementById('paySuccessBtn');
    const payFailBtn = document.getElementById('payFailBtn');
    const errorBox = document.getElementById('errorBox');
    const countdownEl = document.getElementById('countdown');

    function buildRedirect(params) {
      const url = new URL(returnUrl);
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
      return url.toString();
    }

    if (countdownEl && expiresAt) {
      const tick = () => {
        const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
        const mm = String(Math.floor(diffSec / 60)).padStart(2, '0');
        const ss = String(diffSec % 60).padStart(2, '0');
        countdownEl.textContent = mm + ':' + ss;
        if (diffSec <= 0) {
          paySuccessBtn.disabled = true;
          document.getElementById('timer').textContent = 'Đơn đặt sân đã quá hạn thanh toán.';
        }
      };
      tick();
      setInterval(tick, 1000);
    }

    paySuccessBtn.addEventListener('click', async () => {
      paySuccessBtn.disabled = true;
      payFailBtn.disabled = true;
      errorBox.style.display = 'none';
      try {
        const resp = await fetch('/api/payments/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bookingId, paymentRef, amount, resultCode: '00', signature }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          errorBox.textContent = data.message || 'Thanh toán thất bại.';
          errorBox.style.display = 'block';
          payFailBtn.disabled = false;
          return;
        }
        window.location.href = buildRedirect({ bookingId, resultCode: '00', paymentRef });
      } catch {
        errorBox.textContent = 'Không thể kết nối máy chủ xác nhận thanh toán.';
        errorBox.style.display = 'block';
        paySuccessBtn.disabled = false;
        payFailBtn.disabled = false;
      }
    });

    payFailBtn.addEventListener('click', () => {
      window.location.href = buildRedirect({ bookingId, resultCode: '24' });
    });
  </script>
</body>
</html>`
      sendHtml(res, 200, html)
      return
    }
    // 1. POST /api/auth/register
    if (method === 'POST' && pathname === '/api/auth/register') {
      const body = await readBody(req)
      const fullName = String(body.fullName || '').trim()
      const email = normalizeEmail(body.email)
      const phone = String(body.phone || '').trim()
      const password = String(body.password || '')

      const errors = []
      if (!fullName) errors.push({ field: 'fullName', message: 'Họ tên không được để trống' })
      if (!email || !isValidEmail(email)) {
        errors.push({ field: 'email', message: 'Email không hợp lệ' })
      }
      if (password.length < 8) {
        errors.push({ field: 'password', message: 'Mật khẩu phải có ít nhất 8 ký tự' })
      }
      if (errors.length > 0) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Dữ liệu đăng ký không hợp lệ', errors)
        return
      }

      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        sendError(res, 409, 'EMAIL_EXISTS', 'Email đã được sử dụng', [
          { field: 'email', message: 'Email đã tồn tại trong hệ thống' },
        ])
        return
      }

      const timestamp = nowIso()
      const newUser = {
        id: nextId(db.users),
        fullName,
        email,
        passwordHash: hashPassword(password),
        phone,
        role: 'USER',
        status: 'ACTIVE',
        createdAt: timestamp,
        updatedAt: timestamp,
      }
      db.users.push(newUser)
      writeDb(db)
      sendJson(res, 201, sanitizeUser(newUser))
      return
    }

    // 2. POST /api/auth/login
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req)
      const email = normalizeEmail(body.email)
      const password = String(body.password || '')

      const user = db.users.find((u) => u.email.toLowerCase() === email)
      if (!user || !verifyPassword(password, user.passwordHash)) {
        sendError(res, 401, 'BAD_CREDENTIALS', 'Email hoặc mật khẩu không chính xác')
        return
      }

      if (user.status === 'LOCKED') {
        sendError(res, 403, 'ACCOUNT_LOCKED', 'Tài khoản của bạn đã bị khóa')
        return
      }

      const accessToken = signToken(user)
      sendJson(res, 200, {
        accessToken,
        tokenType: 'Bearer',
        user: sanitizeUser(user),
      })
      return
    }

    // 3. GET /api/users/me
    if (method === 'GET' && pathname === '/api/users/me') {
      const user = authenticate(req, res, db)
      if (!user) return
      sendJson(res, 200, sanitizeUser(user))
      return
    }

    // 4. PUT /api/users/me
    if (method === 'PUT' && pathname === '/api/users/me') {
      const user = authenticate(req, res, db)
      if (!user) return
      const body = await readBody(req)
      const fullName = String(body.fullName || '').trim()
      const phone = String(body.phone || '').trim()

      if (!fullName) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Họ tên không được để trống', [
          { field: 'fullName', message: 'Họ tên không được để trống' },
        ])
        return
      }

      user.fullName = fullName
      user.phone = phone
      user.updatedAt = nowIso()
      writeDb(db)
      sendJson(res, 200, sanitizeUser(user))
      return
    }

    // 5. PATCH /api/users/me/password
    if (method === 'PATCH' && pathname === '/api/users/me/password') {
      const user = authenticate(req, res, db)
      if (!user) return
      const body = await readBody(req)
      const oldPassword = String(body.oldPassword || '')
      const newPassword = String(body.newPassword || '')

      const errors = []
      if (!oldPassword) {
        errors.push({ field: 'oldPassword', message: 'Vui lòng nhập mật khẩu hiện tại' })
      } else if (!verifyPassword(oldPassword, user.passwordHash)) {
        errors.push({ field: 'oldPassword', message: 'Mật khẩu hiện tại không chính xác' })
      }
      if (newPassword.length < 8) {
        errors.push({ field: 'newPassword', message: 'Mật khẩu mới phải có ít nhất 8 ký tự' })
      }

      if (errors.length > 0) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Đổi mật khẩu thất bại', errors)
        return
      }

      user.passwordHash = hashPassword(newPassword)
      user.updatedAt = nowIso()
      writeDb(db)
      sendJson(res, 204, null)
      return
    }

    // 6. GET /api/court-types
    if (method === 'GET' && pathname === '/api/court-types') {
      const types = db['court-types'].map((t) => ({
        id: Number(t.id),
        name: t.name,
        description: t.description ?? '',
      }))
      sendJson(res, 200, types)
      return
    }

    // 7. GET /api/facilities/districts
    if (method === 'GET' && pathname === '/api/facilities/districts') {
      const districtSet = new Set(DEFAULT_DISTRICTS)
      for (const facility of db.facilities) {
        if (facility.district) districtSet.add(facility.district)
      }
      sendJson(res, 200, Array.from(districtSet))
      return
    }

    // 8. GET /api/facilities
    if (method === 'GET' && pathname === '/api/facilities') {
      const keyword = (searchParams.get('keyword') || '').trim().toLowerCase()
      const district = (searchParams.get('district') || '').trim()

      const filtered = db.facilities
        .filter((f) => f.status === 'ACTIVE' && isOwnerActive(f, db))
        .filter((f) => !district || f.district === district)
        .filter(
          (f) =>
            !keyword ||
            f.name.toLowerCase().includes(keyword) ||
            f.address.toLowerCase().includes(keyword),
        )
        .map(toFacilityDto)

      sendJson(res, 200, paginate(filtered, searchParams, 10))
      return
    }

    // 9. GET /api/facilities/:id
    let params = matchRoute(pathname, '/api/facilities/:id')
    if (method === 'GET' && params) {
      const facility = db.facilities.find(
        (f) => String(f.id) === String(params.id) && f.status === 'ACTIVE' && isOwnerActive(f, db),
      )
      if (!facility) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cơ sở')
        return
      }
      const courts = db.courts
        .filter((c) => String(c.facilityId) === String(facility.id))
        .map((c) => toCourtDto(c, db))
      sendJson(res, 200, { ...toFacilityDto(facility), courts })
      return
    }

    // 10. GET /api/courts
    if (method === 'GET' && pathname === '/api/courts') {
      const sort = parseSort(searchParams, 'name', 'asc')
      if (!sort.valid) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Tham số sort không hợp lệ')
        return
      }

      const keyword = (searchParams.get('keyword') || '').trim().toLowerCase()
      const typeId = searchParams.get('typeId')
      const facilityId = searchParams.get('facilityId')
      const district = (searchParams.get('district') || '').trim()
      const minPrice = searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : null
      const maxPrice = searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : null

      const activeFacilityIds = new Set(
        db.facilities
          .filter((f) => f.status === 'ACTIVE' && isOwnerActive(f, db))
          .map((f) => String(f.id)),
      )

      let list = db.courts
        .filter((c) => activeFacilityIds.has(String(c.facilityId)))
        .map((c) => toCourtDto(c, db))

      if (keyword) {
        list = list.filter(
          (c) =>
            c.name.toLowerCase().includes(keyword) ||
            (c.facility?.name || '').toLowerCase().includes(keyword) ||
            (c.facility?.address || '').toLowerCase().includes(keyword),
        )
      }
      if (typeId) list = list.filter((c) => String(c.courtTypeId) === String(typeId))
      if (facilityId) list = list.filter((c) => String(c.facilityId) === String(facilityId))
      if (district) list = list.filter((c) => c.facility?.district === district)
      if (Number.isFinite(minPrice)) list = list.filter((c) => c.pricePerHour >= minPrice)
      if (Number.isFinite(maxPrice)) list = list.filter((c) => c.pricePerHour <= maxPrice)

      list.sort((a, b) => {
        const factor = sort.dir === 'asc' ? 1 : -1
        if (sort.field === 'price') return (a.pricePerHour - b.pricePerHour) * factor
        return a.name.localeCompare(b.name, 'vi') * factor
      })

      sendJson(res, 200, paginate(list, searchParams, 9))
      return
    }

    // 11. GET /api/courts/:id/availability
    params = matchRoute(pathname, '/api/courts/:id/availability')
    if (method === 'GET' && params) {
      const date = (searchParams.get('date') || '').trim()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Ngày kiểm tra lịch trống không hợp lệ', [
          { field: 'date', message: 'Định dạng ngày phải là yyyy-MM-dd' },
        ])
        return
      }
      const court = db.courts.find((c) => String(c.id) === String(params.id))
      if (!court) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy sân')
        return
      }
      const slots = db.bookings
        .filter(
          (b) =>
            String(b.courtId) === String(court.id) &&
            b.bookingDate === date &&
            (b.status === 'APPROVED' || isPendingActive(b)),
        )
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
        .map((b) => ({
          startTime: b.startTime,
          endTime: b.endTime,
          status: b.status,
        }))

      sendJson(res, 200, { courtId: Number(court.id), date, slots })
      return
    }

    // 12. GET /api/courts/:id
    params = matchRoute(pathname, '/api/courts/:id')
    if (method === 'GET' && params) {
      const court = db.courts.find((c) => String(c.id) === String(params.id))
      if (!court) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy sân')
        return
      }
      const facility = db.facilities.find((f) => String(f.id) === String(court.facilityId))
      if (!facility || facility.status !== 'ACTIVE' || !isOwnerActive(facility, db)) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy sân')
        return
      }
      sendJson(res, 200, toCourtDto(court, db))
      return
    }

    // 13. POST /api/bookings
    if (method === 'POST' && pathname === '/api/bookings') {
      const user = authenticate(req, res, db, ['USER', 'OWNER', 'ADMIN'])
      if (!user) return
      const body = await readBody(req)

      const courtId = String(body.courtId || '')
      const bookingDate = String(body.bookingDate || '').trim()
      const startTime = String(body.startTime || '').trim()
      const endTime = String(body.endTime || '').trim()
      const note = body.note ? String(body.note).trim() : null

      const errors = []
      const startHour = parseHour(startTime)
      const endHour = parseHour(endTime)

      if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
        errors.push({ field: 'bookingDate', message: 'Ngày đặt sân không hợp lệ' })
      }
      if (startHour === null || startHour < 6 || startHour > 21) {
        errors.push({ field: 'startTime', message: 'Giờ bắt đầu phải từ 06:00 đến 21:00 (bước 1 giờ)' })
      }
      if (endHour === null || endHour < 7 || endHour > 22) {
        errors.push({ field: 'endTime', message: 'Giờ kết thúc phải từ 07:00 đến 22:00 (bước 1 giờ)' })
      }
      if (startHour !== null && endHour !== null) {
        const duration = endHour - startHour
        if (duration <= 0) {
          errors.push({ field: 'endTime', message: 'Giờ kết thúc phải sau giờ bắt đầu' })
        } else if (duration < 1 || duration > 3) {
          errors.push({ field: 'endTime', message: 'Thời lượng đặt sân phải từ 1 đến 3 giờ' })
        }
      }
      if (note && note.length > 255) {
        errors.push({ field: 'note', message: 'Ghi chú tối đa 255 ký tự' })
      }
      if (
        errors.length === 0 &&
        parseBookingStartDateTime(bookingDate, startTime).getTime() <= Date.now()
      ) {
        errors.push({ field: 'startTime', message: 'Không thể đặt khung giờ trong quá khứ' })
      }

      if (errors.length > 0) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Thông tin đặt sân không hợp lệ', errors)
        return
      }

      const court = db.courts.find((c) => String(c.id) === courtId)
      if (!court) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy sân')
        return
      }
      const facility = db.facilities.find((f) => String(f.id) === String(court.facilityId))
      if (!facility || facility.status !== 'ACTIVE' || court.status !== 'ACTIVE') {
        sendError(res, 409, 'COURT_NOT_BOOKABLE', 'Sân đang bảo trì hoặc cơ sở đã ngừng hoạt động')
        return
      }

      if (String(facility.ownerId) === String(user.id)) {
        sendError(res, 403, 'ROLE_FORBIDDEN', 'Chủ sân không thể tự đặt sân thuộc cơ sở của mình')
        return
      }

      const pendingCount = db.bookings.filter(
        (b) => String(b.userId) === String(user.id) && isPendingActive(b),
      ).length
      if (pendingCount >= MAX_PENDING_BOOKINGS) {
        sendError(
          res,
          409,
          'TOO_MANY_PENDING',
          `Bạn đã đạt giới hạn tối đa ${MAX_PENDING_BOOKINGS} đơn đặt sân đang chờ thanh toán`,
        )
        return
      }

      const hasOverlap = db.bookings.some(
        (b) =>
          String(b.courtId) === String(court.id) &&
          b.bookingDate === bookingDate &&
          (b.status === 'APPROVED' || isPendingActive(b)) &&
          startTime < b.endTime &&
          endTime > b.startTime,
      )
      if (hasOverlap) {
        sendError(res, 409, 'BOOKING_OVERLAP', 'Khung giờ bạn chọn đã có người đặt')
        return
      }

      const duration = endHour - startHour
      const nowMs = Date.now()
      const timestamp = new Date(nowMs).toISOString()
      const newBooking = {
        id: nextId(db.bookings),
        userId: String(user.id),
        courtId: String(court.id),
        bookingDate,
        startTime,
        endTime,
        totalPrice: duration * Number(court.pricePerHour),
        status: 'PENDING',
        note,
        expiresAt: computeExpiresAt(bookingDate, startTime, nowMs),
        paidAt: null,
        paymentRef: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      }

      db.bookings.push(newBooking)
      writeDb(db)
      sendJson(res, 201, toBookingDto(newBooking, db))
      return
    }

    // 14. GET /api/bookings/me
    if (method === 'GET' && pathname === '/api/bookings/me') {
      const user = authenticate(req, res, db, ['USER', 'OWNER', 'ADMIN'])
      if (!user) return

      const fromDate = searchParams.get('fromDate') || ''
      const toDate = searchParams.get('toDate') || ''
      const dateErr = validateDateRange(fromDate, toDate)
      if (dateErr) {
        sendError(res, 400, 'VALIDATION_FAILED', dateErr.message, [dateErr])
        return
      }

      const sort = parseSort(searchParams, 'bookingDate', 'desc')
      if (!sort.valid) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Tham số sort không hợp lệ')
        return
      }

      const status = (searchParams.get('status') || '').trim()
      let list = db.bookings.filter((b) => String(b.userId) === String(user.id))
      if (status) list = list.filter((b) => b.status === status)
      if (fromDate) list = list.filter((b) => b.bookingDate >= fromDate)
      if (toDate) list = list.filter((b) => b.bookingDate <= toDate)

      list.sort((a, b) => {
        const cmp = `${a.bookingDate}T${a.startTime}`.localeCompare(`${b.bookingDate}T${b.startTime}`)
        return sort.dir === 'asc' ? cmp : -cmp
      })

      sendJson(
        res,
        200,
        paginate(
          list.map((b) => toBookingDto(b, db)),
          searchParams,
          10,
        ),
      )
      return
    }

    // 15. POST /api/bookings/:id/pay
    params = matchRoute(pathname, '/api/bookings/:id/pay')
    if (method === 'POST' && params) {
      const user = authenticate(req, res, db, ['USER', 'OWNER', 'ADMIN'])
      if (!user) return
      const booking = db.bookings.find((b) => String(b.id) === String(params.id))
      if (!booking) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy booking')
        return
      }
      if (String(booking.userId) !== String(user.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Bạn không có quyền thanh toán booking này')
        return
      }
      if (booking.status === 'EXPIRED' || (booking.status === 'PENDING' && isBookingExpired(booking))) {
        sendError(res, 409, 'BOOKING_EXPIRED', 'Đơn đặt sân đã quá hạn thanh toán 10 phút')
        return
      }
      if (booking.status !== 'PENDING') {
        sendError(
          res,
          409,
          'INVALID_BOOKING_STATE',
          'Đơn đặt sân không còn ở trạng thái chờ thanh toán',
        )
        return
      }

      const frontendOrigin = req.headers.origin || DEFAULT_FRONTEND_URL
      const returnUrl = `${frontendOrigin.replace(/\/+$/, '')}/payment/result`
      const host = req.headers.host || `localhost:${port}`
      const paymentUrl = `http://${host}/mock-payment?bookingId=${encodeURIComponent(booking.id)}&returnUrl=${encodeURIComponent(returnUrl)}`

      sendJson(res, 200, {
        bookingId: Number(booking.id),
        paymentUrl,
        expiresAt: booking.expiresAt,
      })
      return
    }

    // 16. PATCH /api/bookings/:id/cancel
    params = matchRoute(pathname, '/api/bookings/:id/cancel')
    if (method === 'PATCH' && params) {
      const user = authenticate(req, res, db, ['USER', 'OWNER', 'ADMIN'])
      if (!user) return
      const booking = db.bookings.find((b) => String(b.id) === String(params.id))
      if (!booking) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy booking')
        return
      }
      if (String(booking.userId) !== String(user.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Bạn không có quyền hủy booking này')
        return
      }
      if (booking.status === 'EXPIRED' || (booking.status === 'PENDING' && isBookingExpired(booking))) {
        sendError(res, 409, 'BOOKING_EXPIRED', 'Đơn đặt sân đã quá hạn thanh toán 10 phút')
        return
      }
      if (booking.status !== 'PENDING') {
        sendError(
          res,
          409,
          'INVALID_BOOKING_STATE',
          'Chỉ có thể hủy đơn đặt sân khi còn ở trạng thái chờ thanh toán',
        )
        return
      }

      booking.status = 'CANCELLED'
      booking.updatedAt = nowIso()
      writeDb(db)
      sendJson(res, 200, toBookingDto(booking, db))
      return
    }

    // 17. GET /api/bookings/:id
    params = matchRoute(pathname, '/api/bookings/:id')
    if (method === 'GET' && params) {
      const user = authenticate(req, res, db, ['USER', 'OWNER', 'ADMIN'])
      if (!user) return
      const booking = db.bookings.find((b) => String(b.id) === String(params.id))
      if (!booking) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy booking')
        return
      }
      if (String(booking.userId) !== String(user.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Bạn không có quyền xem booking này')
        return
      }
      sendJson(res, 200, toBookingDto(booking, db))
      return
    }

    // 18. POST /api/payments/webhook (IPN từ cổng thanh toán sandbox)
    if (method === 'POST' && pathname === '/api/payments/webhook') {
      const body = await readBody(req)
      const bookingId = Number(body.bookingId)
      const paymentRef = String(body.paymentRef || '').trim()
      const amount = Number(body.amount)
      const resultCode = String(body.resultCode || '').trim()
      const signature = String(body.signature || '').trim()

      const expectedSignature = signPaymentPayload({
        bookingId,
        paymentRef,
        amount,
        resultCode,
      })

      if (!signature || signature !== expectedSignature) {
        sendError(
          res,
          400,
          'INVALID_PAYMENT_SIGNATURE',
          'Chữ ký xác thực từ cổng thanh toán không hợp lệ',
        )
        return
      }

      const booking = db.bookings.find((b) => String(b.id) === String(bookingId))
      if (!booking) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy booking')
        return
      }

      if (amount !== Number(booking.totalPrice)) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Số tiền thanh toán không khớp với tổng tiền đơn đặt sân')
        return
      }

      // Idempotent theo BR26
      if (booking.status === 'APPROVED' && paymentRef && booking.paymentRef === paymentRef) {
        sendJson(res, 200, { received: true, idempotent: true, booking: toBookingDto(booking, db) })
        return
      }

      if (resultCode !== '00') {
        sendJson(res, 200, { received: true, booking: toBookingDto(booking, db) })
        return
      }

      if (booking.status === 'EXPIRED' || (booking.status === 'PENDING' && isBookingExpired(booking))) {
        sendError(res, 409, 'BOOKING_EXPIRED', 'Đơn đặt sân đã quá hạn thanh toán 10 phút')
        return
      }

      if (booking.status !== 'PENDING') {
        sendError(res, 409, 'INVALID_BOOKING_STATE', 'Đơn đặt sân không ở trạng thái chờ thanh toán')
        return
      }

      const timestamp = nowIso()
      booking.status = 'APPROVED'
      booking.paidAt = timestamp
      booking.paymentRef = paymentRef || `MOCK${Date.now()}`
      booking.updatedAt = timestamp
      writeDb(db)
      sendJson(res, 200, { received: true, booking: toBookingDto(booking, db) })
      return
    }

    // 17-21. OWNER FACILITIES
    if (method === 'GET' && pathname === '/api/owner/facilities') {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const list = db.facilities
        .filter((f) => String(f.ownerId) === String(owner.id))
        .map(toFacilityDto)
      sendJson(res, 200, paginate(list, searchParams, 10))
      return
    }

    if (method === 'POST' && pathname === '/api/owner/facilities') {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const body = await readBody(req)
      const name = String(body.name || '').trim()
      const address = String(body.address || '').trim()
      const district = String(body.district || '').trim()

      const errors = []
      if (!name) errors.push({ field: 'name', message: 'Tên cơ sở không được để trống' })
      if (!address) errors.push({ field: 'address', message: 'Địa chỉ không được để trống' })
      if (!district) errors.push({ field: 'district', message: 'Quận/huyện không được để trống' })
      if (errors.length > 0) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Thông tin cơ sở không hợp lệ', errors)
        return
      }

      const timestamp = nowIso()
      const facility = {
        id: nextId(db.facilities),
        ownerId: String(owner.id),
        name,
        address,
        district,
        city: String(body.city || 'TP. Hồ Chí Minh').trim(),
        phone: String(body.phone || '').trim(),
        description: String(body.description || '').trim(),
        imageUrl: String(body.imageUrl || '').trim(),
        status: body.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
        mapLayout: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      }
      db.facilities.push(facility)
      writeDb(db)
      sendJson(res, 201, toFacilityDto(facility))
      return
    }

    params = matchRoute(pathname, '/api/owner/facilities/:id/map')
    if (method === 'PUT' && params) {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const facility = db.facilities.find((f) => String(f.id) === String(params.id))
      if (!facility) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cơ sở')
        return
      }
      if (String(facility.ownerId) !== String(owner.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Cơ sở không thuộc quyền quản lý của bạn')
        return
      }

      const body = await readBody(req)
      const hasMapLayoutKey = Object.prototype.hasOwnProperty.call(body, 'mapLayout')
      const rawMapLayout = hasMapLayoutKey ? body.mapLayout : body

      if (rawMapLayout !== null) {
        if (!rawMapLayout || typeof rawMapLayout !== 'object' || Array.isArray(rawMapLayout)) {
          sendError(res, 400, 'VALIDATION_FAILED', 'Dữ liệu mapLayout không hợp lệ', [
            { field: 'mapLayout', message: 'mapLayout phải là object JSON hoặc null' },
          ])
          return
        }

        const errors = []
        const canvas = rawMapLayout.canvas
        if (!canvas || typeof canvas !== 'object') {
          errors.push({ field: 'mapLayout.canvas', message: 'Thiếu cấu hình canvas' })
        } else {
          const w = Number(canvas.width)
          const h = Number(canvas.height)
          if (!Number.isFinite(w) || w < 400 || w > 3000) {
            errors.push({
              field: 'mapLayout.canvas.width',
              message: 'Chiều rộng canvas phải từ 400 đến 3000',
            })
          }
          if (!Number.isFinite(h) || h < 300 || h > 2000) {
            errors.push({
              field: 'mapLayout.canvas.height',
              message: 'Chiều cao canvas phải từ 300 đến 2000',
            })
          }
        }

        if (!Array.isArray(rawMapLayout.courts)) {
          errors.push({ field: 'mapLayout.courts', message: 'Danh sách sân trên sơ đồ phải là mảng' })
        } else {
          const facilityCourtIds = new Set(
            db.courts
              .filter((c) => String(c.facilityId) === String(facility.id))
              .map((c) => String(c.id)),
          )
          const seenCourtIds = new Set()
          for (const item of rawMapLayout.courts) {
            const cId = item && item.courtId !== undefined && item.courtId !== null ? String(item.courtId) : ''
            if (!cId) {
              errors.push({ field: 'mapLayout.courts', message: 'Mỗi sân trên sơ đồ phải có courtId' })
              break
            }
            if (seenCourtIds.has(cId)) {
              errors.push({
                field: 'mapLayout.courts',
                message: `Sân courtId=${cId} bị gắn trùng trên sơ đồ`,
              })
              break
            }
            seenCourtIds.add(cId)
            if (!facilityCourtIds.has(cId)) {
              errors.push({
                field: 'mapLayout.courts',
                message: `Sân courtId=${cId} không thuộc cơ sở này`,
              })
              break
            }
          }
        }

        if (rawMapLayout.decorations !== undefined && !Array.isArray(rawMapLayout.decorations)) {
          errors.push({
            field: 'mapLayout.decorations',
            message: 'Danh sách khối tiện ích phải là mảng',
          })
        }

        const payloadBytes = Buffer.byteLength(JSON.stringify(rawMapLayout), 'utf8')
        if (payloadBytes > 100 * 1024) {
          errors.push({
            field: 'mapLayout',
            message: 'Kích thước sơ đồ vượt quá giới hạn 100 KB',
          })
        }

        if (errors.length > 0) {
          sendError(res, 400, 'VALIDATION_FAILED', 'Dữ liệu sơ đồ cụm sân không hợp lệ', errors)
          return
        }
      }

      facility.mapLayout = rawMapLayout
      facility.updatedAt = nowIso()
      writeDb(db)
      sendJson(res, 200, toFacilityDto(facility))
      return
    }

    params = matchRoute(pathname, '/api/owner/facilities/:id')
    if (params && (method === 'GET' || method === 'PUT' || method === 'DELETE')) {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const facility = db.facilities.find((f) => String(f.id) === String(params.id))
      if (!facility) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cơ sở')
        return
      }
      if (String(facility.ownerId) !== String(owner.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Cơ sở không thuộc quyền quản lý của bạn')
        return
      }

      if (method === 'GET') {
        sendJson(res, 200, toFacilityDto(facility))
        return
      }

      if (method === 'PUT') {
        const body = await readBody(req)
        const name = String(body.name || '').trim()
        const address = String(body.address || '').trim()
        const district = String(body.district || '').trim()
        const errors = []
        if (!name) errors.push({ field: 'name', message: 'Tên cơ sở không được để trống' })
        if (!address) errors.push({ field: 'address', message: 'Địa chỉ không được để trống' })
        if (!district) errors.push({ field: 'district', message: 'Quận/huyện không được để trống' })
        if (errors.length > 0) {
          sendError(res, 400, 'VALIDATION_FAILED', 'Thông tin cơ sở không hợp lệ', errors)
          return
        }

        facility.name = name
        facility.address = address
        facility.district = district
        facility.city = String(body.city ?? facility.city ?? 'TP. Hồ Chí Minh').trim()
        facility.phone = String(body.phone ?? '').trim()
        facility.description = String(body.description ?? '').trim()
        facility.imageUrl = String(body.imageUrl ?? '').trim()
        if (body.status === 'ACTIVE' || body.status === 'INACTIVE') {
          facility.status = body.status
        }
        facility.updatedAt = nowIso()
        writeDb(db)
        sendJson(res, 200, toFacilityDto(facility))
        return
      }

      // DELETE /api/owner/facilities/:id
      const hasCourts = db.courts.some((c) => String(c.facilityId) === String(facility.id))
      if (hasCourts) {
        sendError(
          res,
          409,
          'HAS_BOOKINGS',
          'Không thể xóa cơ sở vẫn còn sân trực thuộc. Hãy chuyển cơ sở sang INACTIVE.',
        )
        return
      }
      db.facilities = db.facilities.filter((f) => String(f.id) !== String(facility.id))
      writeDb(db)
      sendJson(res, 204, null)
      return
    }

    // 22-27. OWNER COURTS & COURT BOOKINGS
    if (method === 'GET' && pathname === '/api/owner/courts') {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const ownerFacilityIds = new Set(
        db.facilities
          .filter((f) => String(f.ownerId) === String(owner.id))
          .map((f) => String(f.id)),
      )
      const facilityId = searchParams.get('facilityId')
      const keyword = (searchParams.get('keyword') || '').trim().toLowerCase()

      let list = db.courts
        .filter((c) => ownerFacilityIds.has(String(c.facilityId)))
        .map((c) => toCourtDto(c, db))

      if (facilityId) list = list.filter((c) => String(c.facilityId) === String(facilityId))
      if (keyword) list = list.filter((c) => c.name.toLowerCase().includes(keyword))

      sendJson(res, 200, paginate(list, searchParams, 10))
      return
    }

    if (method === 'POST' && pathname === '/api/owner/courts') {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const body = await readBody(req)
      const facilityId = String(body.facilityId || '')
      const courtTypeId = String(body.courtTypeId || '')
      const name = String(body.name || '').trim()
      const pricePerHour = Number(body.pricePerHour)

      const errors = []
      if (!name) errors.push({ field: 'name', message: 'Tên sân không được để trống' })
      if (!Number.isFinite(pricePerHour) || pricePerHour <= 0) {
        errors.push({ field: 'pricePerHour', message: 'Giá theo giờ phải lớn hơn 0' })
      }
      if (errors.length > 0) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Thông tin sân không hợp lệ', errors)
        return
      }

      const facility = db.facilities.find((f) => String(f.id) === facilityId)
      if (!facility) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy cơ sở')
        return
      }
      if (String(facility.ownerId) !== String(owner.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Cơ sở không thuộc quyền quản lý của bạn')
        return
      }

      const courtType = db['court-types'].find((t) => String(t.id) === courtTypeId)
      if (!courtType) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Loại sân không hợp lệ', [
          { field: 'courtTypeId', message: 'Loại sân không tồn tại' },
        ])
        return
      }

      const timestamp = nowIso()
      const court = {
        id: nextId(db.courts),
        facilityId: String(facility.id),
        courtTypeId: String(courtType.id),
        name,
        description: String(body.description || '').trim(),
        surface: String(body.surface || '').trim(),
        pricePerHour: Math.round(pricePerHour),
        imageUrl: String(body.imageUrl || '').trim(),
        status: body.status === 'MAINTENANCE' ? 'MAINTENANCE' : 'ACTIVE',
        createdAt: timestamp,
        updatedAt: timestamp,
      }
      db.courts.push(court)
      writeDb(db)
      sendJson(res, 201, toCourtDto(court, db))
      return
    }

    params = matchRoute(pathname, '/api/owner/courts/:id/bookings')
    if (method === 'GET' && params) {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const court = db.courts.find((c) => String(c.id) === String(params.id))
      if (!court) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy sân')
        return
      }
      const facility = db.facilities.find((f) => String(f.id) === String(court.facilityId))
      if (!facility || String(facility.ownerId) !== String(owner.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Sân không thuộc quyền quản lý của bạn')
        return
      }

      const fromDate = searchParams.get('fromDate') || ''
      const toDate = searchParams.get('toDate') || ''
      const dateErr = validateDateRange(fromDate, toDate)
      if (dateErr) {
        sendError(res, 400, 'VALIDATION_FAILED', dateErr.message, [dateErr])
        return
      }

      const status = (searchParams.get('status') || '').trim()
      const sort = parseSort(searchParams, 'bookingDate', 'desc')
      if (!sort.valid) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Tham số sort không hợp lệ')
        return
      }

      let list = db.bookings.filter((b) => String(b.courtId) === String(court.id))
      if (status) list = list.filter((b) => b.status === status)
      if (fromDate) list = list.filter((b) => b.bookingDate >= fromDate)
      if (toDate) list = list.filter((b) => b.bookingDate <= toDate)

      list.sort((a, b) => {
        const cmp = `${a.bookingDate}T${a.startTime}`.localeCompare(`${b.bookingDate}T${b.startTime}`)
        return sort.dir === 'asc' ? cmp : -cmp
      })

      sendJson(
        res,
        200,
        paginate(
          list.map((b) => toBookingDto(b, db, { includeUserContact: true })),
          searchParams,
          10,
        ),
      )
      return
    }

    params = matchRoute(pathname, '/api/owner/courts/:id')
    if (params && (method === 'GET' || method === 'PUT' || method === 'DELETE')) {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const court = db.courts.find((c) => String(c.id) === String(params.id))
      if (!court) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy sân')
        return
      }
      const facility = db.facilities.find((f) => String(f.id) === String(court.facilityId))
      if (!facility || String(facility.ownerId) !== String(owner.id)) {
        sendError(res, 403, 'NOT_OWNER', 'Sân không thuộc quyền quản lý của bạn')
        return
      }

      if (method === 'GET') {
        sendJson(res, 200, toCourtDto(court, db))
        return
      }

      if (method === 'PUT') {
        const body = await readBody(req)
        const name = String(body.name || '').trim()
        const pricePerHour = Number(body.pricePerHour)
        const errors = []
        if (!name) errors.push({ field: 'name', message: 'Tên sân không được để trống' })
        if (!Number.isFinite(pricePerHour) || pricePerHour <= 0) {
          errors.push({ field: 'pricePerHour', message: 'Giá theo giờ phải lớn hơn 0' })
        }
        if (errors.length > 0) {
          sendError(res, 400, 'VALIDATION_FAILED', 'Thông tin sân không hợp lệ', errors)
          return
        }

        if (body.facilityId !== undefined) {
          const targetFacility = db.facilities.find(
            (f) => String(f.id) === String(body.facilityId),
          )
          if (!targetFacility || String(targetFacility.ownerId) !== String(owner.id)) {
            sendError(res, 403, 'NOT_OWNER', 'Cơ sở không thuộc quyền quản lý của bạn')
            return
          }
          court.facilityId = String(targetFacility.id)
        }
        if (body.courtTypeId !== undefined) {
          const targetType = db['court-types'].find(
            (t) => String(t.id) === String(body.courtTypeId),
          )
          if (!targetType) {
            sendError(res, 400, 'VALIDATION_FAILED', 'Loại sân không tồn tại')
            return
          }
          court.courtTypeId = String(targetType.id)
        }

        court.name = name
        court.description = String(body.description ?? '').trim()
        court.surface = String(body.surface ?? '').trim()
        court.pricePerHour = Math.round(pricePerHour)
        court.imageUrl = String(body.imageUrl ?? '').trim()
        if (body.status === 'ACTIVE' || body.status === 'MAINTENANCE') {
          court.status = body.status
        }
        court.updatedAt = nowIso()
        writeDb(db)
        sendJson(res, 200, toCourtDto(court, db))
        return
      }

      // DELETE /api/owner/courts/:id
      const hasBookings = db.bookings.some((b) => String(b.courtId) === String(court.id))
      if (hasBookings) {
        sendError(
          res,
          409,
          'HAS_BOOKINGS',
          'Không thể xóa sân đã có booking. Hãy chuyển sân sang MAINTENANCE.',
        )
        return
      }
      db.courts = db.courts.filter((c) => String(c.id) !== String(court.id))
      writeDb(db)
      sendJson(res, 204, null)
      return
    }

    // 28. GET /api/owner/bookings
    if (method === 'GET' && pathname === '/api/owner/bookings') {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return

      const fromDate = searchParams.get('fromDate') || ''
      const toDate = searchParams.get('toDate') || ''
      const dateErr = validateDateRange(fromDate, toDate)
      if (dateErr) {
        sendError(res, 400, 'VALIDATION_FAILED', dateErr.message, [dateErr])
        return
      }

      const ownerFacilityIds = new Set(
        db.facilities
          .filter((f) => String(f.ownerId) === String(owner.id))
          .map((f) => String(f.id)),
      )
      const ownerCourtMap = new Map(
        db.courts
          .filter((c) => ownerFacilityIds.has(String(c.facilityId)))
          .map((c) => [String(c.id), c]),
      )

      const status = (searchParams.get('status') || '').trim()
      const facilityId = searchParams.get('facilityId')
      const courtId = searchParams.get('courtId')

      let list = db.bookings.filter((b) => ownerCourtMap.has(String(b.courtId)))
      if (status) list = list.filter((b) => b.status === status)
      if (facilityId) {
        list = list.filter(
          (b) => String(ownerCourtMap.get(String(b.courtId))?.facilityId) === String(facilityId),
        )
      }
      if (courtId) list = list.filter((b) => String(b.courtId) === String(courtId))
      if (fromDate) list = list.filter((b) => b.bookingDate >= fromDate)
      if (toDate) list = list.filter((b) => b.bookingDate <= toDate)

      list.sort((a, b) =>
        `${b.bookingDate}T${b.startTime}`.localeCompare(`${a.bookingDate}T${a.startTime}`),
      )

      sendJson(
        res,
        200,
        paginate(
          list.map((b) => toBookingDto(b, db, { includeUserContact: true })),
          searchParams,
          10,
        ),
      )
      return
    }

    // 30. GET /api/owner/stats
    if (method === 'GET' && pathname === '/api/owner/stats') {
      const owner = authenticate(req, res, db, ['OWNER'])
      if (!owner) return
      const fromDate = searchParams.get('fromDate') || '2026-01-01'
      const toDate = searchParams.get('toDate') || '2026-12-31'
      const dateErr = validateDateRange(fromDate, toDate)
      if (dateErr) {
        sendError(res, 400, 'VALIDATION_FAILED', dateErr.message, [dateErr])
        return
      }

      const ownerFacilityIds = new Set(
        db.facilities
          .filter((f) => String(f.ownerId) === String(owner.id))
          .map((f) => String(f.id)),
      )
      const ownerCourts = db.courts.filter((c) => ownerFacilityIds.has(String(c.facilityId)))
      const ownerCourtMap = new Map(ownerCourts.map((c) => [String(c.id), c]))

      const approved = db.bookings.filter(
        (b) =>
          ownerCourtMap.has(String(b.courtId)) &&
          b.status === 'APPROVED' &&
          b.bookingDate >= fromDate &&
          b.bookingDate <= toDate,
      )

      const totalRevenue = approved.reduce((sum, b) => sum + Number(b.totalPrice), 0)
      const byDateMap = new Map()
      const byCourtMap = new Map()

      for (const b of approved) {
        byDateMap.set(b.bookingDate, (byDateMap.get(b.bookingDate) || 0) + 1)
        const prev = byCourtMap.get(String(b.courtId)) || 0
        byCourtMap.set(String(b.courtId), prev + Number(b.totalPrice))
      }

      const bookingsByDate = Array.from(byDateMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count }))

      const revenueByCourt = Array.from(byCourtMap.entries()).map(([courtId, revenue]) => ({
        courtId: Number(courtId),
        courtName: ownerCourtMap.get(courtId)?.name || '',
        revenue,
      }))

      sendJson(res, 200, { fromDate, toDate, totalRevenue, bookingsByDate, revenueByCourt })
      return
    }

    // 31-34. ADMIN USERS
    if (method === 'GET' && pathname === '/api/admin/users') {
      const admin = authenticate(req, res, db, ['ADMIN'])
      if (!admin) return

      const keyword = (searchParams.get('keyword') || '').trim().toLowerCase()
      const role = (searchParams.get('role') || '').trim()
      const status = (searchParams.get('status') || '').trim()

      let list = db.users.map(sanitizeUser)
      if (keyword) {
        list = list.filter(
          (u) =>
            u.fullName.toLowerCase().includes(keyword) || u.email.toLowerCase().includes(keyword),
        )
      }
      if (role) list = list.filter((u) => u.role === role)
      if (status) list = list.filter((u) => u.status === status)

      sendJson(res, 200, paginate(list, searchParams, 10))
      return
    }

    if (method === 'POST' && pathname === '/api/admin/users') {
      const admin = authenticate(req, res, db, ['ADMIN'])
      if (!admin) return
      const body = await readBody(req)
      const fullName = String(body.fullName || '').trim()
      const email = normalizeEmail(body.email)
      const phone = String(body.phone || '').trim()
      const password = String(body.password || '')
      const role = String(body.role || 'OWNER').trim()

      const errors = []
      if (!fullName) errors.push({ field: 'fullName', message: 'Họ tên không được để trống' })
      if (!email || !isValidEmail(email)) {
        errors.push({ field: 'email', message: 'Email không hợp lệ' })
      }
      if (password.length < 8) {
        errors.push({ field: 'password', message: 'Mật khẩu phải có ít nhất 8 ký tự' })
      }
      if (role !== 'USER' && role !== 'OWNER') {
        errors.push({ field: 'role', message: 'Chỉ được tạo tài khoản với vai trò USER hoặc OWNER' })
      }
      if (errors.length > 0) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Thông tin tài khoản không hợp lệ', errors)
        return
      }

      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        sendError(res, 409, 'EMAIL_EXISTS', 'Email đã tồn tại', [
          { field: 'email', message: 'Email đã tồn tại trong hệ thống' },
        ])
        return
      }

      const timestamp = nowIso()
      const newUser = {
        id: nextId(db.users),
        fullName,
        email,
        passwordHash: hashPassword(password),
        phone,
        role,
        status: 'ACTIVE',
        createdAt: timestamp,
        updatedAt: timestamp,
      }
      db.users.push(newUser)
      writeDb(db)
      sendJson(res, 201, sanitizeUser(newUser))
      return
    }

    params = matchRoute(pathname, '/api/admin/users/:id/role')
    if (method === 'PATCH' && params) {
      const admin = authenticate(req, res, db, ['ADMIN'])
      if (!admin) return
      const target = db.users.find((u) => String(u.id) === String(params.id))
      if (!target) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy người dùng')
        return
      }
      if (String(target.id) === String(admin.id) || target.role === 'ADMIN') {
        sendError(res, 400, 'VALIDATION_FAILED', 'Không thể thay đổi vai trò của tài khoản ADMIN')
        return
      }

      const body = await readBody(req)
      const nextRole = String(body.role || '').trim()
      if (nextRole !== 'USER' && nextRole !== 'OWNER') {
        sendError(res, 400, 'VALIDATION_FAILED', 'Vai trò chỉ nhận USER hoặc OWNER')
        return
      }

      if (target.role === 'OWNER' && nextRole === 'USER') {
        const ownerFacilities = db.facilities.filter((f) => String(f.ownerId) === String(target.id))
        const hasActiveFacility = ownerFacilities.some((f) => f.status === 'ACTIVE')
        const ownerFacilityIds = new Set(ownerFacilities.map((f) => String(f.id)))
        const ownerCourtIds = new Set(
          db.courts
            .filter((c) => ownerFacilityIds.has(String(c.facilityId)))
            .map((c) => String(c.id)),
        )
        const hasUpcomingBooking = db.bookings.some(
          (b) =>
            ownerCourtIds.has(String(b.courtId)) &&
            (b.status === 'APPROVED' || isPendingActive(b)) &&
            isBookingUpcoming(b),
        )
        if (hasActiveFacility || hasUpcomingBooking) {
          sendError(
            res,
            409,
            'OWNER_HAS_ACTIVE_DATA',
            'Không thể hạ quyền Owner khi vẫn còn cơ sở ACTIVE hoặc booking sắp tới',
          )
          return
        }
      }

      target.role = nextRole
      target.updatedAt = nowIso()
      writeDb(db)
      sendJson(res, 200, sanitizeUser(target))
      return
    }

    params = matchRoute(pathname, '/api/admin/users/:id/status')
    if (method === 'PATCH' && params) {
      const admin = authenticate(req, res, db, ['ADMIN'])
      if (!admin) return
      const target = db.users.find((u) => String(u.id) === String(params.id))
      if (!target) {
        sendError(res, 404, 'NOT_FOUND', 'Không tìm thấy người dùng')
        return
      }
      if (String(target.id) === String(admin.id)) {
        sendError(res, 400, 'VALIDATION_FAILED', 'Không thể tự khóa tài khoản của chính mình')
        return
      }

      const body = await readBody(req)
      const nextStatus = String(body.status || '').trim()
      if (nextStatus !== 'ACTIVE' && nextStatus !== 'LOCKED') {
        sendError(res, 400, 'VALIDATION_FAILED', 'Trạng thái chỉ nhận ACTIVE hoặc LOCKED')
        return
      }

      const timestamp = nowIso()
      target.status = nextStatus
      target.updatedAt = timestamp
      // BR14: Khóa USER thì các booking PENDING của họ chuyển CANCELLED
      if (target.role === 'USER' && nextStatus === 'LOCKED') {
        for (const booking of db.bookings) {
          if (String(booking.userId) === String(target.id) && booking.status === 'PENDING') {
            booking.status = 'CANCELLED'
            booking.updatedAt = timestamp
          }
        }
      }
      writeDb(db)
      sendJson(res, 200, sanitizeUser(target))
      return
    }

    sendError(res, 404, 'NOT_FOUND', `Endpoint không tồn tại: ${method} ${pathname}`)
  } catch (err) {
    if (err instanceof SyntaxError) {
      sendError(res, 400, 'VALIDATION_FAILED', 'JSON body không hợp lệ')
      return
    }
    console.error('[mock-server] Unexpected error:', err)
    sendError(res, 500, 'INTERNAL_ERROR', 'Lỗi nội bộ máy chủ mock')
  }
}

const port = parsePort()
const server = http.createServer((req, res) => {
  handleRequest(req, res)
})

server.listen(port, () => {
  console.log(`[mock-server] Running at http://localhost:${port}/api`)
  console.log('[mock-server] Demo password for seeded accounts: Password123')
})
