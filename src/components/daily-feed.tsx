'use client'

import { useState, useEffect, useRef } from 'react'
import { JournalEntry } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { Calendar, Clock, Heart, Target, Smile, Tag } from 'lucide-react'
import { useAuth } from '@/components/auth/auth-provider'

interface DailyFeedProps {
  entries: JournalEntry[]
  className?: string
}

export function DailyFeed({ entries, className }: DailyFeedProps) {
  const { isAuthenticated } = useAuth()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  // Don't render if not authenticated
  if (!isAuthenticated) {
    return null
  }

  // Filter entries to show only recent ones (last 7 days)
  const recentEntries = entries
    .filter(entry => {
      const entryDate = new Date(entry.created_at)
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
      return entryDate >= sevenDaysAgo
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  // Auto-scroll through entries
  useEffect(() => {
    if (recentEntries.length === 0 || isPaused) {
      return
    }

    intervalRef.current = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % recentEntries.length)
    }, 4000) // Change every 4 seconds

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [recentEntries.length, isPaused])

  // Pause on hover
  const handleMouseEnter = () => setIsPaused(true)
  const handleMouseLeave = () => setIsPaused(false)

  // Manual navigation
  const goToPrevious = () => {
    setCurrentIndex(prev => (prev - 1 + recentEntries.length) % recentEntries.length)
  }

  const goToNext = () => {
    setCurrentIndex(prev => (prev + 1) % recentEntries.length)
  }

  if (recentEntries.length === 0) {
    return (
      <div className={cn('bg-gradient-to-r from-blue-50 to-purple-50 border-b border-gray-200', className)}>
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="text-center text-gray-600">
            <Calendar className="w-8 h-8 mx-auto mb-2 text-gray-400" />
            <p className="text-sm font-medium">No recent entries to display</p>
            <p className="text-xs text-gray-500">Start recording to see your daily feed</p>
          </div>
        </div>
      </div>
    )
  }

  const currentEntry = recentEntries[currentIndex]

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays === 1) {
      return 'Today'
    }
    if (diffDays === 2) {
      return 'Yesterday'
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    })
  }

  const getSentimentColor = (sentiment?: string) => {
    switch (sentiment) {
      case 'positive': return 'text-green-600'
      case 'negative': return 'text-red-600'
      case 'mixed': return 'text-yellow-600'
      default: return 'text-gray-600'
    }
  }

  const getSentimentIcon = (sentiment?: string) => {
    switch (sentiment) {
      case 'positive': return <Smile className="w-4 h-4" />
      case 'negative': return <Heart className="w-4 h-4" />
      case 'mixed': return <Target className="w-4 h-4" />
      default: return <Tag className="w-4 h-4" />
    }
  }

  return (
    <div 
      className={cn(
        'bg-gradient-to-r from-blue-50 via-purple-50 to-pink-50 border-b border-gray-200 overflow-hidden',
        className
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 sm:py-4">
        {/* Header - Mobile responsive */}
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1">
            <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 flex-shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-gray-900 truncate">Daily Feed</h2>
            <span className="text-xs sm:text-sm text-gray-600 hidden xs:inline">
              {recentEntries.length} recent {recentEntries.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
          
          {/* Navigation dots - Mobile responsive */}
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            {recentEntries.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={cn(
                  'w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full transition-all duration-300 touch-manipulation',
                  index === currentIndex 
                    ? 'bg-blue-600 w-4 sm:w-6' 
                    : 'bg-gray-300 hover:bg-gray-400 active:bg-gray-500'
                )}
                aria-label={`Go to entry ${index + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Feed Content - Mobile responsive */}
        <div className="relative">
          <div className="flex items-center justify-between gap-1 sm:gap-2">
            {/* Previous button - Mobile responsive */}
            <button
              onClick={goToPrevious}
              className="p-1.5 sm:p-2 rounded-full bg-white/80 hover:bg-white active:bg-white/90 shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 touch-manipulation flex-shrink-0"
              disabled={recentEntries.length <= 1}
              aria-label="Previous entry"
            >
              <svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            {/* Entry content - Mobile responsive */}
            <div className="flex-1 min-w-0 bg-white/90 backdrop-blur-sm rounded-xl p-3 sm:p-6 shadow-sm border border-white/20">
              <div className="flex items-start justify-between mb-2 sm:mb-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-xs sm:text-sm text-gray-600">
                    <Clock className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                    <span className="truncate">{formatDate(currentEntry.created_at)} at {formatTime(currentEntry.created_at)}</span>
                  </div>
                  {currentEntry.overall_sentiment && (
                    <div className={cn('flex items-center gap-1 text-xs sm:text-sm font-medium', getSentimentColor(currentEntry.overall_sentiment))}>
                      {getSentimentIcon(currentEntry.overall_sentiment)}
                      <span className="truncate">{currentEntry.overall_sentiment}</span>
                    </div>
                  )}
                </div>
                <div className="text-xs text-gray-500 flex-shrink-0 ml-2">
                  {currentIndex + 1} of {recentEntries.length}
                </div>
              </div>

              {/* Summary bullets - Mobile responsive */}
              <div className="space-y-1 sm:space-y-2 mb-3 sm:mb-4">
                {currentEntry.summary && currentEntry.summary.length > 0 ? (
                  currentEntry.summary.slice(0, 3).map((bullet, index) => (
                    <div key={index} className="flex items-start gap-1 sm:gap-2">
                      <span className="text-blue-500 mt-0.5 sm:mt-1 text-xs sm:text-sm font-bold flex-shrink-0">•</span>
                      <p className="text-xs sm:text-sm text-gray-800 leading-relaxed">{bullet}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs sm:text-sm text-gray-600 italic">No summary available</p>
                )}
              </div>

              {/* Tags - Mobile responsive */}
              {(currentEntry.mood_tags?.length || currentEntry.gratitude_tags?.length || currentEntry.goal_tags?.length || currentEntry.theme_tags?.length) && (
                <div className="flex flex-wrap gap-1">
                  {currentEntry.mood_tags?.slice(0, 2).map((tag, index) => (
                    <span key={`mood-${index}`} className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs bg-blue-100 text-blue-800">
                      <Smile className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span className="truncate max-w-20 sm:max-w-none">{tag}</span>
                    </span>
                  ))}
                  {currentEntry.gratitude_tags?.slice(0, 1).map((tag, index) => (
                    <span key={`gratitude-${index}`} className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs bg-green-100 text-green-800">
                      <Heart className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span className="truncate max-w-20 sm:max-w-none">{tag}</span>
                    </span>
                  ))}
                  {currentEntry.goal_tags?.slice(0, 1).map((tag, index) => (
                    <span key={`goal-${index}`} className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs bg-purple-100 text-purple-800">
                      <Target className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      <span className="truncate max-w-20 sm:max-w-none">{tag}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Next button - Mobile responsive */}
            <button
              onClick={goToNext}
              className="p-1.5 sm:p-2 rounded-full bg-white/80 hover:bg-white active:bg-white/90 shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 touch-manipulation flex-shrink-0"
              disabled={recentEntries.length <= 1}
              aria-label="Next entry"
            >
              <svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Progress bar - Mobile responsive */}
        <div className="mt-3 sm:mt-4">
          <div 
            className="w-full bg-gray-200 rounded-full h-0.5 sm:h-1"
            role="progressbar"
            aria-valuenow={currentIndex + 1}
            aria-valuemin={1}
            aria-valuemax={recentEntries.length}
            aria-label={`Entry ${currentIndex + 1} of ${recentEntries.length}`}
          >
            <div 
              className="bg-gradient-to-r from-blue-500 to-purple-500 h-0.5 sm:h-1 rounded-full transition-all duration-300"
              style={{ width: `${((currentIndex + 1) / recentEntries.length) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
