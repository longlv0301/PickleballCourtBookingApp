import axios from 'axios'
import { toast } from 'react-toastify'
import { ERROR_CODES, STORAGE_KEYS } from '../utils/constants.js'
import { ERROR_MESSAGES_VI, extractApiError } from '../utils/errorHelper.js'

export const AUTH_LOGOUT_EVENT = 'auth:logout'

const API_BASE_URL = import.meta.env?.VITE_API_URL || 'http://localhost:8080/api/v1'

let authHandlers = {
  onLogout: null,
  onNavigate: null,
}

/**
 * Cho phép AuthContext / Router đăng ký callback để đồng bộ state và điều hướng SPA
 * (giữ toast hiển thị mượt mà, không cần reload toàn trang).
 */
export function registerAuthHandlers({ onLogout = null, onNavigate = null } = {}) {
  authHandlers = { onLogout, onNavigate }
  return () => {
    authHandlers = { onLogout: null, onNavigate: null }
  }
}

export function clearAuthStorage() {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN)
  localStorage.removeItem(STORAGE_KEYS.USER)
}

function getStoredToken() {
  if (typeof localStorage === 'undefined') return null
  return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)
}

function getCurrentPathname() {
  if (typeof window === 'undefined' || !window.location) return ''
  return window.location.pathname
}

function redirectTo(path) {
  if (getCurrentPathname() === path) return

  if (typeof authHandlers.onNavigate === 'function') {
    authHandlers.onNavigate(path, { replace: true })
    return
  }

  if (typeof window !== 'undefined' && window.location) {
    window.location.assign(path)
  }
}

function handleForceLogout(reason, message, toastId) {
  clearAuthStorage()

  if (typeof authHandlers.onLogout === 'function') {
    authHandlers.onLogout(reason)
  }

  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { reason } }))
  }

  toast.error(message, { toastId })
  redirectTo('/login')
}

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

axiosClient.interceptors.request.use(
  (config) => {
    if (config.publicEndpoint) {
      if (config.headers?.Authorization) {
        delete config.headers.Authorization
      }
      return config
    }

    const token = getStoredToken()
    if (token) {
      config.headers = config.headers || {}
      if (!config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }
    return config
  },
  (error) => Promise.reject(error),
)

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.config?.skipAuthInterceptor) {
      return Promise.reject(error)
    }

    const { status, code } = extractApiError(error)

    if (status === 401 && code !== ERROR_CODES.BAD_CREDENTIALS) {
      handleForceLogout(
        code || ERROR_CODES.TOKEN_INVALID,
        ERROR_MESSAGES_VI[ERROR_CODES.TOKEN_INVALID],
        'auth-token-invalid',
      )
    } else if (status === 403) {
      if (code === ERROR_CODES.ACCOUNT_LOCKED) {
        handleForceLogout(
          ERROR_CODES.ACCOUNT_LOCKED,
          ERROR_MESSAGES_VI[ERROR_CODES.ACCOUNT_LOCKED],
          'auth-account-locked',
        )
      } else if (code === ERROR_CODES.ROLE_FORBIDDEN) {
        redirectTo('/403')
      }
    }

    return Promise.reject(error)
  },
)

export default axiosClient
