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
import { useState, useEffect } from 'react'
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

  useEffect(() => {
    setIsClient(true)
  }, [])

  useEffect(() => {
    let intervalId: NodeJS.Timeout

    if (isRecording) {
      intervalId = setInterval(() => {
        setTime(t => t + 1)
      }, 1000)
    } else {
      setTime(0)
    }

    return () => clearInterval(intervalId)
  }, [isRecording])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`
  }

  const handleClick = () => {
    if (disabled) return

    if (isRecording) {
      onStop?.()
    } else {
      onStart?.()
    }
  }

  return (
    <div className={cn('w-full py-4', className)}>
      <div className='relative max-w-xl w-full mx-auto flex items-center flex-col gap-2'>
        <button
          className={cn(
            'group w-16 h-16 rounded-xl flex items-center justify-center transition-colors',
            isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-gray-800 hover:bg-gray-900',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
          type='button'
          onClick={handleClick}
          disabled={disabled}
        >
          {isRecording ? (
            <div className='w-6 h-6 bg-white rounded-sm flex items-center justify-center'>
              <div className='w-3 h-3 bg-red-600 rounded-sm'></div>
            </div>
          ) : (
            <Mic className='w-6 h-6 text-white' />
          )}
        </button>

        <span
          className={cn(
            'font-mono text-lg font-semibold transition-opacity duration-300',
            isRecording ? 'text-gray-700' : 'text-gray-500'
          )}
        >
          {formatTime(time)}
        </span>

        <div className='h-4 w-64 flex items-center justify-center gap-0.5'>
          {[...Array(48)].map((_, i) => (
            <div
              key={i}
              className={cn(
                'w-0.5 rounded-full transition-all duration-300',
                isRecording ? 'bg-gray-600 animate-pulse' : 'bg-gray-300 h-1'
              )}
              style={
                isRecording && isClient
                  ? {
                      height: `${20 + Math.random() * 80}%`,
                      animationDelay: `${i * 0.05}s`,
                    }
                  : undefined
              }
            />
          ))}
        </div>

        <p className='h-4 text-sm text-gray-800 font-semibold tracking-wide'>
          {isRecording ? 'Click to stop' : 'Click to speak'}
        </p>
      </div>
    </div>
  )
}
