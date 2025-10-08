'use client'

import { useState, useMemo, useEffect } from 'react'
import { JournalEntry } from '@/lib/supabase'
import { Card } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import AILoadingState from '@/components/ui/ai-loading-state'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { formatDate, formatTime } from '@/lib/date-utils'
import { useFetch } from '@/hooks/use-fetch'
import { useJournalStore } from '@/stores/journal-store'
// import { useRealtime } from '@/lib/realtime-manager' // Removed for now
import { offlineManager } from '@/lib/offline-manager'

interface FeedProps {
  refreshTrigger: number
}

export function Feed({ refreshTrigger }: FeedProps) {
  const { data, loading, error, refetch, retry, retryCount } = useFetch<{
    entries: JournalEntry[]
  }>('/api/journal', {}, [refreshTrigger])

  const { 
    entries: storeEntries, 
    setEntries, 
    addEntry, 
    updateEntry, 
    deleteEntry,
    searchQuery,
    setSearchQuery,
    expandedEntryIds,
    toggleExpandedEntry
  } = useJournalStore()

  // const { subscribeToJournalEntries } = useRealtime() // Removed for now

  const entries = useMemo(() => data?.entries || [], [data?.entries])
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null)

  // Sync fetched data with store
  useEffect(() => {
    if (data?.entries) {
      setEntries(data.entries)
    }
  }, [data?.entries, setEntries])

  // Initialize offline manager and realtime subscriptions
  useEffect(() => {
    const initializeFeatures = async () => {
      try {
        // Initialize offline manager
        await offlineManager.initialize()
        
        // Load offline data if available
        const hasOfflineData = await offlineManager.hasOfflineData()
        if (hasOfflineData && entries.length === 0) {
          const offlineEntries = await offlineManager.loadEntries()
          setEntries(offlineEntries)
        }

        // Subscribe to realtime updates
        // subscribeToJournalEntries('00000000-0000-0000-0000-000000000000') // Removed for now
      } catch (error) {
        console.error('Failed to initialize features:', error)
      }
    }

    initializeFeatures()
  }, [setEntries, entries.length])

  const toggleExpanded = (entryId: string) => {
    setExpandedEntryId(expandedEntryId === entryId ? null : entryId)
  }

  const filteredEntries = useMemo(() => {
    if (!searchQuery.trim()) return entries

    return entries.filter(
      entry =>
        entry.transcript.toLowerCase().includes(searchQuery.toLowerCase()) ||
        entry.summary.some(bullet =>
          bullet.toLowerCase().includes(searchQuery.toLowerCase())
        )
    )
  }, [entries, searchQuery])

  if (loading) {
    return (
      <div className='max-w-2xl mx-auto p-4'>
        <AILoadingState className='py-8' />
      </div>
    )
  }

  if (error) {
    return (
      <div className='max-w-2xl mx-auto p-4'>
        <Alert variant='error'>
          <AlertDescription>
            <div className='space-y-2'>
              <p>{error}</p>
              {retryCount > 0 && (
                <p className='text-sm text-gray-600'>
                  Attempt {retryCount} of 3
                </p>
              )}
              <div className='flex gap-2'>
                <Button variant='ghost' size='sm' onClick={refetch}>
                  Try again
                </Button>
                {retryCount < 3 && (
                  <Button variant='ghost' size='sm' onClick={retry}>
                    Retry ({3 - retryCount} left)
                  </Button>
                )}
              </div>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (entries.length === 0) {
    return (
      <div className='max-w-2xl mx-auto p-4'>
        <EmptyState
          icon={
            <svg
              className='w-8 h-8 text-gray-400'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z'
              />
            </svg>
          }
          title='No entries yet'
          description='Start by recording your first voice journal entry above.'
        />
      </div>
    )
  }

  if (filteredEntries.length === 0 && searchQuery) {
    return (
      <div className='max-w-2xl mx-auto p-4'>
        <EmptyState
          icon={
            <svg
              className='w-8 h-8 text-gray-400'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'
              />
            </svg>
          }
          title='No matching entries'
          description={`No entries found for "${searchQuery}". Try a different search term.`}
          action={
            <Button
              variant='ghost'
              size='sm'
              onClick={() => setSearchQuery('')}
            >
              Clear search
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className='max-w-2xl mx-auto p-4 space-y-4'>
      <div className='flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4'>
        <h2 className='text-xl font-semibold text-gray-900'>
          Your Journal Entries
          {searchQuery && (
            <span className='sr-only'>
              {' '}
              - {filteredEntries.length} of {entries.length} entries match
              &quot;{searchQuery}&quot;
            </span>
          )}
        </h2>
        {entries.length > 0 && (
          <div className='relative w-full sm:w-64'>
            <input
              type='text'
              placeholder='Search entries...'
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              aria-label='Search journal entries'
              className='w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent'
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className='absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600'
                aria-label='Clear search'
              >
                <svg
                  className='w-4 h-4'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M6 18L18 6M6 6l12 12'
                  />
                </svg>
              </button>
            )}
          </div>
        )}
      </div>

      {filteredEntries.map(entry => (
        <Card key={entry.id} className='overflow-hidden'>
          <div className='p-4'>
            <div className='flex items-center justify-between mb-3'>
              <div>
                <h3 className='font-medium text-gray-900'>
                  {formatDate(entry.created_at)}
                </h3>
                <p className='text-sm text-gray-500'>
                  {formatTime(entry.created_at)}
                </p>
              </div>
              <Button
                variant='ghost'
                size='sm'
                onClick={() => toggleExpanded(entry.id)}
                aria-label={
                  expandedEntryId === entry.id
                    ? 'Hide transcript'
                    : 'Show transcript'
                }
                aria-expanded={expandedEntryId === entry.id}
              >
                {expandedEntryId === entry.id ? 'Show less' : 'Show transcript'}
              </Button>
            </div>

            <div className='space-y-2'>
              {entry.summary.map((bullet, index) => (
                <div key={index} className='flex items-start'>
                  <span className='text-gray-600 mr-2 mt-1'>•</span>
                  <span className='text-gray-700 text-sm'>{bullet}</span>
                </div>
              ))}
            </div>

            {expandedEntryId === entry.id && (
              <div className='mt-4 pt-4 border-t border-gray-200'>
                <h4 className='text-sm font-medium text-gray-900 mb-2'>
                  Full Transcript
                </h4>
                <p className='text-sm text-gray-600 leading-relaxed'>
                  {entry.transcript}
                </p>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}
