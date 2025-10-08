import { useState, useRef, useCallback, useEffect } from 'react'
import { logger } from '@/lib/logger'

interface UseAudioRecorderState {
  isRecording: boolean
  isProcessing: boolean
  recordingTime: number
  error: string | null
}

interface UseAudioRecorderReturn extends UseAudioRecorderState {
  startRecording: () => Promise<void>
  stopRecording: () => void
  uploadAudio: (audioBlob: Blob) => Promise<void>
  clearError: () => void
}

/**
 * Custom hook for managing audio recording functionality
 * @param onUploadComplete - Callback when upload is complete, receives the created entry
 * @returns Audio recording state and control functions
 */
export function useAudioRecorder(
  onUploadComplete: (entry?: any) => void
): UseAudioRecorderReturn {
  const [state, setState] = useState<UseAudioRecorderState>({
    isRecording: false,
    isProcessing: false,
    recordingTime: 0,
    error: null,
  })

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }))
  }, [])

  const uploadAudio = useCallback(
    async (audioBlob: Blob) => {
      try {
        setState(prev => ({ ...prev, isProcessing: true, error: null }))

        // Client-side validation
        if (audioBlob.size === 0) {
          throw new Error('Recording is empty. Please try again.')
        }

        if (audioBlob.size > 25 * 1024 * 1024) {
          throw new Error(
            'Recording is too large. Please keep it under 5 minutes.'
          )
        }

        const formData = new FormData()
        formData.append('audio', audioBlob, 'recording.webm')

        const response = await fetch('/api/journal', {
          method: 'POST',
          body: formData,
        })

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.error || 'Upload failed')
        }

        const result = await response.json()
        logger.logInfo('Audio uploaded successfully', { entryId: result.entry?.id })
        
        // Call the upload complete callback with the new entry
        onUploadComplete(result.entry)
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Upload failed'
        setState(prev => ({ ...prev, error: errorMessage }))
        logger.logError(err as Error, { additionalContext: { message: 'Audio upload failed' } })
      } finally {
        setState(prev => ({ ...prev, isProcessing: false }))
      }
    },
    [onUploadComplete]
  )

  const startRecording = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, error: null }))
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus',
      })

      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = event => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: 'audio/webm',
        })
        uploadAudio(audioBlob)
        stream.getTracks().forEach(track => track.stop())
      }

      mediaRecorder.start()
      setState(prev => ({ ...prev, isRecording: true, recordingTime: 0 }))

      // Start timer
      timerRef.current = setInterval(() => {
        setState(prev => ({ ...prev, recordingTime: prev.recordingTime + 1 }))
      }, 1000)

      logger.logDebug('Recording started')
    } catch (err) {
      setState(prev => ({
        ...prev,
        error: 'Failed to access microphone. Please check permissions.',
      }))
      logger.logError(err as Error, { additionalContext: { message: 'Failed to start recording' } })
    }
  }, [uploadAudio])

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && state.isRecording) {
      mediaRecorderRef.current.stop()
      setState(prev => ({ ...prev, isRecording: false }))

      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }

      logger.logDebug('Recording stopped', { duration: state.recordingTime })
    }
  }, [state.isRecording, state.recordingTime])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [])

  return {
    ...state,
    startRecording,
    stopRecording,
    uploadAudio,
    clearError,
  }
}
