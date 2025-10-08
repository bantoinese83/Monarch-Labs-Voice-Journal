'use client'

import { useState, Suspense, lazy, useEffect, useRef } from 'react'
import { Recorder } from '@/components/recorder'
import { SidePanel } from '@/components/side-panel'
import { ErrorBoundary } from '@/components/error-boundary'
import { useFetch } from '@/hooks/use-fetch'
import { JournalEntry } from '@/lib/supabase'
import { UserMenu } from '@/components/auth/user-menu'
import { AuthModal } from '@/components/auth/auth-modal'
import { ExportModal } from '@/components/export/export-modal'
import { AnalyticsDashboard } from '@/components/analytics/analytics-dashboard'
import { DailyFeed } from '@/components/daily-feed'
import { Footer } from '@/components/footer'
import { useJournalStore } from '@/stores/journal-store'
import { useAppStore } from '@/stores/app-store'
import { useAuth } from '@/components/auth/auth-provider'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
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

  const handleUploadComplete = (newEntry?: any) => {
    // Add the new entry to the store immediately for instant UI update
    if (newEntry) {
      const { addEntry } = useJournalStore.getState()
      addEntry(newEntry)
    }
    // Also trigger a refresh to ensure we have the latest data
    // Use a small delay to let the immediate update render first
    setTimeout(() => {
      setRefreshTrigger(prev => prev + 1)
    }, 100)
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

      {/* Top left corner controls - Mobile responsive */}
      {isAuthenticated && (
        <div className='absolute top-2 left-2 sm:top-4 sm:left-4 z-10 flex items-center gap-1 sm:gap-2'>
          <button
            onClick={() => setShowAnalytics(!showAnalytics)}
            className='p-1.5 sm:p-2 bg-white/90 hover:bg-white border border-gray-200 rounded-md transition-colors shadow-sm touch-manipulation'
            title={showAnalytics ? 'Hide Analytics' : 'Show Analytics'}
          >
            <BarChart3 className='w-4 h-4 sm:w-5 sm:h-5 text-gray-900' />
          </button>
          <button
            onClick={() => setShowExportModal(true)}
            className='p-1.5 sm:p-2 bg-white/90 hover:bg-white border border-gray-200 rounded-md transition-colors shadow-sm touch-manipulation'
            title='Export Data'
          >
            <Download className='w-4 h-4 sm:w-5 sm:h-5 text-gray-900' />
          </button>
        </div>
      )}

      {/* Top right corner user menu - Mobile responsive */}
      <div className='absolute top-2 right-2 sm:top-4 sm:right-4 z-10'>
        <UserMenu onAuthClick={() => setShowAuthModal(true)} />
      </div>

      {/* Main layout with side panel and footer - Mobile-first responsive design */}
      <div className='flex-1 flex flex-col lg:flex-row min-h-0 h-screen'>
        {/* Main content area - Mobile optimized */}
        <div className='flex-1 flex flex-col justify-center overflow-hidden'>
          <div className='container mx-auto px-3 sm:px-4 py-4 sm:py-8 h-full flex flex-col justify-center'>
            <header className='text-center mb-4 sm:mb-8 flex-shrink-0'>
              <h1 className='text-xl sm:text-3xl lg:text-4xl font-bold text-gray-900 tracking-wider mb-2 sm:mb-4 leading-tight'>
                MONARCH LABS VOICE JOURNAL
              </h1>
              <p className='text-sm sm:text-base lg:text-lg text-gray-600 max-w-2xl mx-auto tracking-wide mb-2 sm:mb-4 leading-relaxed px-2'>
                TRANSFORM YOUR SPOKEN THOUGHTS INTO MEANINGFUL DAILY INSIGHTS
                WITH AI-POWERED INTELLIGENCE
              </p>
            </header>

            {/* Daily Feed - Mobile responsive */}
            {isAuthenticated && entries.length > 0 && (
              <div className='mb-4 sm:mb-8 flex-shrink-0'>
                <DailyFeed entries={entries} />
              </div>
            )}

            <main id='main-content' className='max-w-2xl mx-auto flex-shrink-0 w-full px-2 sm:px-0'>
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

        {/* Side panel for journal entries - Mobile responsive */}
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

      {/* Analytics Dashboard - Matching Export Modal style */}
      {showAnalytics && isAuthenticated && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2 sm:p-4">
          <Card className="w-full max-w-6xl bg-white border border-gray-200 shadow-xl max-h-[95vh] sm:max-h-[90vh] overflow-hidden">
            <div className="flex flex-col h-full">
              {/* Header - Matching Export Modal */}
              <div className="flex items-center justify-between p-3 sm:p-6 border-b border-gray-200 flex-shrink-0">
                <h2 className="text-xl font-semibold text-gray-900">
                  Analytics Dashboard
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAnalytics(false)}
                  className="text-gray-400 hover:text-gray-600 touch-manipulation"
                  aria-label="Close analytics"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </Button>
              </div>

              {/* Content - Matching Export Modal */}
              <div className="flex-1 overflow-y-auto max-h-[calc(95vh-140px)] sm:max-h-[calc(90vh-140px)]">
                <AnalyticsDashboard />
              </div>
            </div>
          </Card>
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

  const { entries, setEntries, refreshEntries } = useJournalStore()
  const prevRefreshTrigger = useRef(0)

  // Sync fetched data with journal store for export and analytics
  useEffect(() => {
    if (data?.entries) {
      setEntries(data.entries)
    }
  }, [data?.entries, setEntries])

  // Force refresh when upload completes
  useEffect(() => {
    if (refreshTrigger > prevRefreshTrigger.current) {
      prevRefreshTrigger.current = refreshTrigger
      // Trigger a fresh fetch to get the latest data
      refetch()
    }
  }, [refreshTrigger, refetch])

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
