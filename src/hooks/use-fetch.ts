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
  const hasInitiallyFetched = useRef(false)

  // Update refs when values change
  optionsRef.current = options
  urlRef.current = url

  const fetchData = useCallback(async (force = false) => {
    // Don't refetch if we already have data and this isn't a forced refresh
    if (hasInitiallyFetched.current && !force) {
      return
    }

    try {
      setState(prev => ({ ...prev, loading: true, error: null }))

      // Add cache control headers for better performance
      const fetchOptions = {
        ...optionsRef.current,
        headers: {
          'Cache-Control': force ? 'no-cache' : 'max-age=300', // No cache for forced refreshes
          ...optionsRef.current.headers,
        },
      }

      const response = await fetch(urlRef.current, fetchOptions)
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.statusText}`)
      }

      const data = await response.json()
      setState({ data, loading: false, error: null, retryCount: 0 })
      hasInitiallyFetched.current = true

      logger.logDebug('Data fetched successfully', {
        url: urlRef.current,
        dataLength: Array.isArray(data) ? data.length : 1,
        force,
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
  }, []) // Remove state.data dependency to prevent infinite loops

  useEffect(() => {
    fetchData()
  }, [fetchData, ...dependencies]) // Only re-run when dependencies change

  // Prevent unnecessary refetching when tab regains focus
  useEffect(() => {
    const handleVisibilityChange = () => {
      // Only refetch if we have no data and we're not already loading
      // This prevents unnecessary loading states when switching tabs
      if (document.visibilityState === 'visible' && hasInitiallyFetched.current && !state.data && !state.loading) {
        // Add a small delay to prevent rapid refetching
        const timeoutId = setTimeout(() => {
          if (document.visibilityState === 'visible' && !state.data && !state.loading) {
            fetchData()
          }
        }, 100)
        
        return () => clearTimeout(timeoutId)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [fetchData, state.data, state.loading])

  const setData = useCallback((data: T | null) => {
    setState(prev => ({ ...prev, data, error: null }))
  }, [])

  const setError = useCallback((error: string | null) => {
    setState(prev => ({ ...prev, error }))
  }, [])

  const retry = useCallback(async () => {
    setState(prev => {
      if (prev.retryCount < 3) {
        fetchData(true) // Force refresh on retry
        return prev
      }
      return prev
    })
  }, [fetchData])

  return {
    ...state,
    refetch: () => fetchData(true), // Force refresh on manual refetch
    setData,
    setError,
    retry,
  }
}
