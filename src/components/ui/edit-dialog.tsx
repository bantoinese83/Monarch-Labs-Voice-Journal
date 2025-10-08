'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { X, Save, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { JournalEntry } from '@/lib/supabase'

interface EditDialogProps {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, transcript: string, summary: string[]) => Promise<void>
  entry: JournalEntry | null
  isLoading?: boolean
}

export function EditDialog({
  isOpen,
  onClose,
  onSave,
  entry,
  isLoading = false,
}: EditDialogProps) {
  const [transcript, setTranscript] = useState('')
  const [summary, setSummary] = useState<string[]>([])
  const [summaryText, setSummaryText] = useState('')
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    if (entry && isOpen) {
      setTranscript(entry.transcript || '')
      setSummary(entry.summary || [])
      setSummaryText((entry.summary || []).join('\n'))
      setHasChanges(false)
    }
  }, [entry, isOpen])

  const handleTranscriptChange = (value: string) => {
    setTranscript(value)
    setHasChanges(true)
  }

  const handleSummaryChange = (value: string) => {
    setSummaryText(value)
    setSummary(value.split('\n').filter(line => line.trim()))
    setHasChanges(true)
  }

  const handleSave = async () => {
    if (!entry) return

    const summaryArray = summaryText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)

    await onSave(entry.id, transcript, summaryArray)
    setHasChanges(false)
  }

  const handleReset = () => {
    if (entry) {
      setTranscript(entry.transcript || '')
      setSummary(entry.summary || [])
      setSummaryText((entry.summary || []).join('\n'))
      setHasChanges(false)
    }
  }

  const handleClose = () => {
    if (hasChanges) {
      const shouldClose = window.confirm(
        'You have unsaved changes. Are you sure you want to close?'
      )
      if (!shouldClose) return
    }
    onClose()
  }

  if (!isOpen || !entry) return null

  return (
    <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
      <Card className='w-full max-w-2xl bg-white border border-gray-200 shadow-xl max-h-[90vh] overflow-hidden'>
        <div className='flex flex-col h-full'>
          {/* Header */}
          <div className='flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 flex-shrink-0'>
            <h3 className='text-lg font-semibold text-gray-900 dark:text-white'>
              Edit Journal Entry
            </h3>
            <Button
              variant='ghost'
              size='sm'
              onClick={handleClose}
              disabled={isLoading}
              className='text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
            >
              <X className='w-5 h-5' />
            </Button>
          </div>

          {/* Content */}
          <div className='flex-1 overflow-y-auto p-6 space-y-6'>
            {/* Transcript Section */}
            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Transcript
              </label>
              <textarea
                value={transcript}
                onChange={e => handleTranscriptChange(e.target.value)}
                className='w-full h-32 px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent resize-none'
                placeholder='Enter the transcript...'
                disabled={isLoading}
              />
            </div>

            {/* Summary Section */}
            <div>
              <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                Summary Points
              </label>
              <textarea
                value={summaryText}
                onChange={e => handleSummaryChange(e.target.value)}
                className='w-full h-32 px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-transparent resize-none'
                placeholder='Enter summary points (one per line)...'
                disabled={isLoading}
              />
              <p className='text-xs text-gray-500 dark:text-gray-400 mt-1'>
                Enter each summary point on a new line
              </p>
            </div>

            {/* Preview */}
            {summary.length > 0 && (
              <div>
                <label className='block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2'>
                  Preview
                </label>
                <div className='p-3 bg-gray-50 dark:bg-gray-700 rounded-md'>
                  <ul className='space-y-1'>
                    {summary.map((point, index) => (
                      <li
                        key={index}
                        className='flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300'
                      >
                        <span className='text-gray-600 mt-1'>•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className='flex items-center justify-between p-6 border-t border-gray-200 dark:border-gray-700 flex-shrink-0'>
            <div className='flex items-center gap-2'>
              {hasChanges && (
                <span className='text-sm text-orange-600 dark:text-orange-400'>
                  You have unsaved changes
                </span>
              )}
            </div>
            <div className='flex gap-3'>
              <Button
                variant='ghost'
                onClick={handleReset}
                disabled={isLoading || !hasChanges}
                className='text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
              >
                <RotateCcw className='w-4 h-4 mr-2' />
                Reset
              </Button>
              <Button
                onClick={handleSave}
                disabled={isLoading || !hasChanges}
                className='bg-gray-800 hover:bg-gray-900 text-white min-w-[100px]'
              >
                {isLoading ? (
                  <div className='flex items-center gap-2'>
                    <div className='w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin' />
                    Saving...
                  </div>
                ) : (
                  <>
                    <Save className='w-4 h-4 mr-2' />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
