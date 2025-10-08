'use client'

import { Card } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import AIVoice from '@/components/ui/ai-voice'
import AILoadingState from '@/components/ui/ai-loading-state'
import { useAudioRecorder } from '@/hooks/use-audio-recorder'
import { useAuth } from '@/components/auth/auth-provider'
import { Lock, User } from 'lucide-react'

interface RecorderProps {
  onUploadComplete: () => void
  onAuthClick: () => void
}

export function Recorder({ onUploadComplete, onAuthClick }: RecorderProps) {
  const { isAuthenticated, isLoading } = useAuth()
  const { isRecording, isProcessing, error, startRecording, stopRecording } =
    useAudioRecorder(onUploadComplete)

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <Card variant='elevated' className='max-w-md mx-auto p-6'>
        <h2 className='text-xl font-semibold text-gray-900 mb-4 text-center tracking-wider'>
          MONARCH LABS VOICE JOURNAL
        </h2>
        <AILoadingState className='py-8' />
      </Card>
    )
  }

  // Show authentication required message if not authenticated
  if (!isAuthenticated) {
    return (
      <Card variant='elevated' className='max-w-md mx-auto p-6'>
        <h2 className='text-xl font-semibold text-gray-900 mb-4 text-center tracking-wider'>
          MONARCH LABS VOICE JOURNAL
        </h2>
        
        <div className='text-center py-8'>
          <div className='w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4'>
            <Lock className='w-8 h-8 text-gray-400' />
          </div>
          
          <h3 className='text-lg font-semibold text-gray-900 mb-2'>
            Authentication Required
          </h3>
          <p className='text-gray-600 mb-6'>
            Please sign in to create voice journal entries and access your personal insights.
          </p>
          
          <Button
            onClick={onAuthClick}
            className='w-full bg-gray-900 hover:bg-gray-800 text-white font-semibold py-3 px-6 rounded-lg transition-colors'
          >
            <User className='w-4 h-4 mr-2' />
            Sign In to Continue
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card variant='elevated' className='max-w-md mx-auto p-6'>
      <h2 className='text-xl font-semibold text-gray-900 mb-4 text-center tracking-wider'>
        MONARCH LABS VOICE JOURNAL
      </h2>

      {/* Screen reader announcements */}
      <div aria-live='polite' aria-atomic='true' className='sr-only'>
        {isRecording && 'Recording started'}
        {isProcessing && 'Processing your entry...'}
        {error && `Error: ${error}`}
      </div>

      {error && (
        <Alert variant='error' className='mb-4'>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isProcessing ? (
        <AILoadingState className='py-8' />
      ) : (
        <AIVoice
          onStart={startRecording}
          onStop={stopRecording}
          isRecording={isRecording}
          disabled={isProcessing}
        />
      )}
    </Card>
  )
}
