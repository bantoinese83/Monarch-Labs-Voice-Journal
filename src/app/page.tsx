'use client'

import { useState, Suspense, lazy, useEffect } from 'react'
import { Recorder } from '@/components/recorder'
import { SidePanel } from '@/components/side-panel'
import { ErrorBoundary } from '@/components/error-boundary'
import { useFetch } from '@/hooks/use-fetch'
import { JournalEntry } from '@/lib/supabase'
import { UserMenu } from '@/components/auth/user-menu'
import { AuthModal } from '@/components/auth/auth-modal'
import { ExportModal } from '@/components/export/export-modal'
import { AnalyticsDashboard } from '@/components/analytics/analytics-dashboard'
import { Footer } from '@/components/footer'
import { useJournalStore } from '@/stores/journal-store'
import { useAppStore } from '@/stores/app-store'
import { useAuth } from '@/components/auth/auth-provider'
import { BarChart3, Download } from 'lucide-react'

// Lazy load the Feed component for better performance
const Feed = lazy(() =>
  import('@/components/feed').then(module => ({ default: module.Feed }))
)

export default function Home() {
  const [refreshTrigger, setRefreshTrigger] = useState(0)
  const [showExportModal, setShowExportModal] = useState(false)
  const [showAnalytics, setShowAnalytics] = useState(false)
  const [showAuthModal, setShowAuthModal] = useState(false)
  
  const { entries } = useJournalStore()
  const { sidebarOpen, setSidebarOpen } = useAppStore()
  const { isAuthenticated } = useAuth()

  const handleUploadComplete = () => {
    setRefreshTrigger(prev => prev + 1)
  }

  return (
    <div className='min-h-screen bg-white industrial-grid flex flex-col'>
      {/* Skip links for accessibility */}
      <a
        href='#main-content'
        className='sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-black text-white px-4 py-2 border border-white z-50'
      >
        SKIP TO MAIN CONTENT
      </a>
      <a
        href='#recorder'
        className='sr-only focus:not-sr-only focus:absolute focus:top-16 focus:left-4 bg-black text-white px-4 py-2 border border-white z-50'
      >
        SKIP TO RECORDER
      </a>

      {/* Top left corner controls - Only visible when authenticated */}
      {isAuthenticated && (
        <div className='absolute top-4 left-4 z-10 flex items-center gap-2'>
          <button
            onClick={() => setShowAnalytics(!showAnalytics)}
            className='p-2 bg-white/90 hover:bg-white border border-gray-200 rounded-md transition-colors shadow-sm'
            title={showAnalytics ? 'Hide Analytics' : 'Show Analytics'}
          >
            <BarChart3 className='w-5 h-5 text-gray-900' />
          </button>
          <button
            onClick={() => setShowExportModal(true)}
            className='p-2 bg-white/90 hover:bg-white border border-gray-200 rounded-md transition-colors shadow-sm'
            title='Export Data'
          >
            <Download className='w-5 h-5 text-gray-900' />
          </button>
        </div>
      )}

      {/* Top right corner user menu */}
      <div className='absolute top-4 right-4 z-10'>
        <UserMenu onAuthClick={() => setShowAuthModal(true)} />
      </div>

      {/* Main layout with side panel and footer - Seamless design */}
      <div className='flex-1 flex flex-col lg:flex-row min-h-0'>
        {/* Main content area - Fixed height, no overflow */}
        <div className='flex-1 flex flex-col justify-center overflow-hidden'>
          <div className='container mx-auto px-4 py-8 h-full flex flex-col justify-center'>
            <header className='text-center mb-8 flex-shrink-0'>
              <h1 className='text-3xl sm:text-4xl font-bold text-gray-900 tracking-wider mb-4'>
                MONARCH LABS VOICE JOURNAL
              </h1>
              <p className='text-base sm:text-lg text-gray-600 max-w-2xl mx-auto tracking-wide mb-4'>
                TRANSFORM YOUR SPOKEN THOUGHTS INTO MEANINGFUL DAILY INSIGHTS
                WITH AI-POWERED INTELLIGENCE
              </p>
            </header>

            <main id='main-content' className='max-w-2xl mx-auto flex-shrink-0'>
              <ErrorBoundary>
                <div id='recorder'>
                  <Recorder 
                    onUploadComplete={handleUploadComplete} 
                    onAuthClick={() => setShowAuthModal(true)}
                  />
                </div>
              </ErrorBoundary>
            </main>
          </div>
        </div>

        {/* Side panel for journal entries - Extends to footer */}
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className='hidden lg:flex flex-col w-96 border-l border-gray-200 bg-gray-50'>
                <div className='p-6'>
                  <div className='animate-pulse'>
                    <div className='h-6 bg-gray-200 rounded mb-4'></div>
                    <div className='space-y-3'>
                      <div className='h-20 bg-gray-200 rounded'></div>
                      <div className='h-20 bg-gray-200 rounded'></div>
                    </div>
                  </div>
                </div>
              </div>
            }
          >
            <FeedWithSidePanel 
              refreshTrigger={refreshTrigger} 
              onAuthClick={() => setShowAuthModal(true)}
            />
          </Suspense>
        </ErrorBoundary>
      </div>

      {/* Analytics Dashboard - Only accessible when authenticated */}
      {showAnalytics && isAuthenticated && (
        <div className='fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4'>
          <div className='bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden'>
            <div className='flex justify-end items-center p-4 border-b'>
              <button
                onClick={() => setShowAnalytics(false)}
                className='text-gray-400 hover:text-gray-600'
              >
                ✕
              </button>
            </div>
            <div className='overflow-y-auto max-h-[calc(90vh-80px)]'>
              <AnalyticsDashboard />
            </div>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultMode="signin"
      />

      {/* Export Modal - Only accessible when authenticated */}
      {isAuthenticated && (
        <ExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* Footer - Seamlessly connected to side panel */}
      <Footer />
    </div>
  )
}

// Component that uses the side panel
function FeedWithSidePanel({ 
  refreshTrigger, 
  onAuthClick 
}: { 
  refreshTrigger: number
  onAuthClick: () => void
}) {
  const { data, loading, error, refetch, retry, retryCount } = useFetch<{
    entries: JournalEntry[]
  }>('/api/journal', {}, [refreshTrigger])

  const { setEntries } = useJournalStore()
  const entries = data?.entries || []

  // Sync fetched data with journal store for export and analytics
  useEffect(() => {
    if (data?.entries) {
      setEntries(data.entries)
    }
  }, [data?.entries, setEntries])

  return (
    <SidePanel
      entries={entries}
      loading={loading}
      error={error}
      onRetry={retry}
      retryCount={retryCount}
      onRefetch={refetch}
      onAuthClick={onAuthClick}
    />
  )
}
