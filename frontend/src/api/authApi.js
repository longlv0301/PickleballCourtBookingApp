import axiosClient from './axiosClient.js'
import { ROLES, STORAGE_KEYS } from '../utils/constants.js'

function getStoredUserId() {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.id ?? null
  } catch {
    return null
  }
}

async function resolveCurrentUserId(explicitId, config = {}) {
  if (explicitId !== undefined && explicitId !== null) {
    return explicitId
  }
  const storedId = getStoredUserId()
  if (storedId !== null) {
    return storedId
  }
  const me = await getMe(config)
  return me?.id ?? null
}

/**
 * Đăng ký tài khoản mới (BE yêu cầu trường role, mặc định gán USER).
 * POST /api/v1/auth/register -> 201
 */
export async function register(payload, config = {}) {
  const normalizedPayload = {
    ...payload,
    role: payload?.role || ROLES.USER,
  }
  const response = await axiosClient.post('/auth/register', normalizedPayload, {
    ...config,
    publicEndpoint: true,
  })
  return response.data
}

/**
 * Đăng nhập bằng email và mật khẩu, nhận accessToken & thông tin user.
 * POST /api/v1/auth/login -> 200
 */
export async function login(credentials, config = {}) {
  const response = await axiosClient.post('/auth/login', credentials, {
    ...config,
    publicEndpoint: true,
    skipAuthInterceptor: true,
  })
  const data = response.data || {}
  return {
    ...data,
    accessToken: data.accessToken || data.token || null,
  }
}

/**
 * Lấy thông tin hồ sơ & đồng bộ role/status mới nhất của user hiện tại (BR-26).
 * GET /api/v1/users/me -> 200
 */
export async function getMe(config = {}) {
  const response = await axiosClient.get('/users/me', config)
  return response.data
}

/**
 * Cập nhật hồ sơ cá nhân (chỉ fullName và phone).
 * BE: PATCH /api/v1/users/{id} -> 200
 */
export async function updateMe(payload, config = {}) {
  const { userId: configUserId, ...axiosConfig } = config
  const userId = await resolveCurrentUserId(configUserId ?? payload?.id, axiosConfig)
  const body = {
    fullName: payload?.fullName,
    phone: payload?.phone,
  }
  const response = await axiosClient.patch(
    `/users/${encodeURIComponent(userId)}`,
    body,
    axiosConfig,
  )
  return response.data
}

/**
 * Đổi mật khẩu (oldPassword, newPassword).
 * BE: PATCH /api/v1/users/{id}/change-password -> 204
 */
export async function changePassword(payload, config = {}) {
  const { userId: configUserId, ...axiosConfig } = config
  const userId = await resolveCurrentUserId(configUserId ?? payload?.id, axiosConfig)
  const body = {
    oldPassword: payload?.oldPassword,
    newPassword: payload?.newPassword,
  }
  const response = await axiosClient.patch(
    `/users/${encodeURIComponent(userId)}/change-password`,
    body,
    axiosConfig,
  )
  return response.data
}

const authApi = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
}

export default authApi
