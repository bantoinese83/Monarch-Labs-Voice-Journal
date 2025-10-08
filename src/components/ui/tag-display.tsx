'use client'

import { cn } from '@/lib/utils'

interface TagDisplayProps {
  moodTags?: string[]
  gratitudeTags?: string[]
  goalTags?: string[]
  themeTags?: string[]
  overallSentiment?: string
  className?: string
  showLabels?: boolean
  compact?: boolean
}

export function TagDisplay({
  moodTags = [],
  gratitudeTags = [],
  goalTags = [],
  themeTags = [],
  overallSentiment,
  className,
  showLabels = true,
  compact = false,
}: TagDisplayProps) {
  // Ensure arrays are not null/undefined before mapping
  const safeMoodTags = Array.isArray(moodTags) ? moodTags : []
  const safeGratitudeTags = Array.isArray(gratitudeTags) ? gratitudeTags : []
  const safeGoalTags = Array.isArray(goalTags) ? goalTags : []
  const safeThemeTags = Array.isArray(themeTags) ? themeTags : []

  const allTags = [
    ...safeMoodTags.map(tag => ({ text: tag, type: 'mood', color: 'bg-blue-100 text-blue-800' })),
    ...safeGratitudeTags.map(tag => ({ text: tag, type: 'gratitude', color: 'bg-green-100 text-green-800' })),
    ...safeGoalTags.map(tag => ({ text: tag, type: 'goal', color: 'bg-purple-100 text-purple-800' })),
    ...safeThemeTags.map(tag => ({ text: tag, type: 'theme', color: 'bg-gray-100 text-gray-800' })),
  ]

  if (allTags.length === 0) return null

  return (
    <div className={cn('space-y-2', className)}>
      {showLabels && !compact && (
        <div className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
          Tags
        </div>
      )}
      
      <div className={cn(
        'flex flex-wrap gap-1',
        compact ? 'gap-1' : 'gap-2'
      )}>
        {allTags.map((tag, index) => (
          <span
            key={`${tag.type}-${index}`}
            className={cn(
              'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
              tag.color,
              compact ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-1 text-xs'
            )}
          >
            {tag.type === 'mood' && '😊 '}
            {tag.type === 'gratitude' && '🙏 '}
            {tag.type === 'goal' && '🎯 '}
            {tag.type === 'theme' && '🏷️ '}
            {tag.text}
          </span>
        ))}
        
        {overallSentiment && (
          <span
            className={cn(
              'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
              overallSentiment === 'positive' && 'bg-emerald-100 text-emerald-800',
              overallSentiment === 'negative' && 'bg-red-100 text-red-800',
              overallSentiment === 'neutral' && 'bg-gray-100 text-gray-800',
              overallSentiment === 'mixed' && 'bg-yellow-100 text-yellow-800',
              compact ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-1 text-xs'
            )}
          >
            {overallSentiment === 'positive' && '😊'}
            {overallSentiment === 'negative' && '😔'}
            {overallSentiment === 'neutral' && '😐'}
            {overallSentiment === 'mixed' && '😕'}
            {!compact && ` ${overallSentiment}`}
          </span>
        )}
      </div>
    </div>
  )
}

// Individual tag component for more control
interface TagProps {
  text: string
  type: 'mood' | 'gratitude' | 'goal' | 'theme' | 'sentiment'
  sentiment?: string
  className?: string
  onClick?: () => void
}

export function Tag({ text, type, sentiment, className, onClick }: TagProps) {
  const getColorClass = () => {
    if (type === 'sentiment') {
      return sentiment === 'positive' && 'bg-emerald-100 text-emerald-800'
      return sentiment === 'negative' && 'bg-red-100 text-red-800'
      return sentiment === 'neutral' && 'bg-gray-100 text-gray-800'
      return sentiment === 'mixed' && 'bg-yellow-100 text-yellow-800'
    }
    
    switch (type) {
      case 'mood': return 'bg-blue-100 text-blue-800'
      case 'gratitude': return 'bg-green-100 text-green-800'
      case 'goal': return 'bg-purple-100 text-purple-800'
      case 'theme': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getIcon = () => {
    if (type === 'sentiment') {
      return sentiment === 'positive' && '😊'
      return sentiment === 'negative' && '😔'
      return sentiment === 'neutral' && '😐'
      return sentiment === 'mixed' && '😕'
      return '😐'
    }
    
    switch (type) {
      case 'mood': return '😊'
      case 'gratitude': return '🙏'
      case 'goal': return '🎯'
      case 'theme': return '🏷️'
      default: return '🏷️'
    }
  }

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium',
        getColorClass(),
        onClick && 'cursor-pointer hover:opacity-80 transition-opacity',
        className
      )}
      onClick={onClick}
    >
      {getIcon()} {text}
    </span>
  )
}
