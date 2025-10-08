import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Feed } from '../feed'
import {
  mockFetch,
  mockFetchError,
  createMockJournalEntries,
} from '../../__tests__/utils/test-utils'

// Mock the logger
jest.mock('@/lib/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
  },
}))

describe('Feed Component', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Golden Path Tests', () => {
    it('should render loading state initially', () => {
      mockFetch({ entries: [] })
      render(<Feed refreshTrigger={0} />)

      expect(screen.getByText('Loading your entries...')).toBeInTheDocument()
      expect(
        screen.getByRole('status', { name: 'Loading' })
      ).toBeInTheDocument()
    })

    it('should display journal entries when loaded', async () => {
      const mockEntries = createMockJournalEntries(3)
      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      // Check that all entries are displayed
      expect(screen.getByText('Monday, January 15, 2024')).toBeInTheDocument()
      expect(screen.getByText('Sunday, January 14, 2024')).toBeInTheDocument()
      expect(screen.getByText('Saturday, January 13, 2024')).toBeInTheDocument()

      // Check summary bullets
      expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      expect(screen.getByText('Another point 1')).toBeInTheDocument()
    })

    it('should expand and collapse transcript', async () => {
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Show transcript')).toBeInTheDocument()
      })

      // Click to expand
      fireEvent.click(screen.getByText('Show transcript'))

      expect(screen.getByText('Show less')).toBeInTheDocument()
      expect(screen.getByText('Full Transcript')).toBeInTheDocument()
      expect(screen.getByText('Test transcript 1')).toBeInTheDocument()

      // Click to collapse
      fireEvent.click(screen.getByText('Show less'))

      expect(screen.getByText('Show transcript')).toBeInTheDocument()
      expect(screen.queryByText('Full Transcript')).not.toBeInTheDocument()
    })

    it('should handle multiple entries with different expanded states', async () => {
      const mockEntries = createMockJournalEntries(3)
      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getAllByText('Show transcript')).toHaveLength(3)
      })

      // Expand first entry
      fireEvent.click(screen.getAllByText('Show transcript')[0])

      expect(screen.getByText('Show less')).toBeInTheDocument()
      expect(screen.getAllByText('Show transcript')).toHaveLength(2)
    })

    it('should refresh when refreshTrigger changes', async () => {
      const mockEntries1 = createMockJournalEntries(1)
      const mockEntries2 = createMockJournalEntries(2)

      mockFetch({ entries: mockEntries1 })
      const { rerender } = render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })

      mockFetch({ entries: mockEntries2 })
      rerender(<Feed refreshTrigger={1} />)

      await waitFor(() => {
        expect(screen.getByText('Summary point 2')).toBeInTheDocument()
      })
    })

    it('should display empty state when no entries', async () => {
      mockFetch({ entries: [] })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('No entries yet')).toBeInTheDocument()
        expect(
          screen.getByText(
            'Start by recording your first voice journal entry above.'
          )
        ).toBeInTheDocument()
      })
    })
  })

  describe('Edge Case Tests', () => {
    it('should handle fetch errors gracefully', async () => {
      mockFetchError('Network error')

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument()
        expect(screen.getByText('Try again')).toBeInTheDocument()
      })
    })

    it('should handle HTTP error responses', async () => {
      mockFetch({ error: 'Server error' }, 500)

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(
          screen.getByText('Failed to fetch: Internal Server Error')
        ).toBeInTheDocument()
      })
    })

    it('should retry on error when retry button is clicked', async () => {
      mockFetchError('Network error')
      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument()
      })

      // Mock successful retry
      mockFetch({ entries: createMockJournalEntries(1) })
      fireEvent.click(screen.getByText('Try again'))

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })
    })

    it('should handle malformed API response', async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('Invalid JSON')),
      })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Invalid JSON')).toBeInTheDocument()
      })
    })

    it('should handle entries with missing data', async () => {
      const malformedEntries = [
        {
          id: '1',
          created_at: '2024-01-15T10:30:00Z',
          audio_url: 'https://example.com/audio.webm',
          transcript: 'Test transcript',
          summary: [], // Empty summary
          user_id: 'anonymous',
        },
        {
          id: '2',
          created_at: '2024-01-15T10:30:00Z',
          audio_url: 'https://example.com/audio.webm',
          transcript: '', // Empty transcript
          summary: ['Valid summary'],
          user_id: 'anonymous',
        },
      ]

      mockFetch({ entries: malformedEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      // Should handle empty summary gracefully
      expect(screen.getByText('Valid summary')).toBeInTheDocument()
    })

    it('should handle very long transcripts', async () => {
      const longTranscript = 'A'.repeat(10000)
      const mockEntries = [
        {
          id: '1',
          created_at: '2024-01-15T10:30:00Z',
          audio_url: 'https://example.com/audio.webm',
          transcript: longTranscript,
          summary: ['Long transcript entry'],
          user_id: 'anonymous',
        },
      ]

      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Show transcript')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText('Show transcript'))

      expect(screen.getByText(longTranscript)).toBeInTheDocument()
    })

    it('should handle entries with special characters', async () => {
      const specialEntries = [
        {
          id: '1',
          created_at: '2024-01-15T10:30:00Z',
          audio_url: 'https://example.com/audio.webm',
          transcript: 'Test with émojis 🎉 and spëcial chars',
          summary: ['Summary with émojis 🎯', 'Another point with "quotes"'],
          user_id: 'anonymous',
        },
      ]

      mockFetch({ entries: specialEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Summary with émojis 🎯')).toBeInTheDocument()
        expect(
          screen.getByText('Another point with "quotes"')
        ).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText('Show transcript'))

      expect(
        screen.getByText('Test with émojis 🎉 and spëcial chars')
      ).toBeInTheDocument()
    })

    it('should handle rapid refresh trigger changes', async () => {
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      const { rerender } = render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })

      // Rapid changes
      for (let i = 1; i <= 5; i++) {
        mockFetch({ entries: createMockJournalEntries(i) })
        rerender(<Feed refreshTrigger={i} />)
      }

      await waitFor(() => {
        expect(screen.getByText('Summary point 5')).toBeInTheDocument()
      })
    })

    it('should handle component unmount during loading', async () => {
      // Mock slow response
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

      const { unmount } = render(<Feed refreshTrigger={0} />)

      expect(screen.getByText('Loading your entries...')).toBeInTheDocument()

      // Unmount during loading
      unmount()

      // Should not cause memory leaks
      await new Promise(resolve => setTimeout(resolve, 1100))
    })
  })

  describe('Performance Tests', () => {
    it('should handle large number of entries efficiently', async () => {
      const manyEntries = createMockJournalEntries(100)
      mockFetch({ entries: manyEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      // Should render all entries without performance issues
      expect(screen.getAllByText(/Show transcript/)).toHaveLength(100)
    })

    it('should not re-render unnecessarily', async () => {
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      let renderCount = 0
      const TestWrapper = () => {
        renderCount++
        return <Feed refreshTrigger={0} />
      }

      render(<TestWrapper />)

      await waitFor(() => {
        expect(screen.getByText('Summary point 1')).toBeInTheDocument()
      })

      // Should not render excessively
      expect(renderCount).toBeLessThanOrEqual(3)
    })
  })

  describe('Accessibility Tests', () => {
    it('should have proper ARIA labels and roles', async () => {
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Your Journal Entries')).toBeInTheDocument()
      })

      // Check for proper button roles
      const buttons = screen.getAllByRole('button')
      expect(buttons).toHaveLength(1) // Show transcript button
    })

    it('should be keyboard navigable', async () => {
      const mockEntries = createMockJournalEntries(1)
      mockFetch({ entries: mockEntries })

      render(<Feed refreshTrigger={0} />)

      await waitFor(() => {
        expect(screen.getByText('Show transcript')).toBeInTheDocument()
      })

      const button = screen.getByText('Show transcript')

      // Should be focusable
      button.focus()
      expect(document.activeElement).toBe(button)

      // Should be activatable with Enter
      fireEvent.keyDown(button, { key: 'Enter', code: 'Enter' })
      expect(screen.getByText('Show less')).toBeInTheDocument()
    })
  })
})
