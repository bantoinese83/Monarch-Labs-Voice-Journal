'use client'

import { useState, useRef, useEffect } from 'react'
import { Play, Pause, Volume2, VolumeX, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AudioPlayerProps {
  src: string
  title?: string
  className?: string
  showControls?: boolean
}

export function AudioPlayer({
  src,
  title = 'Audio recording',
  className,
  showControls = true,
}: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    const handleLoadedMetadata = () => {
      setDuration(audio.duration)
      setIsLoading(false)
    }

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
    }

    const handleEnded = () => {
      setIsPlaying(false)
      setCurrentTime(0)
    }

    const handleError = () => {
      setError('Failed to load audio')
      setIsLoading(false)
    }

    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('error', handleError)

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('error', handleError)
    }
  }, [])

  const togglePlayPause = () => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
    } else {
      audio.play()
      setIsPlaying(true)
    }
  }

  const toggleMute = () => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    audio.muted = !isMuted
    setIsMuted(!isMuted)
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value)
    const audio = audioRef.current
    if (!audio) {
      return
    }

    audio.volume = newVolume
    setVolume(newVolume)
    setIsMuted(newVolume === 0)
  }

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current
    const progressBar = progressRef.current
    if (!audio || !progressBar) {
      return
    }

    const { left, width } = progressBar.getBoundingClientRect()
    const clickX = e.clientX - left
    const newTime = (clickX / width) * duration

    audio.currentTime = newTime
    setCurrentTime(newTime)
  }

  const resetAudio = () => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    audio.currentTime = 0
    setCurrentTime(0)
    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
    }
  }

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60)
    const seconds = Math.floor(time % 60)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  if (error) {
    return (
      <div
        className={cn(
          'p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg',
          className
        )}
      >
        <p className='text-red-600 dark:text-red-400 text-sm'>{error}</p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'bg-white border border-gray-200 rounded-lg p-3 sm:p-4',
        className
      )}
    >
      <audio ref={audioRef} src={src} preload='metadata' className='hidden' />

      <div className='space-y-2 sm:space-y-3'>
        <div className='flex items-center justify-between'>
          <h4 className='font-medium text-gray-900 text-xs sm:text-sm truncate'>
            {title}
          </h4>
          {isLoading && <div className='text-xs text-gray-500'>Loading...</div>}
        </div>

        {showControls && (
          <>
            {/* Progress Bar - Mobile responsive */}
            <div className='space-y-1 sm:space-y-2'>
              <div
                ref={progressRef}
                className='w-full h-1.5 sm:h-2 bg-gray-200 rounded-full cursor-pointer relative group touch-manipulation'
                onClick={handleProgressClick}
              >
                <div
                  className='h-full bg-gray-600 rounded-full transition-all duration-200 group-hover:bg-gray-700'
                  style={{
                    width: `${duration ? (currentTime / duration) * 100 : 0}%`,
                  }}
                />
                <div
                  className='absolute top-1/2 transform -translate-y-1/2 w-3 h-3 sm:w-4 sm:h-4 bg-gray-600 rounded-full opacity-0 group-hover:opacity-100 transition-opacity'
                  style={{
                    left: `${duration ? (currentTime / duration) * 100 : 0}%`,
                    marginLeft: '-6px',
                  }}
                />
              </div>

              <div className='flex justify-between text-xs text-gray-700 font-medium'>
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Controls - Mobile responsive */}
            <div className='flex items-center justify-between gap-1 sm:gap-2'>
              <div className='flex items-center space-x-1 sm:space-x-2'>
                <button
                  onClick={togglePlayPause}
                  disabled={isLoading}
                  className='p-1.5 sm:p-2 rounded-full bg-gray-800 hover:bg-gray-900 active:bg-gray-950 disabled:bg-gray-300 text-white transition-colors touch-manipulation'
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause className='w-3 h-3 sm:w-4 sm:h-4' />
                  ) : (
                    <Play className='w-3 h-3 sm:w-4 sm:h-4 ml-0.5' />
                  )}
                </button>

                <button
                  onClick={resetAudio}
                  disabled={isLoading}
                  className='p-1.5 sm:p-2 rounded-full bg-gray-100 hover:bg-gray-200 active:bg-gray-300 disabled:bg-gray-200 text-gray-600 transition-colors touch-manipulation'
                  aria-label='Reset'
                >
                  <RotateCcw className='w-3 h-3 sm:w-4 sm:h-4' />
                </button>
              </div>

              <div className='flex items-center space-x-1 sm:space-x-2'>
                <button
                  onClick={toggleMute}
                  disabled={isLoading}
                  className='p-1.5 sm:p-2 rounded-full bg-gray-100 hover:bg-gray-200 active:bg-gray-300 disabled:bg-gray-200 text-gray-600 transition-colors touch-manipulation'
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted ? (
                    <VolumeX className='w-3 h-3 sm:w-4 sm:h-4' />
                  ) : (
                    <Volume2 className='w-3 h-3 sm:w-4 sm:h-4' />
                  )}
                </button>

                <div className='flex items-center space-x-1'>
                  <input
                    type='range'
                    min='0'
                    max='1'
                    step='0.1'
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    disabled={isLoading}
                    className='w-12 sm:w-16 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer touch-manipulation'
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
