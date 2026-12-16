import { useCallback, useEffect, useMemo, useState } from 'react'
import authApi from '../api/authApi.js'
import { AUTH_LOGOUT_EVENT, clearAuthStorage } from '../api/axiosClient.js'
import { ERROR_CODES, STORAGE_KEYS } from '../utils/constants.js'
import { extractApiError } from '../utils/errorHelper.js'
import { AuthContext } from './authContext.js'

function readStoredToken() {
  if (typeof localStorage === 'undefined') return null
  return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)
}

function readStoredUser() {
  if (typeof localStorage === 'undefined') return null
  const raw = localStorage.getItem(STORAGE_KEYS.USER)
  if (!raw) return null

  try {
    return JSON.parse(raw)
  } catch {
    localStorage.removeItem(STORAGE_KEYS.USER)
    return null
  }
}

function saveStoredToken(token) {
  if (typeof localStorage === 'undefined') return
  if (token) {
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token)
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN)
  }
}

function saveStoredUser(user) {
  if (typeof localStorage === 'undefined') return
  if (user) {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user))
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER)
  }
}

function isAbortError(err) {
  return (
    err?.name === 'AbortError' ||
    err?.name === 'CanceledError' ||
    err?.code === 'ERR_CANCELED'
  )
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken())
  const [user, setUser] = useState(() => (readStoredToken() ? readStoredUser() : null))
  const [authLoading, setAuthLoading] = useState(() => Boolean(readStoredToken()))

  const clearSessionState = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const logout = useCallback(() => {
    clearAuthStorage()
    clearSessionState()
  }, [clearSessionState])

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser)
    saveStoredUser(nextUser)
  }, [])

  const refreshUser = useCallback(
    async (config = {}) => {
      const activeToken = readStoredToken()
      if (!activeToken) {
        clearSessionState()
        return null
      }

      const freshUser = await authApi.getMe(config)
      setToken(activeToken)
      setUser(freshUser)
      saveStoredUser(freshUser)
      return freshUser
    },
    [clearSessionState],
  )

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials)
    const accessToken = data?.accessToken || null
    const userData = data?.user || null

    if (accessToken) {
      saveStoredToken(accessToken)
      setToken(accessToken)
    }

    if (userData) {
      saveStoredUser(userData)
      setUser(userData)
    }

    return data
  }, [])

  // Đồng bộ user, role, status từ DB khi mở ứng dụng nếu đã có token (BR-26)
  useEffect(() => {
    const initialToken = readStoredToken()
    if (!initialToken) {
      return undefined
    }

    const controller = new AbortController()
    let isActive = true

    authApi
      .getMe({ signal: controller.signal })
      .then((freshUser) => {
        if (!isActive || controller.signal.aborted) return
        setToken(initialToken)
        setUser(freshUser)
        saveStoredUser(freshUser)
      })
      .catch((error) => {
        if (!isActive || controller.signal.aborted || isAbortError(error)) return
        const { status, code } = extractApiError(error)
        if (status === 401 || (status === 403 && code === ERROR_CODES.ACCOUNT_LOCKED)) {
          clearAuthStorage()
          clearSessionState()
        }
      })
      .finally(() => {
        if (!isActive || controller.signal.aborted) return
        setAuthLoading(false)
      })

    return () => {
      isActive = false
      controller.abort()
    }
  }, [clearSessionState])

  // Đồng bộ khi axiosClient buộc đăng xuất (401 TOKEN_INVALID / 403 ACCOUNT_LOCKED)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const handleForceLogout = () => {
      clearSessionState()
      setAuthLoading(false)
    }

    const handleStorageChange = (event) => {
      if (event.key === null || (event.key === STORAGE_KEYS.ACCESS_TOKEN && !event.newValue)) {
        clearSessionState()
      } else if (event.key === STORAGE_KEYS.ACCESS_TOKEN && event.newValue) {
        setToken(event.newValue)
        const storedUser = readStoredUser()
        if (storedUser) setUser(storedUser)
      } else if (event.key === STORAGE_KEYS.USER) {
        setUser(readStoredUser())
      }
    }

    window.addEventListener(AUTH_LOGOUT_EVENT, handleForceLogout)
    window.addEventListener('storage', handleStorageChange)

    return () => {
      window.removeEventListener(AUTH_LOGOUT_EVENT, handleForceLogout)
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [clearSessionState])

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role ?? null,
      isAuthenticated: Boolean(token && user),
      authLoading,
      loading: authLoading,
      login,
      logout,
      refreshUser,
      updateUser,
    }),
    [user, token, authLoading, login, logout, refreshUser, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
