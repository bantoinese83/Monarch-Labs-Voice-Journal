import { useState, useEffect, useCallback, useRef } from 'react'
import { logger } from '@/lib/logger'

interface UseFetchState<T> {
  data: T | null
  loading: boolean
  error: string | null
  retryCount: number
}

interface UseFetchReturn<T> extends UseFetchState<T> {
  refetch: () => Promise<void>
  setData: (data: T | null) => void
  setError: (error: string | null) => void
  retry: () => Promise<void>
}

/**
 * Custom hook for data fetching with loading, error, and retry functionality
 * @param url - The URL to fetch data from
 * @param options - Fetch options
 * @param dependencies - Dependencies array for useEffect
 * @returns Fetch state and control functions
 */
export function useFetch<T>(
  url: string,
  options: RequestInit = {},
  dependencies: React.DependencyList = []
): UseFetchReturn<T> {
  const [state, setState] = useState<UseFetchState<T>>({
    data: null,
    loading: true,
    error: null,
    retryCount: 0,
  })

  // Use refs to avoid circular dependencies
  const optionsRef = useRef(options)
  const urlRef = useRef(url)

  // Update refs when values change
  optionsRef.current = options
  urlRef.current = url

  const fetchData = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }))

      // Add cache control headers for better performance
      const fetchOptions = {
        ...optionsRef.current,
        headers: {
          'Cache-Control': 'max-age=300', // 5 minutes cache
          ...optionsRef.current.headers,
        },
      }

      const response = await fetch(urlRef.current, fetchOptions)
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.statusText}`)
      }

      const data = await response.json()
      setState({ data, loading: false, error: null, retryCount: 0 })

      logger.logDebug('Data fetched successfully', {
        url: urlRef.current,
        dataLength: Array.isArray(data) ? data.length : 1,
      })
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to fetch data'
      setState(prev => ({
        ...prev,
        loading: false,
        error: errorMessage,
        retryCount: prev.retryCount + 1,
      }))
      logger.logError(err as Error, { additionalContext: { message: 'Fetch failed', url: urlRef.current } })
    }
  }, []) // Empty dependency array - fetchData never changes

  useEffect(() => {
    fetchData()
  }, [fetchData, ...dependencies]) // Only re-run when dependencies change

  const setData = useCallback((data: T | null) => {
    setState(prev => ({ ...prev, data, error: null }))
  }, [])

  const setError = useCallback((error: string | null) => {
    setState(prev => ({ ...prev, error }))
  }, [])

  const retry = useCallback(async () => {
    setState(prev => {
      if (prev.retryCount < 3) {
        fetchData()
        return prev
      }
      return prev
    })
  }, [fetchData])

  return {
    ...state,
    refetch: fetchData,
    setData,
    setError,
    retry,
  }
}
