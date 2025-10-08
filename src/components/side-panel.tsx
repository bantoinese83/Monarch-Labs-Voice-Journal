'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import AILoadingState from '@/components/ui/ai-loading-state'
import { EmptyState } from '@/components/ui/empty-state'
import { AudioPlayer } from '@/components/ui/audio-player'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { EditDialog } from '@/components/ui/edit-dialog'
import { TagDisplay } from '@/components/ui/tag-display'
import { JournalEntry } from '@/lib/supabase'
import { formatDate, formatTime } from '@/lib/date-utils'
import { cn } from '@/lib/utils'
import { useAuth } from '@/components/auth/auth-provider'
import { X, Menu, Edit, Trash2, ChevronRight, Lock } from 'lucide-react'

interface SidePanelProps {
  entries: JournalEntry[]
  loading: boolean
  error: string | null
  onRetry: () => void
  retryCount: number
  onRefetch: () => void
  onAuthClick: () => void
  className?: string
}

export function SidePanel({
  entries,
  loading,
  error,
  onRetry,
  retryCount,
  onRefetch,
  onAuthClick,
  className,
}: SidePanelProps) {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean
    entry: JournalEntry | null
  }>({
    isOpen: false,
    entry: null,
  })
  const [editDialog, setEditDialog] = useState<{
    isOpen: boolean
    entry: JournalEntry | null
  }>({
    isOpen: false,
    entry: null,
  })
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [, setTouchEnd] = useState<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [dragOffset, setDragOffset] = useState(0)

  const sidePanelRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)

  // Auto-open panel on desktop, keep closed on mobile initially
  useEffect(() => {
    const checkScreenSize = () => {
      const mobile = window.innerWidth < 1024
      setIsMobile(mobile)
      if (!mobile) {
        setIsOpen(true)
      } else {
        setIsOpen(false)
      }
    }

    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])

  // Prevent body scrolling when mobile panel is open
  useEffect(() => {
    if (isMobile && isOpen) {
      document.body.classList.add('body-no-scroll')
    } else {
      document.body.classList.remove('body-no-scroll')
    }

    // Cleanup on unmount
    return () => {
      document.body.classList.remove('body-no-scroll')
    }
  }, [isMobile, isOpen])

  // Enhanced touch gesture handling for mobile
  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!isMobile) {
        return
      }
      setTouchEnd(null)
      setTouchStart(e.targetTouches[0].clientX)
    },
    [isMobile]
  )

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!isMobile || !touchStart) {
        return
      }
      const currentTouch = e.targetTouches[0].clientX
      const diff = touchStart - currentTouch

      if (isOpen && diff > 0) {
        // Swiping left to close
        setIsDragging(true)
        setDragOffset(Math.min(diff, 300))
      } else if (!isOpen && diff < -50) {
        // Swiping right to open (from edge)
        setIsDragging(true)
        setDragOffset(Math.max(diff + 50, -300))
      }
    },
    [isMobile, touchStart, isOpen]
  )

  const handleTouchEnd = useCallback(() => {
    if (!isMobile) {
      return
    }

    if (isDragging) {
      if (isOpen && dragOffset > 100) {
        // Close panel
        setIsOpen(false)
      } else if (!isOpen && dragOffset < -100) {
        // Open panel
        setIsOpen(true)
      }
    }

    setTouchStart(null)
    setTouchEnd(null)
    setIsDragging(false)
    setDragOffset(0)
  }, [isMobile, isDragging, dragOffset, isOpen])

  // Handle backdrop click
  const handleBackdropClick = useCallback((e: React.MouseEvent) => {
    if (e.target === backdropRef.current) {
      setIsOpen(false)
    }
  }, [])

  const toggleExpanded = (entryId: string) => {
    setExpandedEntryId(expandedEntryId === entryId ? null : entryId)
  }

  const filteredEntries = entries.filter(
    entry =>
      !searchQuery.trim() ||
      entry.transcript.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.summary.some(bullet =>
        bullet.toLowerCase().includes(searchQuery.toLowerCase())
      )
  )

  const togglePanel = () => {
    setIsOpen(!isOpen)
  }

  // Helper function for retry with exponential backoff
  const retryWithBackoff = async (
    fn: () => Promise<Response>,
    maxRetries = 3
  ): Promise<Response> => {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await fn()
        if (response.status !== 429) {
          return response
        }

        if (attempt === maxRetries - 1) {
          return response // Return the 429 response on final attempt
        }

        // Exponential backoff: wait 1s, 2s, 4s
        const delay = Math.pow(2, attempt) * 1000
        await new Promise(resolve => setTimeout(resolve, delay))
      } catch (error) {
        if (attempt === maxRetries - 1) {
          throw error
        }
        const delay = Math.pow(2, attempt) * 1000
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
    throw new Error('Max retries exceeded')
  }

  // CRUD Operations
  const handleDelete = async (entry: JournalEntry) => {
    setActionLoading(entry.id)
    try {
      const response = await retryWithBackoff(() =>
        fetch(`/api/journal?id=${entry.id}`, {
          method: 'DELETE',
        })
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        if (response.status === 429) {
          throw new Error(
            'Too many requests. Please wait a moment before trying again.'
          )
        } else if (response.status === 404) {
          throw new Error('Entry not found. It may have already been deleted.')
        } else {
          throw new Error(errorData.error || 'Failed to delete entry')
        }
      }

      // Refresh the entries
      await onRefetch()
      setDeleteDialog({ isOpen: false, entry: null })
    } catch (error) {
      console.error('Error deleting entry:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to delete entry. Please try again.'
      alert(errorMessage)
    } finally {
      setActionLoading(null)
    }
  }

  const handleEdit = async (
    id: string,
    transcript: string,
    summary: string[]
  ) => {
    setActionLoading(id)
    try {
      const response = await retryWithBackoff(() =>
        fetch('/api/journal', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ id, transcript, summary }),
        })
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        if (response.status === 429) {
          throw new Error(
            'Too many requests. Please wait a moment before trying again.'
          )
        } else {
          throw new Error(errorData.error || 'Failed to update entry')
        }
      }

      // Refresh the entries
      await onRefetch()
      setEditDialog({ isOpen: false, entry: null })
    } catch (error) {
      console.error('Error updating entry:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to update entry. Please try again.'
      alert(errorMessage)
    } finally {
      setActionLoading(null)
    }
  }

  const openDeleteDialog = (entry: JournalEntry) => {
    setDeleteDialog({ isOpen: true, entry })
  }

  const openEditDialog = (entry: JournalEntry) => {
    setEditDialog({ isOpen: true, entry })
  }

  return (
    <>
      {/* Mobile toggle button - Enhanced for better mobile UX */}
      <div className='lg:hidden fixed top-2 right-16 z-50 sm:top-4'>
        <Button
          onClick={togglePanel}
          variant='secondary'
          size='sm'
          className={cn(
            'bg-white shadow-lg border-2 border-gray-200',
            'hover:bg-gray-50 transition-all duration-200',
            'active:scale-95 transform touch-manipulation',
            'min-h-[44px] min-w-[44px]', // Ensure touch target size
            isOpen && 'bg-gray-100'
          )}
        >
          <div className='flex items-center gap-1 sm:gap-2'>
            <Menu className='w-4 h-4' />
            <span className='hidden xs:inline font-mono text-xs'>
              ENTRIES ({entries.length})
            </span>
            <span className='xs:hidden font-mono text-xs'>
              {entries.length}
            </span>
          </div>
        </Button>
      </div>

      {/* Mobile swipe indicator */}
      {isMobile && !isOpen && (
        <div className='lg:hidden fixed top-1/2 left-2 z-40 transform -translate-y-1/2'>
          <div className='bg-black/20 rounded-full p-2 backdrop-blur-sm'>
            <ChevronRight className='w-4 h-4 text-white' />
          </div>
        </div>
      )}

      {/* Enhanced backdrop for mobile with touch support */}
      {isOpen && isMobile && (
        <div
          ref={backdropRef}
          className='lg:hidden fixed inset-0 bg-black/50 z-30 backdrop-blur-sm'
          onClick={handleBackdropClick}
          aria-hidden='true'
        />
      )}

      {/* Enhanced side panel with touch gestures - Clean separation from footer */}
      <div
        ref={sidePanelRef}
        className={cn(
          'fixed lg:relative top-0 right-0 h-screen lg:h-screen w-full max-w-sm sm:max-w-md lg:w-96 bg-gray-50 border-l border-b border-gray-200 shadow-xl lg:shadow-none z-40 transform transition-all duration-300 ease-out',
          isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0',
          isDragging && 'transition-none',
          className
        )}
        style={{
          transform: isDragging
            ? `translateX(${isOpen ? Math.max(0, dragOffset) : Math.min(0, dragOffset + 100)}px)`
            : undefined,
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className='flex flex-col h-full'>
          {/* Enhanced Header - Fixed with better mobile layout */}
          <div className='flex items-center justify-between p-4 sm:p-6 border-b border-gray-200 bg-gray-50 flex-shrink-0'>
            <div className='flex-1 min-w-0'>
              <h2 className='text-base sm:text-lg font-semibold text-gray-900 tracking-wider truncate'>
                MONARCH ENTRIES
                {isAuthenticated && searchQuery && (
                  <span className='sr-only'>
                    {' '}
                    - {filteredEntries.length} of {entries.length} entries match
                    &quot;{searchQuery}&quot;
                  </span>
                )}
              </h2>
              {isAuthenticated && (
                <p className='text-xs text-gray-900 font-mono font-semibold'>
                  {filteredEntries.length} ENTRIES
                </p>
              )}
            </div>
            <div className='flex items-center gap-2 ml-2'>
              {/* Search input - Enhanced for mobile */}
              {isAuthenticated && filteredEntries.length > 0 && (
                <div className='relative'>
                  <input
                    type='text'
                    placeholder='SEARCH...'
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className='w-24 sm:w-32 px-2 py-1 text-xs sm:text-sm border border-gray-300 rounded-md bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent font-mono touch-manipulation min-h-[44px]'
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className='absolute right-1 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 active:text-gray-800 p-1 touch-manipulation min-h-[44px] min-w-[44px] flex items-center justify-center'
                      aria-label='Clear search'
                    >
                      <X className='w-3 h-3' />
                    </button>
                  )}
                </div>
              )}
              {/* Enhanced close button for mobile */}
              <Button
                onClick={() => setIsOpen(false)}
                variant='ghost'
                size='sm'
                className='lg:hidden p-2 hover:bg-gray-200 active:bg-gray-300 rounded-full touch-manipulation min-h-[44px] min-w-[44px]'
                aria-label='Close panel'
              >
                <X className='w-4 h-4' />
              </Button>
            </div>
          </div>

          {/* Enhanced Content - Only this section scrolls with better mobile padding */}
          <div className='flex-1 overflow-y-auto p-4 sm:p-6 min-h-0 overscroll-contain'>
            {authLoading ? (
              <AILoadingState className='py-8' />
            ) : !isAuthenticated ? (
              <div className='text-center py-8'>
                <div className='w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4'>
                  <Lock className='w-8 h-8 text-gray-400' />
                </div>
                <h3 className='text-lg font-semibold text-gray-900 mb-2'>
                  Sign In Required
                </h3>
                <p className='text-gray-600 mb-6'>
                  Please sign in to view your journal entries and access your
                  personal insights.
                </p>
                <Button
                  onClick={onAuthClick}
                  className='w-full bg-gray-900 hover:bg-gray-800 text-white font-semibold py-3 px-6 rounded-lg transition-colors'
                >
                  Sign In to View Entries
                </Button>
              </div>
            ) : loading ? (
              <AILoadingState className='py-8' />
            ) : error ? (
              <div>
                <Alert variant='error'>
                  <AlertDescription>
                    <div className='space-y-2'>
                      <p>{error}</p>
                      {retryCount > 0 && (
                        <p className='text-sm text-gray-900 font-medium'>
                          Attempt {retryCount} of 3
                        </p>
                      )}
                      <div className='flex gap-2'>
                        <Button variant='ghost' size='sm' onClick={onRefetch}>
                          Try again
                        </Button>
                        {retryCount < 3 && (
                          <Button variant='ghost' size='sm' onClick={onRetry}>
                            Retry ({3 - retryCount} left)
                          </Button>
                        )}
                      </div>
                    </div>
                  </AlertDescription>
                </Alert>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div>
                {searchQuery ? (
                  <EmptyState
                    icon='search'
                    title='No matching entries'
                    description={`No entries found matching "${searchQuery}"`}
                    action={
                      <Button
                        variant='secondary'
                        size='sm'
                        onClick={() => setSearchQuery('')}
                      >
                        Clear search
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon='book'
                    title='No entries yet'
                    description='Start by recording your first Monarch Labs voice journal entry'
                  />
                )}
              </div>
            ) : (
              <div className='space-y-3 sm:space-y-4'>
                {filteredEntries.map(entry => (
                  <Card
                    key={entry.id}
                    variant='outlined'
                    className='p-3 sm:p-4 hover:shadow-md transition-shadow duration-200'
                  >
                    <div className='flex items-start justify-between mb-3'>
                      <div className='flex-1 min-w-0'>
                        <h3 className='font-medium text-gray-900 text-sm sm:text-base font-mono'>
                          {formatDate(entry.created_at)}
                        </h3>
                        <p className='text-xs sm:text-sm text-gray-900 font-mono font-medium'>
                          {formatTime(entry.created_at)}
                        </p>
                      </div>
                      <div className='flex items-center gap-1 sm:gap-2 ml-2'>
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => openEditDialog(entry)}
                          disabled={actionLoading === entry.id}
                          className='text-gray-700 hover:text-gray-900 active:text-gray-900 p-2 sm:p-2 hover:bg-gray-100 active:bg-gray-200 rounded-full touch-manipulation min-h-[44px] min-w-[44px]'
                          aria-label='Edit entry'
                        >
                          <Edit className='w-3 h-3 sm:w-4 sm:h-4' />
                        </Button>
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => openDeleteDialog(entry)}
                          disabled={actionLoading === entry.id}
                          className='text-gray-700 hover:text-red-600 active:text-red-700 p-2 sm:p-2 hover:bg-red-50 active:bg-red-100 rounded-full touch-manipulation min-h-[44px] min-w-[44px]'
                          aria-label='Delete entry'
                        >
                          <Trash2 className='w-3 h-3 sm:w-4 sm:h-4' />
                        </Button>
                        <Button
                          variant='ghost'
                          size='sm'
                          onClick={() => toggleExpanded(entry.id)}
                          className='text-gray-700 hover:text-gray-900 active:text-gray-900 p-2 sm:p-2 hover:bg-gray-100 active:bg-gray-200 rounded-full text-xs sm:text-sm font-mono font-medium touch-manipulation min-h-[44px] min-w-[44px]'
                          aria-label={
                            expandedEntryId === entry.id
                              ? 'Hide transcript'
                              : 'Show transcript'
                          }
                          aria-expanded={expandedEntryId === entry.id}
                        >
                          {expandedEntryId === entry.id ? 'HIDE' : 'SHOW'}
                        </Button>
                      </div>
                    </div>

                    {/* Enhanced Audio Player for mobile */}
                    <div className='mb-3 sm:mb-4'>
                      <AudioPlayer
                        src={entry.audio_url}
                        title={`Recording from ${formatDate(entry.created_at)}`}
                        className='w-full'
                      />
                    </div>

                    {/* Auto-generated Tags */}
                    <div className='mb-3 sm:mb-4'>
                      <TagDisplay
                        moodTags={entry.mood_tags}
                        gratitudeTags={entry.gratitude_tags}
                        goalTags={entry.goal_tags}
                        themeTags={entry.theme_tags}
                        overallSentiment={entry.overall_sentiment}
                        compact={true}
                        showLabels={false}
                      />
                    </div>

                    {/* Enhanced Summary with better mobile spacing */}
                    <div className='space-y-2 sm:space-y-3'>
                      {entry.summary && entry.summary.length > 0 ? (
                        entry.summary.map((bullet, index) => (
                          <div
                            key={index}
                            className='flex items-start gap-2 sm:gap-3'
                          >
                            <span className='text-gray-900 mt-1 text-xs sm:text-sm font-mono font-bold'>
                              •
                            </span>
                            <p className='text-xs sm:text-sm text-gray-900 leading-relaxed font-mono font-medium'>
                              {bullet}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className='flex items-start gap-2 sm:gap-3'>
                          <span className='text-gray-500 mt-1 text-xs sm:text-sm font-mono font-bold'>
                            •
                          </span>
                          <p className='text-xs sm:text-sm text-gray-500 leading-relaxed font-mono font-medium italic'>
                            No summary available
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Enhanced expanded transcript for mobile */}
                    {expandedEntryId === entry.id && (
                      <div className='mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-200'>
                        <h4 className='text-xs sm:text-sm font-medium text-gray-900 mb-2 font-mono'>
                          FULL TRANSCRIPT
                        </h4>
                        <p className='text-xs sm:text-sm text-gray-900 leading-relaxed font-mono font-medium'>
                          {entry.transcript}
                        </p>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog({ isOpen: false, entry: null })}
        onConfirm={() => deleteDialog.entry && handleDelete(deleteDialog.entry)}
        title='Delete Journal Entry'
        description={`Are you sure you want to delete this journal entry from ${deleteDialog.entry ? formatDate(deleteDialog.entry.created_at) : ''}? This action cannot be undone and will also delete the associated audio file.`}
        confirmText='Delete'
        cancelText='Cancel'
        variant='danger'
        isLoading={actionLoading === deleteDialog.entry?.id}
      />

      {/* Edit Dialog */}
      <EditDialog
        isOpen={editDialog.isOpen}
        onClose={() => setEditDialog({ isOpen: false, entry: null })}
        onSave={handleEdit}
        entry={editDialog.entry}
        isLoading={actionLoading === editDialog.entry?.id}
      />
    </>
  )
}
