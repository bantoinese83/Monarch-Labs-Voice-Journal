import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Home from '../../app/page'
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

describe('User Flow Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('Golden Path User Flows', () => {
    it('should complete full recording and viewing flow', async () => {
      // Mock empty initial state
      mockFetch({ entries: [] })
      mockGetUserMedia(false)

      render(<Home />)

      // Should show empty state initially
      await waitFor(() => {
        expect(screen.getByText('No entries yet')).toBeInTheDocument()
      })

      // Start recording
      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      // Record for a few seconds
      act(() => {
        jest.advanceTimersByTime(3000)
      })

      expect(screen.getByText('0:03')).toBeInTheDocument()

      // Stop recording
      fireEvent.click(recordButton)

      // Mock successful upload
      mockFetch({ success: true })

      await waitFor(() => {
        expect(screen.getByText('Processing your entry...')).toBeInTheDocument()
      })

      // Mock new entry appearing
      const mockEntry = createMockJournalEntries(1)[0]
      mockFetch({ entries: [mockEntry] })

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })

      // View transcript
      fireEvent.click(screen.getByText('Show transcript'))

      expect(screen.getByText('Full Transcript')).toBeInTheDocument()
      expect(screen.getByText('Test transcript 1')).toBeInTheDocument()
    })

    it('should handle multiple recordings in sequence', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(false)

      render(<Home />)

      // First recording
      let recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      act(() => {
        jest.advanceTimersByTime(2000)
      })

      fireEvent.click(recordButton)

      mockFetch({ success: true })

      await waitFor(() => {
        expect(screen.getByText('Processing your entry...')).toBeInTheDocument()
      })

      // Mock first entry
      const firstEntry = createMockJournalEntries(1)[0]
      mockFetch({ entries: [firstEntry] })

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })

      // Second recording
      recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      act(() => {
        jest.advanceTimersByTime(1500)
      })

      fireEvent.click(recordButton)

      mockFetch({ success: true })

      await waitFor(() => {
        expect(screen.getByText('Processing your entry...')).toBeInTheDocument()
      })

      // Mock both entries
      const secondEntry = createMockJournalEntries(1)[0]
      secondEntry.id = '2'
      secondEntry.transcript = 'Second transcript'
      secondEntry.summary = ['Second summary point']

      mockFetch({ entries: [secondEntry, firstEntry] })

      await waitFor(() => {
        expect(screen.getByText('Second summary point')).toBeInTheDocument()
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })
    })

    it('should handle viewing multiple entries with different expanded states', async () => {
      const mockEntries = createMockJournalEntries(3)
      mockFetch({ entries: mockEntries })

      render(<Home />)

      await waitFor(() => {
        expect(screen.getAllByText('Show transcript')).toHaveLength(3)
      })

      // Expand first entry
      fireEvent.click(screen.getAllByText('Show transcript')[0])

      expect(screen.getByText('Show less')).toBeInTheDocument()
      expect(screen.getAllByText('Show transcript')).toHaveLength(2)

      // Expand second entry
      fireEvent.click(screen.getAllByText('Show transcript')[0])

      expect(screen.getAllByText('Show less')).toHaveLength(2)
      expect(screen.getAllByText('Show transcript')).toHaveLength(1)

      // Collapse first entry
      fireEvent.click(screen.getAllByText('Show less')[0])

      expect(screen.getAllByText('Show less')).toHaveLength(1)
      expect(screen.getAllByText('Show transcript')).toHaveLength(2)
    })
  })

  describe('Edge Case User Flows', () => {
    it('should handle recording failure and recovery', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(true) // Permission denied

      render(<Home />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(
          screen.getByText(
            'Failed to access microphone. Please check permissions.'
          )
        ).toBeInTheDocument()
      })

      // Try again with permission granted
      mockGetUserMedia(false)
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      // Complete recording
      act(() => {
        jest.advanceTimersByTime(2000)
      })

      fireEvent.click(recordButton)

      mockFetch({ success: true })

      await waitFor(() => {
        expect(screen.getByText('Processing your entry...')).toBeInTheDocument()
      })
    })

    it('should handle upload failure and retry', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(false)

      render(<Home />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      act(() => {
        jest.advanceTimersByTime(2000)
      })

      fireEvent.click(recordButton)

      // Mock upload failure
      mockFetchError('Upload failed')

      await waitFor(() => {
        expect(screen.getByText('Upload failed')).toBeInTheDocument()
      })

      // Try recording again
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      act(() => {
        jest.advanceTimersByTime(1000)
      })

      fireEvent.click(recordButton)

      // Mock successful upload
      mockFetch({ success: true })

      await waitFor(() => {
        expect(screen.getByText('Processing your entry...')).toBeInTheDocument()
      })
    })

    it('should handle network issues during data fetching', async () => {
      mockFetchError('Network error')

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument()
      })

      // Retry fetch
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      fireEvent.click(screen.getByText('Try again'))

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })
    })

    it('should handle very long recording session', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(false)

      render(<Home />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      // Simulate 4 minutes of recording
      act(() => {
        jest.advanceTimersByTime(4 * 60 * 1000)
      })

      expect(screen.getByText('4:00')).toBeInTheDocument()

      fireEvent.click(recordButton)

      mockFetch({ success: true })

      await waitFor(() => {
        expect(screen.getByText('Processing your entry...')).toBeInTheDocument()
      })
    })

    it('should handle rapid user interactions', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(false)

      render(<Home />)

      const recordButton = screen.getByRole('button')

      // Rapid clicking
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Tap to start recording')).toBeInTheDocument()
      })
    })

    it('should handle component unmount during complex operations', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(false)

      const { unmount } = render(<Home />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      // Unmount during recording
      unmount()

      // Should not cause memory leaks
      act(() => {
        jest.advanceTimersByTime(1000)
      })
    })
  })

  describe('Performance User Flows', () => {
    it('should handle large number of entries efficiently', async () => {
      const manyEntries = createMockJournalEntries(50)
      mockFetch({ entries: manyEntries })

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      // Should render all entries without performance issues
      expect(screen.getAllByText(/Show transcript/)).toHaveLength(50)

      // Should be able to expand entries
      fireEvent.click(screen.getAllByText('Show transcript')[0])

      expect(screen.getByText('Show less')).toBeInTheDocument()
    })

    it('should handle rapid refresh cycles', async () => {
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      const { rerender } = render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })

      // Rapid refresh cycles
      for (let i = 0; i < 10; i++) {
        mockFetch({ entries: createMockJournalEntries(i + 1) })
        rerender(<Home />)
      }

      await waitFor(() => {
        expect(screen.getByText('Summary point 10')).toBeInTheDocument()
      })
    })
  })

  describe('Accessibility User Flows', () => {
    it('should be fully keyboard navigable', async () => {
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      render(<Home />)

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })

      // Tab to record button
      const recordButton = screen.getByRole('button')
      recordButton.focus()
      expect(document.activeElement).toBe(recordButton)

      // Tab to transcript button
      const transcriptButton = screen.getByText('Show transcript')
      transcriptButton.focus()
      expect(document.activeElement).toBe(transcriptButton)

      // Activate with Enter
      fireEvent.keyDown(transcriptButton, { key: 'Enter', code: 'Enter' })

      expect(screen.getByText('Show less')).toBeInTheDocument()
    })

    it('should maintain focus management during state changes', async () => {
      mockFetch({ entries: [] })
      mockGetUserMedia(false)

      render(<Home />)

      const recordButton = screen.getByRole('button')
      recordButton.focus()

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Recording...')).toBeInTheDocument()
      })

      // Button should still be focused
      expect(document.activeElement).toBe(recordButton)
    })
  })
})
