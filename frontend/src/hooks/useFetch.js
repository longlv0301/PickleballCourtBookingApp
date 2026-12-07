import { useCallback, useEffect, useRef, useState } from 'react'

function isAbortError(err) {
  return (
    err?.name === 'AbortError' ||
    err?.name === 'CanceledError' ||
    err?.code === 'ERR_CANCELED'
  )
}

/**
 * Hook gọi dữ liệu dùng chung cho các trang/component, hỗ trợ hủy request khi unmount
 * hoặc khi dependencies thay đổi.
 *
 * @param {Function} fetcher - Hàm async nhận `{ signal }` và trả về dữ liệu.
 * @param {Array} deps - Danh sách dependency kích hoạt gọi lại API.
 * @param {Object} options - Tùy chọn: `{ enabled = true, initialData = null }`.
 * @returns {{ data: any, loading: boolean, error: any, refetch: Function, setData: Function }}
 */
export function useFetch(fetcher, deps = [], options = {}) {
  const { enabled = true, initialData = null } = options

  const [data, setData] = useState(initialData)
  const [loading, setLoading] = useState(Boolean(enabled))
  const [error, setError] = useState(null)
  const [reloadTick, setReloadTick] = useState(0)

  const fetcherRef = useRef(fetcher)

  useEffect(() => {
    fetcherRef.current = fetcher
  })

  const refetch = useCallback(() => {
    setReloadTick((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    const controller = new AbortController()
    let isActive = true

    Promise.resolve()
      .then(() => {
        if (!isActive || controller.signal.aborted) return undefined
        setLoading(true)
        setError(null)
        return fetcherRef.current({ signal: controller.signal })
      })
      .then((result) => {
        if (!isActive || controller.signal.aborted) return
        setData(result)
      })
      .catch((err) => {
        if (!isActive || controller.signal.aborted || isAbortError(err)) return
        setError(err)
      })
      .finally(() => {
        if (!isActive || controller.signal.aborted) return
        setLoading(false)
      })

    return () => {
      isActive = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reloadTick, ...deps])

  return {
    data,
    loading: enabled ? loading : false,
    error,
    refetch,
    setData,
  }
}

export default useFetch
