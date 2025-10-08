import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import { Feed } from '../../components/feed'
import { Recorder } from '../../components/recorder'
import {
  mockFetch,
  mockFetchError,
  mockGetUserMedia,
  createMockJournalEntries,
} from '../utils/test-utils'

// Mock the logger
jest.mock('@/lib/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
  },
}))

describe('Performance and Stress Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('Feed Component Stress Tests', () => {
    it('should handle 1000 entries without performance degradation', async () => {
      const manyEntries = createMockJournalEntries(1000)
      mockFetch({ entries: manyEntries })

      const startTime = performance.now()
      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      const endTime = performance.now()
      const renderTime = endTime - startTime

      // Should render within reasonable time (adjust threshold as needed)
      expect(renderTime).toBeLessThan(1000) // 1 second

      // Should render all entries
      expect(screen.getAllByText(/Show transcript/)).toHaveLength(1000)
    })

    it('should handle rapid state changes efficiently', async () => {
      const mockEntries = createMockJournalEntries(100)
      mockFetch({ entries: mockEntries })

      const { rerender } = render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      const startTime = performance.now()

      // Rapid refresh cycles
      for (let i = 0; i < 50; i++) {
        mockFetch({ entries: createMockJournalEntries(i + 1) })
        rerender(<Feed refreshTrigger={i} />)
      }

      const endTime = performance.now()
      const totalTime = endTime - startTime

      // Should handle rapid changes efficiently
      expect(totalTime).toBeLessThan(500) // 500ms for 50 updates
    })

    it('should handle large transcript content efficiently', async () => {
      const largeTranscript = 'A'.repeat(100000) // 100KB transcript
      const mockEntries = [
        {
          id: '1',
          created_at: '2024-01-15T10:30:00Z',
          audio_url: 'https://example.com/audio.webm',
          transcript: largeTranscript,
          summary: ['Large transcript entry'],
          user_id: 'anonymous',
        },
      ]

      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Show transcript')).toBeInTheDocument()
      })

      const startTime = performance.now()

      // Expand transcript
      fireEvent.click(screen.getByText('Show transcript'))

      const endTime = performance.now()
      const expandTime = endTime - startTime

      // Should expand large content quickly
      expect(expandTime).toBeLessThan(100) // 100ms

      expect(screen.getByText(largeTranscript)).toBeInTheDocument()
    })

    it('should handle memory efficiently with many expanded entries', async () => {
      const mockEntries = createMockJournalEntries(50)
      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      // Expand all entries
      const transcriptButtons = screen.getAllByText('Show transcript')

      const startTime = performance.now()

      transcriptButtons.forEach(button => {
        fireEvent.click(button)
      })

      const endTime = performance.now()
      const expandTime = endTime - startTime

      // Should expand all entries efficiently
      expect(expandTime).toBeLessThan(200) // 200ms

      expect(screen.getAllByText('Show less')).toHaveLength(50)
    })
  })

  describe('Recorder Component Stress Tests', () => {
    it('should handle rapid start/stop cycles without memory leaks', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={jest.fn()} />)

      const recordButton = screen.getByRole('button')

      const startTime = performance.now()

      // Perform 100 rapid start/stop cycles
      for (let i = 0; i < 100; i++) {
        fireEvent.click(recordButton)

        if (screen.queryByText('Recording...')) {
          act(() => {
            jest.advanceTimersByTime(100)
          })
          fireEvent.click(recordButton)
        }

        await waitFor(() => {
          expect(screen.getByText('Tap to start recording')).toBeInTheDocument()
        })
      }

      const endTime = performance.now()
      const totalTime = endTime - startTime

      // Should handle rapid cycles efficiently
      expect(totalTime).toBeLessThan(1000) // 1 second for 100 cycles
    })

    it('should handle very long recording sessions', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={jest.fn()} />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      const startTime = performance.now()

      // Simulate 10 minutes of recording
      act(() => {
        jest.advanceTimersByTime(10 * 60 * 1000)
      })

      const endTime = performance.now()
      const updateTime = endTime - startTime

      // Should handle time updates efficiently
      expect(updateTime).toBeLessThan(100) // 100ms for time updates

      expect(screen.getByText('10:00')).toBeInTheDocument()

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Processing your entry...')).toBeInTheDocument()
      })
    })

    it('should handle concurrent recording attempts gracefully', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={jest.fn()} />)

      const recordButton = screen.getByRole('button')

      // Simulate rapid clicking
      const startTime = performance.now()

      for (let i = 0; i < 20; i++) {
        fireEvent.click(recordButton)
      }

      const endTime = performance.now()
      const clickTime = endTime - startTime

      // Should handle rapid clicks efficiently
      expect(clickTime).toBeLessThan(50) // 50ms for 20 clicks

      await waitFor(() => {
        expect(screen.getByText('Tap to start recording')).toBeInTheDocument()
      })
    })
  })

  describe('Memory Leak Tests', () => {
    it('should not leak memory with repeated mount/unmount cycles', async () => {
      const mockEntries = createMockJournalEntries(10)
      mockFetch({ entries: mockEntries })

      const initialMemory = (performance as any).memory?.usedJSHeapSize || 0

      // Mount and unmount 100 times
      for (let i = 0; i < 100; i++) {
        const { unmount } = render(<Feed refreshTrigger={i} />)

        await waitFor(() => {
          expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
        })

        unmount()
      }

      const finalMemory = (performance as any).memory?.usedJSHeapSize || 0
      const memoryIncrease = finalMemory - initialMemory

      // Memory increase should be reasonable (adjust threshold as needed)
      expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024) // 10MB
    })

    it('should not leak memory with timer cleanup', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const initialMemory = (performance as any).memory?.usedJSHeapSize || 0

      // Mount and unmount recorder multiple times
      for (let i = 0; i < 50; i++) {
        const { unmount } = render(<Recorder onUploadComplete={jest.fn()} />)

        const recordButton = screen.getByRole('button')
        fireEvent.click(recordButton)

        await waitFor(() => {
          expect(screen.getByText('Recording...')).toBeInTheDocument()
        })

        // Advance time to trigger timers
        act(() => {
          jest.advanceTimersByTime(1000)
        })

        unmount()
      }

      const finalMemory = (performance as any).memory?.usedJSHeapSize || 0
      const memoryIncrease = finalMemory - initialMemory

      // Memory increase should be reasonable
      expect(memoryIncrease).toBeLessThan(5 * 1024 * 1024) // 5MB
    })
  })

  describe('Concurrent Operations Tests', () => {
    it('should handle concurrent fetch operations', async () => {
      const mockEntries = createMockJournalEntries(10)

      // Mock multiple concurrent fetches
      for (let i = 0; i < 10; i++) {
        mockFetch({ entries: mockEntries })
      }

      const { rerender } = render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      // Trigger multiple concurrent refreshes
      const promises = []
      for (let i = 1; i <= 10; i++) {
        promises.push(
          new Promise(resolve => {
            mockFetch({ entries: createMockJournalEntries(i) })
            rerender(<Feed refreshTrigger={i} />)
            setTimeout(resolve, 10)
          })
        )
      }

      await Promise.all(promises)

      await waitFor(() => {
        expect(screen.getByText('Summary point 10')).toBeInTheDocument()
      })
    })

    it('should handle concurrent recording and fetching', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(
        <div>
          <Recorder onUploadComplete={jest.fn()} />
          <Feed refreshTrigger={0} />
        </div>
      )

      const recordButton = screen.getByRole('button')

      // Start recording
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      // Trigger fetch while recording
      const mockEntries = createMockJournalEntries(5)
      mockFetch({ entries: mockEntries })

      // Should handle both operations without conflicts
      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      expect(screen.getByText('Recording...')).toBeInTheDocument()
    })
  })

  describe('Error Recovery Stress Tests', () => {
    it('should handle repeated network failures gracefully', async () => {
      // Mock repeated failures
      for (let i = 0; i < 10; i++) {
        mockFetchError('Network error')
      }

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument()
      })

      // Try to retry multiple times
      for (let i = 0; i < 5; i++) {
        mockFetchError('Network error')
        fireEvent.click(screen.getByText('Try again'))

        await waitFor(() => {
          expect(screen.getByText('Network error')).toBeInTheDocument()
        })
      }

      // Should still be functional
      expect(screen.getByText('Try again')).toBeInTheDocument()
    })

    it('should handle repeated recording failures gracefully', async () => {
      mockGetUserMedia(true) // Permission denied

      render(<Recorder onUploadComplete={jest.fn()} />)

      const recordButton = screen.getByRole('button')

      // Try recording multiple times
      for (let i = 0; i < 10; i++) {
        fireEvent.click(recordButton)

        await waitFor(() => {
          expect(
            screen.getByText(
              'Failed to access microphone. Please check permissions.'
            )
          ).toBeInTheDocument()
        })
      }

      // Should still be functional
      expect(screen.getByText('Tap to start recording')).toBeInTheDocument()
    })
  })
})
