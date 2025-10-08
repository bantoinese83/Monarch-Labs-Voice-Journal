import { renderHook, waitFor } from '@testing-library/react'
import { useFetch } from '../use-fetch'
import {
  mockFetch,
  mockFetchError,
  createMockJournalEntries,
} from '../../__tests__/utils/test-utils'

describe('useFetch Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Golden Path Tests', () => {
    it('should fetch data successfully on mount', async () => {
      const mockData = { entries: createMockJournalEntries(2) }
      mockFetch(mockData)

      const { result } = renderHook(() => useFetch('/api/journal'))

      expect(result.current.loading).toBe(true)
      expect(result.current.data).toBe(null)
      expect(result.current.error).toBe(null)

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.data).toEqual(mockData)
      expect(result.current.error).toBe(null)
    })

    it('should refetch data when dependencies change', async () => {
      const mockData1 = { entries: createMockJournalEntries(1) }
      const mockData2 = { entries: createMockJournalEntries(2) }

      mockFetch(mockData1)
      const { result, rerender } = renderHook(
        ({ refreshTrigger }) => useFetch('/api/journal', {}, [refreshTrigger]),
        { initialProps: { refreshTrigger: 1 } }
      )

      await waitFor(() => {
        expect(result.current.data).toEqual(mockData1)
      })

      mockFetch(mockData2)
      rerender({ refreshTrigger: 2 })

      await waitFor(() => {
        expect(result.current.data).toEqual(mockData2)
      })
    })

    it('should provide refetch function', async () => {
      const mockData = { entries: createMockJournalEntries(1) }
      mockFetch(mockData)

      const { result } = renderHook(() => useFetch('/api/journal'))

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      const newMockData = { entries: createMockJournalEntries(3) }
      mockFetch(newMockData)

      await result.current.refetch()

      expect(result.current.data).toEqual(newMockData)
    })

    it('should allow manual data setting', async () => {
      const { result } = renderHook(() => useFetch('/api/journal'))

      const customData = { entries: createMockJournalEntries(5) }
      result.current.setData(customData)

      expect(result.current.data).toEqual(customData)
      expect(result.current.error).toBe(null)
    })

    it('should allow manual error setting', () => {
      const { result } = renderHook(() => useFetch('/api/journal'))

      const errorMessage = 'Custom error message'
      result.current.setError(errorMessage)

      expect(result.current.error).toBe(errorMessage)
    })
  })

  describe('Edge Case Tests', () => {
    it('should handle network errors gracefully', async () => {
      mockFetchError('Network error')

      const { result } = renderHook(() => useFetch('/api/journal'))

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.data).toBe(null)
      expect(result.current.error).toBe('Network error')
    })

    it('should handle HTTP error responses', async () => {
      mockFetch({ error: 'Not found' }, 404)

      const { result } = renderHook(() => useFetch('/api/journal'))

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.data).toBe(null)
      expect(result.current.error).toBe('Failed to fetch: Not Found')
    })

    it('should handle malformed JSON responses', async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('Invalid JSON')),
      })

      const { result } = renderHook(() => useFetch('/api/journal'))

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.data).toBe(null)
      expect(result.current.error).toBe('Invalid JSON')
    })

    it('should handle empty responses', async () => {
      mockFetch(null)

      const { result } = renderHook(() => useFetch('/api/journal'))

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.data).toBe(null)
      expect(result.current.error).toBe(null)
    })

    it('should handle very large responses', async () => {
      const largeData = { entries: createMockJournalEntries(1000) }
      mockFetch(largeData)

      const { result } = renderHook(() => useFetch('/api/journal'))

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.data).toEqual(largeData)
      expect(result.current.error).toBe(null)
    })

    it('should handle rapid successive calls', async () => {
      const mockData1 = { entries: createMockJournalEntries(1) }
      const mockData2 = { entries: createMockJournalEntries(2) }
      const mockData3 = { entries: createMockJournalEntries(3) }

      mockFetch(mockData1)
      const { result } = renderHook(() => useFetch('/api/journal'))

      // Rapid successive refetches
      mockFetch(mockData2)
      result.current.refetch()

      mockFetch(mockData3)
      result.current.refetch()

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should have the latest data
      expect(result.current.data).toEqual(mockData3)
    })

    it('should handle URL changes', async () => {
      const mockData1 = { entries: createMockJournalEntries(1) }
      const mockData2 = { entries: createMockJournalEntries(2) }

      mockFetch(mockData1)
      const { result, rerender } = renderHook(({ url }) => useFetch(url), {
        initialProps: { url: '/api/journal' },
      })

      await waitFor(() => {
        expect(result.current.data).toEqual(mockData1)
      })

      mockFetch(mockData2)
      rerender({ url: '/api/journal/v2' })

      await waitFor(() => {
        expect(result.current.data).toEqual(mockData2)
      })
    })

    it('should handle options changes', async () => {
      const mockData1 = { entries: createMockJournalEntries(1) }
      const mockData2 = { entries: createMockJournalEntries(2) }

      mockFetch(mockData1)
      const { result, rerender } = renderHook(
        ({ options }) => useFetch('/api/journal', options),
        { initialProps: { options: { method: 'GET' } } }
      )

      await waitFor(() => {
        expect(result.current.data).toEqual(mockData1)
      })

      mockFetch(mockData2)
      rerender({ options: { method: 'POST' } })

      await waitFor(() => {
        expect(result.current.data).toEqual(mockData2)
      })
    })

    it('should handle component unmount during fetch', async () => {
      // Mock a slow response
      ;(global.fetch as jest.Mock).mockImplementationOnce(
        () =>
          new Promise(resolve =>
            setTimeout(
              () =>
                resolve({
                  ok: true,
                  status: 200,
                  json: () => Promise.resolve({ entries: [] }),
                }),
              1000
            )
          )
      )

      const { result, unmount } = renderHook(() => useFetch('/api/journal'))

      expect(result.current.loading).toBe(true)

      // Unmount before fetch completes
      unmount()

      // Should not cause memory leaks or errors
      await new Promise(resolve => setTimeout(resolve, 1100))
    })
  })

  describe('Performance Tests', () => {
    it('should not cause unnecessary re-renders', async () => {
      const mockData = { entries: createMockJournalEntries(1) }
      mockFetch(mockData)

      let renderCount = 0
      const { result } = renderHook(() => {
        renderCount++
        return useFetch('/api/journal')
      })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should render only twice: initial + after fetch
      expect(renderCount).toBe(2)
    })

    it('should handle concurrent fetches efficiently', async () => {
      const mockData = { entries: createMockJournalEntries(1) }
      mockFetch(mockData)

      const { result } = renderHook(() => useFetch('/api/journal'))

      // Start multiple concurrent refetches
      const promises = Array.from({ length: 5 }, () => result.current.refetch())

      await Promise.all(promises)

      expect(result.current.data).toEqual(mockData)
      expect(result.current.error).toBe(null)
    })
  })
})
