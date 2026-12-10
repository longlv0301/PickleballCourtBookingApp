import axiosClient from './axiosClient.js'

const ADMIN_USERS_QUERY_KEYS = ['keyword', 'role', 'status', 'page', 'size']

/**
 * Loại bỏ các query param rỗng (undefined, null, chuỗi trống/chỉ khoảng trắng, NaN)
 * trước khi gửi lên BE. Giữ nguyên giá trị 0 (ví dụ page=0).
 */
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

/**
 * Chuẩn hóa payload tạo tài khoản (trim fullName/phone/role, chuẩn hóa email lowercase/trim).
 * Không trim mật khẩu để giữ nguyên dữ liệu người dùng nhập.
 */
function normalizeCreateUserPayload(data = {}) {
  const payload = { ...data }

  if (typeof payload.fullName === 'string') {
    payload.fullName = payload.fullName.trim()
  }

  if (typeof payload.email === 'string') {
    payload.email = payload.email.trim().toLowerCase()
  }

  if (typeof payload.phone === 'string') {
    payload.phone = payload.phone.trim()
  }

  if (typeof payload.role === 'string') {
    payload.role = payload.role.trim()
  }

  return payload
}

/**
 * Lấy danh sách tài khoản (tìm kiếm theo tên/email, lọc theo role/status và phân trang).
 * GET /api/admin/users -> 200 (PageResponse)
 */
export async function getUsers(params = {}, config = {}) {
  const cleanedParams = cleanParams(params, ADMIN_USERS_QUERY_KEYS)
  const response = await axiosClient.get('/admin/users', {
    ...config,
    params: { ...config.params, ...cleanedParams },
  })
  return response.data
}

/**
 * Tạo tài khoản OWNER hoặc USER với mật khẩu khởi tạo.
 * POST /api/admin/users -> 201
 */
export async function createUser(data = {}, config = {}) {
  const payload = normalizeCreateUserPayload(data)
  const response = await axiosClient.post('/admin/users', payload, config)
  return response.data
}

/**
 * Đổi vai trò tài khoản giữa USER và OWNER (BR20 chặn hạ quyền khi Owner còn dữ liệu hoạt động).
 * PATCH /api/admin/users/{id}/role -> 200
 */
export async function updateUserRole(id, role, config = {}) {
  const rawRole = typeof role === 'object' && role !== null ? role.role : role
  const payload = {
    role: typeof rawRole === 'string' ? rawRole.trim() : rawRole,
  }
  const response = await axiosClient.patch(
    `/admin/users/${encodeURIComponent(id)}/role`,
    payload,
    config,
  )
  return response.data
}

/**
 * Khóa (LOCKED) hoặc mở khóa (ACTIVE) tài khoản (BR14).
 * PATCH /api/admin/users/{id}/status -> 200
 */
export async function updateUserStatus(id, status, config = {}) {
  const rawStatus = typeof status === 'object' && status !== null ? status.status : status
  const payload = {
    status: typeof rawStatus === 'string' ? rawStatus.trim() : rawStatus,
  }
  const response = await axiosClient.patch(
    `/admin/users/${encodeURIComponent(id)}/status`,
    payload,
    config,
  )
  return response.data
}

const adminApi = {
  getUsers,
  createUser,
  updateUserRole,
  updateUserStatus,
}

export default adminApi
