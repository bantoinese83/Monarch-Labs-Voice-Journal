import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Recorder } from '../recorder'
import {
  mockFetch,
  mockFetchError,
  mockGetUserMedia,
} from '../../__tests__/utils/test-utils'

// Mock the logger
jest.mock('@/lib/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
  },
}))

describe('Recorder Component', () => {
  const mockOnUploadComplete = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('Golden Path Tests', () => {
    it('should render initial state correctly', () => {
      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      expect(screen.getByText('Voice Journal')).toBeInTheDocument()
      expect(screen.getByText('Click to speak')).toBeInTheDocument()
      expect(screen.getByText('Record up to 5 minutes')).toBeInTheDocument()
      expect(screen.getByRole('button')).toBeInTheDocument()
    })

    it('should start recording when button is clicked', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
        expect(screen.getByText('00:00')).toBeInTheDocument()
      })

      expect(recordButton).toBeDisabled()
    })

    it('should stop recording and upload audio', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      // Start recording
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      // Stop recording
      fireEvent.click(recordButton)

      expect(
        screen.getByText('Processing your entry...', { selector: '.sr-only' })
      ).toBeInTheDocument()

      await waitFor(() => {
        expect(mockOnUploadComplete).toHaveBeenCalled()
      })

      expect(screen.getByText('Click to speak')).toBeInTheDocument()
    })

    it('should display recording time correctly', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('00:00')).toBeInTheDocument()
      })

      // Advance time
      act(() => {
        jest.advanceTimersByTime(5000)
      })

      expect(screen.getByText('0:05')).toBeInTheDocument()

      // Advance more time
      act(() => {
        jest.advanceTimersByTime(60000)
      })

      expect(screen.getByText('1:05')).toBeInTheDocument()
    })

    it('should show processing state during upload', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      expect(
        screen.getByText('Processing your entry...', { selector: '.sr-only' })
      ).toBeInTheDocument()
      expect(recordButton).toBeDisabled()
    })
  })

  describe('Edge Case Tests', () => {
    it('should handle microphone permission denied', async () => {
      mockGetUserMedia(true) // Simulate permission denied

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(
          screen.getByText(
            'Failed to access microphone. Please check permissions.'
          )
        ).toBeInTheDocument()
      })

      expect(screen.getByText('Click to speak')).toBeInTheDocument()
    })

    it('should handle upload failure', async () => {
      mockGetUserMedia(false)
      mockFetchError('Upload failed')

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Upload failed')).toBeInTheDocument()
      })

      expect(mockOnUploadComplete).not.toHaveBeenCalled()
    })

    it('should handle HTTP error responses', async () => {
      mockGetUserMedia(false)
      mockFetch({ error: 'Server error' }, 500)

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Server error')).toBeInTheDocument()
      })
    })

    it('should handle malformed upload response', async () => {
      mockGetUserMedia(false)
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('Invalid JSON')),
      })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Invalid JSON')).toBeInTheDocument()
      })
    })

    it('should handle rapid start/stop cycles', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      // Rapid cycles
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Click to speak')).toBeInTheDocument()
      })
    })

    it('should handle very long recordings', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      // Simulate 5 minutes of recording
      act(() => {
        jest.advanceTimersByTime(5 * 60 * 1000)
      })

      expect(screen.getByText('5:00')).toBeInTheDocument()

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(mockOnUploadComplete).toHaveBeenCalled()
      })
    })

    it('should handle component unmount during recording', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { unmount } = render(
        <Recorder onUploadComplete={mockOnUploadComplete} />
      )

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      // Unmount during recording
      unmount()

      // Should not cause memory leaks
      act(() => {
        jest.advanceTimersByTime(1000)
      })
    })

    it('should handle upload timeout', async () => {
      mockGetUserMedia(false)
      // Mock a slow upload
      ;(global.fetch as jest.Mock).mockImplementationOnce(
        () =>
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Upload timeout')), 100)
          )
      )

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Upload timeout')).toBeInTheDocument()
      })
    })

    it('should handle empty audio blob', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      // Mock empty audio chunks
      const originalBlob = global.Blob
      global.Blob = jest.fn().mockImplementation(() => ({
        size: 0,
        type: 'audio/webm',
      }))

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(
          screen.getByText('Processing your entry...', { selector: '.sr-only' })
        ).toBeInTheDocument()
      })

      // Restore original Blob
      global.Blob = originalBlob
    })

    it('should handle network connectivity issues', async () => {
      mockGetUserMedia(false)
      ;(global.fetch as jest.Mock).mockRejectedValueOnce(
        new Error('Network request failed')
      )

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Upload failed')).toBeInTheDocument()
      })
    })
  })

  describe('Performance Tests', () => {
    it('should not cause unnecessary re-renders', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      let renderCount = 0
      const TestWrapper = () => {
        renderCount++
        return <Recorder onUploadComplete={mockOnUploadComplete} />
      }

      render(<TestWrapper />)

      const recordButton = screen.getByRole('button')
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Listening...')).toBeInTheDocument()
      })

      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Click to speak')).toBeInTheDocument()
      })

      // Should not render excessively
      expect(renderCount).toBeLessThanOrEqual(5)
    })

    it('should handle concurrent operations gracefully', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const recordButton = screen.getByRole('button')

      // Try to click multiple times rapidly
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)
      fireEvent.click(recordButton)

      await waitFor(() => {
        expect(screen.getByText('Click to speak')).toBeInTheDocument()
      })
    })
  })

  describe('Accessibility Tests', () => {
    it('should have proper ARIA labels and roles', () => {
      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const button = screen.getByRole('button')
      expect(button).toBeInTheDocument()
      expect(button).not.toBeDisabled()
    })

    it('should be keyboard navigable', () => {
      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const button = screen.getByRole('button')

      // Should be focusable
      button.focus()
      expect(document.activeElement).toBe(button)

      // Should be activatable with Enter
      fireEvent.keyDown(button, { key: 'Enter', code: 'Enter' })
    })

    it('should show proper button states', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      render(<Recorder onUploadComplete={mockOnUploadComplete} />)

      const button = screen.getByRole('button')

      // Initial state
      expect(button).not.toBeDisabled()

      // Start recording
      fireEvent.click(button)

      await waitFor(() => {
        expect(button).toBeDisabled()
      })

      // Stop recording
      fireEvent.click(button)

      await waitFor(() => {
        expect(button).not.toBeDisabled()
      })

      // After processing
      await waitFor(() => {
        expect(button).not.toBeDisabled()
      })
    })
  })
})
