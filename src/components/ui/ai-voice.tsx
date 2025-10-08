'use client'

/**
 * @author: @kokonutui
 * @description: AI Voice
 * @version: 1.0.0
 * @date: 2025-06-26
 * @license: MIT
 * @website: https://kokonutui.com
 * @github: https://github.com/kokonut-labs/kokonutui
 */

import { Mic } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface AIVoiceProps {
  onStart?: () => void
  onStop?: () => void
  isRecording?: boolean
  disabled?: boolean
  className?: string
}

export default function AIVoice({
  onStart,
  onStop,
  isRecording = false,
  disabled = false,
  className,
}: AIVoiceProps) {
  const [time, setTime] = useState(0)
  const [isClient, setIsClient] = useState(false)
  const [voiceLevel, setVoiceLevel] = useState(0)
  const [userInitiatedRecording, setUserInitiatedRecording] = useState(false)
  
  // Refs for audio analysis
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const microphoneRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationFrameRef = useRef<number | null>(null)

  useEffect(() => {
    setIsClient(true)
  }, [])

  // Voice frequency analysis functions
  const startVoiceAnalysis = async () => {
    // Prevent multiple simultaneous voice analysis sessions
    if (audioContextRef.current || analyserRef.current) {
      return
    }

    try {
      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      })
      streamRef.current = stream

      // Create audio context
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      audioContextRef.current = audioContext

      // Create analyser
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.8
      analyserRef.current = analyser

      // Connect microphone to analyser
      const microphone = audioContext.createMediaStreamSource(stream)
      microphoneRef.current = microphone
      microphone.connect(analyser)

      // Start analyzing
      analyzeVoice()
    } catch (error) {
      console.error('Error accessing microphone:', error)
    }
  }

  const analyzeVoice = () => {
    if (!analyserRef.current) {
      return
    }

    const analyser = analyserRef.current
    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    const analyze = () => {
      analyser.getByteFrequencyData(dataArray)
      
      // Calculate average volume
      let sum = 0
      for (let i = 0; i < bufferLength; i++) {
        sum += dataArray[i]
      }
      const average = sum / bufferLength
      
      // Update voice level (0-1 scale)
      setVoiceLevel(average / 255)
      
      // Continue analyzing if still recording
      if (isRecording) {
        animationFrameRef.current = requestAnimationFrame(analyze)
      }
    }

    analyze()
  }

  const stopVoiceAnalysis = () => {
    // Stop animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }

    // Stop microphone stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }

    // Close audio context
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }

    // Reset refs
    analyserRef.current = null
    microphoneRef.current = null
    setVoiceLevel(0)
  }

  useEffect(() => {
    let intervalId: NodeJS.Timeout

    if (isRecording && userInitiatedRecording) {
      // Start voice analysis only if user initiated recording
      startVoiceAnalysis()
      
      // Start timer
      intervalId = setInterval(() => {
        setTime(t => t + 1)
      }, 1000)
    } else {
      // Stop voice analysis
      stopVoiceAnalysis()
      setTime(0)
      setUserInitiatedRecording(false)
    }

    return () => {
      clearInterval(intervalId)
      if (isRecording && userInitiatedRecording) {
        stopVoiceAnalysis()
      }
    }
  }, [isRecording, userInitiatedRecording])

  // Handle visibility change to stop voice analysis when tab is hidden
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && isRecording) {
        // Stop voice analysis when tab becomes hidden
        stopVoiceAnalysis()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isRecording])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopVoiceAnalysis()
    }
  }, [])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`
  }

  const handleClick = () => {
    if (disabled) {
      return
    }

    if (isRecording) {
      onStop?.()
      setUserInitiatedRecording(false)
    } else {
      setUserInitiatedRecording(true)
      onStart?.()
    }
  }

  return (
    <div className={cn('w-full py-2 sm:py-4', className)}>
      <div className='relative max-w-xl w-full mx-auto flex items-center flex-col gap-1 sm:gap-2'>
        <button
          className={cn(
            'group w-12 h-12 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center transition-all duration-150 touch-manipulation',
            isRecording ? 'bg-red-600 hover:bg-red-700 active:bg-red-800' : 'bg-gray-800 hover:bg-gray-900 active:bg-gray-950',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
          type='button'
          onClick={handleClick}
          disabled={disabled}
          style={isRecording ? {
            transform: `scale(${1 + voiceLevel * 0.3})`,
            boxShadow: `0 0 ${20 + voiceLevel * 30}px rgba(239, 68, 68, ${0.3 + voiceLevel * 0.4})`
          } : undefined}
        >
          {isRecording ? (
            <div className='w-4 h-4 sm:w-6 sm:h-6 bg-white rounded-sm flex items-center justify-center'>
              <div className='w-2 h-2 sm:w-3 sm:h-3 bg-red-600 rounded-sm'></div>
            </div>
          ) : (
            <Mic className='w-5 h-5 sm:w-6 sm:h-6 text-white' />
          )}
        </button>

        <span
          className={cn(
            'font-mono text-base sm:text-lg font-semibold transition-opacity duration-300',
            isRecording ? 'text-gray-700' : 'text-gray-500'
          )}
        >
          {formatTime(time)}
        </span>

        <div className='h-3 sm:h-4 w-48 sm:w-64 flex items-center justify-center gap-0.5'>
          {[...Array(48)].map((_, i) => {
            // Create more realistic waveform based on voice level
            const baseHeight = isRecording ? 20 + (voiceLevel * 60) : 20
            const randomVariation = isRecording ? Math.random() * 40 : 0
            const height = baseHeight + randomVariation
            
            return (
              <div
                key={i}
                className={cn(
                  'w-0.5 rounded-full transition-all duration-100',
                  isRecording ? 'bg-red-500' : 'bg-gray-300'
                )}
                style={{
                  height: `${height}%`,
                  opacity: isRecording ? 0.6 + (voiceLevel * 0.4) : 1
                }}
              />
            )
          })}
        </div>

        <p className='h-4 text-xs sm:text-sm text-gray-800 font-semibold tracking-wide text-center px-2'>
          {isRecording ? 'Tap to stop' : 'Tap to speak'}
        </p>
      </div>
    </div>
  )
}
