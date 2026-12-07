import axiosClient from './axiosClient.js'

/**
 * Đăng ký tài khoản mới (role mặc định USER).
 * POST /api/auth/register -> 201
 */
export async function register(payload, config = {}) {
  const response = await axiosClient.post('/auth/register', payload, config)
  return response.data
}

/**
 * Đăng nhập bằng email và mật khẩu, nhận accessToken & thông tin user.
 * POST /api/auth/login -> 200
 */
export async function login(credentials, config = {}) {
  const response = await axiosClient.post('/auth/login', credentials, config)
  return response.data
}

/**
 * Lấy thông tin hồ sơ & đồng bộ role/status mới nhất của user hiện tại (BR-26).
 * GET /api/users/me -> 200
 */
export async function getMe(config = {}) {
  const response = await axiosClient.get('/users/me', config)
  return response.data
}

/**
 * Cập nhật hồ sơ cá nhân (chỉ fullName và phone).
 * PUT /api/users/me -> 200
 */
export async function updateMe(payload, config = {}) {
  const response = await axiosClient.put('/users/me', payload, config)
  return response.data
}

/**
 * Đổi mật khẩu (oldPassword, newPassword).
 * PATCH /api/users/me/password -> 204
 */
export async function changePassword(payload, config = {}) {
  const response = await axiosClient.patch('/users/me/password', payload, config)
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
