import { renderHook, act, waitFor } from '@testing-library/react'
import { useAudioRecorder } from '../use-audio-recorder'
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

describe('useAudioRecorder Hook', () => {
  const mockOnUploadComplete = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    // Reset MediaRecorder mock
    jest.clearAllMocks()
  })

  describe('Golden Path Tests', () => {
    it('should initialize with correct default state', () => {
      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      expect(result.current.isRecording).toBe(false)
      expect(result.current.isProcessing).toBe(false)
      expect(result.current.recordingTime).toBe(0)
      expect(result.current.error).toBe(null)
    })

    it('should start recording successfully', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      expect(result.current.isRecording).toBe(true)
      expect(result.current.error).toBe(null)
    })

    it('should stop recording and upload audio', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      // Start recording
      await act(async () => {
        await result.current.startRecording()
      })

      expect(result.current.isRecording).toBe(true)

      // Stop recording
      act(() => {
        result.current.stopRecording()
      })

      expect(result.current.isRecording).toBe(false)

      // Wait for upload to complete
      await waitFor(() => {
        expect(mockOnUploadComplete).toHaveBeenCalled()
      })
    })

    it('should track recording time correctly', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      // Fast-forward time
      act(() => {
        jest.advanceTimersByTime(2000)
      })

      expect(result.current.recordingTime).toBe(2)

      act(() => {
        result.current.stopRecording()
      })

      expect(result.current.isRecording).toBe(false)
    })

    it('should handle successful upload', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      act(() => {
        result.current.stopRecording()
      })

      await waitFor(() => {
        expect(result.current.isProcessing).toBe(false)
        expect(mockOnUploadComplete).toHaveBeenCalled()
      })
    })
  })

  describe('Edge Case Tests', () => {
    it('should handle microphone permission denied', async () => {
      mockGetUserMedia(true) // Simulate permission denied

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      expect(result.current.isRecording).toBe(false)
      expect(result.current.error).toBe(
        'Failed to access microphone. Please check permissions.'
      )
    })

    it('should handle upload failure', async () => {
      mockGetUserMedia(false)
      mockFetchError('Upload failed')

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      act(() => {
        result.current.stopRecording()
      })

      await waitFor(() => {
        expect(result.current.isProcessing).toBe(false)
        expect(result.current.error).toBe('Upload failed')
        expect(mockOnUploadComplete).not.toHaveBeenCalled()
      })
    })

    it('should handle HTTP error responses', async () => {
      mockGetUserMedia(false)
      mockFetch({ error: 'Server error' }, 500)

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      act(() => {
        result.current.stopRecording()
      })

      await waitFor(() => {
        expect(result.current.isProcessing).toBe(false)
        expect(result.current.error).toBe('Server error')
      })
    })

    it('should handle malformed upload response', async () => {
      mockGetUserMedia(false)
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('Invalid JSON')),
      })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      act(() => {
        result.current.stopRecording()
      })

      await waitFor(() => {
        expect(result.current.isProcessing).toBe(false)
        expect(result.current.error).toBe('Invalid JSON')
      })
    })

    it('should handle stop recording when not recording', () => {
      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      // Try to stop when not recording
      act(() => {
        result.current.stopRecording()
      })

      expect(result.current.isRecording).toBe(false)
      expect(result.current.error).toBe(null)
    })

    it('should handle rapid start/stop cycles', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      // Rapid start/stop cycles
      await act(async () => {
        await result.current.startRecording()
        result.current.stopRecording()
        await result.current.startRecording()
        result.current.stopRecording()
      })

      expect(result.current.isRecording).toBe(false)
    })

    it('should handle very long recordings', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      // Simulate 5 minutes of recording
      act(() => {
        jest.advanceTimersByTime(5 * 60 * 1000)
      })

      expect(result.current.recordingTime).toBe(300)

      act(() => {
        result.current.stopRecording()
      })

      expect(result.current.isRecording).toBe(false)
    })

    it('should handle component unmount during recording', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result, unmount } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      expect(result.current.isRecording).toBe(true)

      // Unmount during recording
      unmount()

      // Should not cause memory leaks
      act(() => {
        jest.advanceTimersByTime(1000)
      })
    })

    it('should handle upload timeout', async () => {
      mockGetUserMedia(false)
      // Mock a slow upload that times out
      ;(global.fetch as jest.Mock).mockImplementationOnce(
        () =>
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Upload timeout')), 100)
          )
      )

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      await act(async () => {
        await result.current.startRecording()
      })

      act(() => {
        result.current.stopRecording()
      })

      await waitFor(() => {
        expect(result.current.isProcessing).toBe(false)
        expect(result.current.error).toBe('Upload timeout')
      })
    })

    it('should handle empty audio blob', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      // Mock empty audio chunks
      const originalBlob = global.Blob
      global.Blob = jest.fn().mockImplementation(() => ({
        size: 0,
        type: 'audio/webm',
      }))

      await act(async () => {
        await result.current.startRecording()
      })

      act(() => {
        result.current.stopRecording()
      })

      await waitFor(() => {
        expect(result.current.isProcessing).toBe(false)
      })

      // Restore original Blob
      global.Blob = originalBlob
    })
  })

  describe('Performance Tests', () => {
    it('should not cause unnecessary re-renders', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      let renderCount = 0
      const { result } = renderHook(() => {
        renderCount++
        return useAudioRecorder(mockOnUploadComplete)
      })

      await act(async () => {
        await result.current.startRecording()
      })

      act(() => {
        result.current.stopRecording()
      })

      await waitFor(() => {
        expect(result.current.isProcessing).toBe(false)
      })

      // Should render only when state actually changes
      expect(renderCount).toBeLessThanOrEqual(5)
    })

    it('should handle concurrent operations gracefully', async () => {
      mockGetUserMedia(false)
      mockFetch({ success: true })

      const { result } = renderHook(() =>
        useAudioRecorder(mockOnUploadComplete)
      )

      // Try to start recording multiple times
      await act(async () => {
        await Promise.all([
          result.current.startRecording(),
          result.current.startRecording(),
          result.current.startRecording(),
        ])
      })

      expect(result.current.isRecording).toBe(true)
    })
  })
})
