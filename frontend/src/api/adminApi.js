import axiosClient from './axiosClient.js'
import { normalizePageResponse, paginateArray } from '../utils/errorHelper.js'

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
 * BE tách các endpoint /users, /users/search, /users/role/{role}, /users/status/{status}:
 * - Nếu chỉ có 0 hoặc 1 tiêu chí lọc → gọi thẳng endpoint server-side tương ứng.
 * - Nếu kết hợp nhiều tiêu chí → lấy danh sách tổng hợp và lọc/phân trang phía client.
 */
export async function getUsers(params = {}, config = {}) {
  const page =
    Number.isInteger(Number(params.page)) && Number(params.page) >= 0 ? Number(params.page) : 0
  const size = Number(params.size) > 0 ? Number(params.size) : 10
  const keyword = typeof params.keyword === 'string' ? params.keyword.trim() : ''
  const role = typeof params.role === 'string' ? params.role.trim() : ''
  const status = typeof params.status === 'string' ? params.status.trim() : ''

  const activeFiltersCount = [keyword, role, status].filter(Boolean).length

  if (activeFiltersCount === 0) {
    const response = await axiosClient.get('/users', {
      ...config,
      params: { ...config.params, page, size },
    })
    return normalizePageResponse(response.data, size)
  }

  if (activeFiltersCount === 1) {
    if (keyword) {
      const response = await axiosClient.get('/users/search', {
        ...config,
        params: { ...config.params, keyword, page, size },
      })
      return normalizePageResponse(response.data, size)
    }

    if (role) {
      const response = await axiosClient.get(`/users/role/${encodeURIComponent(role)}`, {
        ...config,
        params: { ...config.params, page, size },
      })
      return normalizePageResponse(response.data, size)
    }

    if (status) {
      const response = await axiosClient.get(`/users/status/${encodeURIComponent(status)}`, {
        ...config,
        params: { ...config.params, page, size },
      })
      return normalizePageResponse(response.data, size)
    }
  }

  const response = await axiosClient.get('/users', {
    ...config,
    params: { ...config.params, page: 0, size: 500 },
  })
  let list = normalizePageResponse(response.data, 500).content

  if (role) {
    list = list.filter((u) => u.role === role)
  }
  if (status) {
    list = list.filter((u) => u.status === status)
  }
  if (keyword) {
    const kw = keyword.toLowerCase()
    list = list.filter(
      (u) =>
        String(u.fullName || '')
          .toLowerCase()
          .includes(kw) ||
        String(u.email || '')
          .toLowerCase()
          .includes(kw),
    )
  }

  return paginateArray(list, page, size)
}

/**
 * Tạo tài khoản OWNER hoặc USER với mật khẩu khởi tạo.
 * BE: POST /api/v1/users -> 201
 */
export async function createUser(data = {}, config = {}) {
  const payload = normalizeCreateUserPayload(data)
  const response = await axiosClient.post('/users', payload, config)
  return response.data
}

/**
 * Đổi vai trò tài khoản giữa USER và OWNER.
 * BE: PATCH /api/v1/users/{id} với { role } -> 200
 */
export async function updateUserRole(id, role, config = {}) {
  const rawRole = typeof role === 'object' && role !== null ? role.role : role
  const payload = {
    role: typeof rawRole === 'string' ? rawRole.trim() : rawRole,
  }
  const response = await axiosClient.patch(`/users/${encodeURIComponent(id)}`, payload, config)
  return response.data
}

/**
 * Khóa (LOCKED) hoặc mở khóa (ACTIVE) tài khoản.
 * BE: PATCH /api/v1/users/{id} với { status } -> 200
 */
export async function updateUserStatus(id, status, config = {}) {
  const rawStatus = typeof status === 'object' && status !== null ? status.status : status
  const payload = {
    status: typeof rawStatus === 'string' ? rawStatus.trim() : rawStatus,
  }
  const response = await axiosClient.patch(`/users/${encodeURIComponent(id)}`, payload, config)
  return response.data
}

const adminApi = {
  getUsers,
  createUser,
  updateUserRole,
  updateUserStatus,
}

export default adminApi
