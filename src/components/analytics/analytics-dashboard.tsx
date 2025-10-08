'use client'

import { useState, useEffect, useMemo } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useJournalStore } from '@/stores/journal-store'
import { analyticsManager, AnalyticsData } from '@/lib/analytics-manager'
import { advancedAnalyticsManager, AdvancedAnalyticsData } from '@/lib/advanced-analytics-manager'
import { 
  BarChart3, 
  Calendar, 
  Clock, 
  FileText, 
  TrendingUp, 
  Users, 
  Download,
  RefreshCw,
  Lock
} from 'lucide-react'
import { useAuth } from '@/components/auth/auth-provider'

interface AnalyticsDashboardProps {
  className?: string
}

export function AnalyticsDashboard({ className }: AnalyticsDashboardProps) {
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { entries } = useJournalStore()
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [advancedAnalytics, setAdvancedAnalytics] = useState<AdvancedAnalyticsData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year' | 'all'>('month')

  // Generate analytics when entries change
  useEffect(() => {
    if (entries.length > 0) {
      setIsLoading(true)
      setError(null)
      try {
        const data = analyticsManager.generateAnalytics(entries)
        setAnalytics(data)
        
        // Generate advanced analytics
        const advancedData = advancedAnalyticsManager.generateAdvancedAnalytics(entries)
        setAdvancedAnalytics(advancedData)
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to generate analytics'
        setError(errorMessage)
        console.error('Failed to generate analytics:', error)
      } finally {
        setIsLoading(false)
      }
    } else {
      setAnalytics(null)
      setAdvancedAnalytics(null)
      setError(null)
    }
  }, [entries])

  // Filter entries based on selected period
  const filteredEntries = useMemo(() => {
    if (!analytics) {
      return entries
    }

    const now = new Date()
    let startDate: Date

    switch (selectedPeriod) {
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case 'month':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
      case 'year':
        startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000)
        break
      default:
        return entries
    }

    return entries.filter(entry => new Date(entry.created_at) >= startDate)
  }, [entries, selectedPeriod])

  // Regenerate analytics for filtered entries
  useEffect(() => {
    if (filteredEntries.length > 0) {
      setIsLoading(true)
      try {
        const data = analyticsManager.generateAnalytics(filteredEntries)
        setAnalytics(data)
      } catch (error) {
        console.error('Failed to generate filtered analytics:', error)
      } finally {
        setIsLoading(false)
      }
    }
  }, [filteredEntries])

  const handleExportAnalytics = () => {
    if (!analytics) {
      return
    }

    const dataStr = analyticsManager.exportAnalytics(analytics)
    const dataBlob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(dataBlob)
    const link = document.createElement('a')
    link.href = url
    link.download = `analytics-${selectedPeriod}-${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // Show loading state while checking authentication
  if (authLoading) {
    return (
      <div className={`p-6 ${className}`}>
        <Card className="p-8 text-center">
          <div className="animate-pulse">
            <div className="h-6 bg-gray-200 rounded mb-4"></div>
            <div className="h-4 bg-gray-200 rounded mb-2"></div>
            <div className="h-4 bg-gray-200 rounded"></div>
          </div>
        </Card>
      </div>
    )
  }

  // Show authentication required message if not authenticated
  if (!isAuthenticated) {
    return (
      <div className={`p-6 ${className}`}>
        <Card className="p-8 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Authentication Required
          </h3>
          <p className="text-gray-600 mb-6">
            Please sign in to access the Analytics Dashboard and view your journaling insights.
          </p>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-6 ${className}`}>
        <Card className="p-8 text-center">
          <div className="text-red-600 mb-4">
            <h3 className="text-lg font-semibold mb-2">Analytics Error</h3>
            <p className="text-sm">{error}</p>
          </div>
          <Button 
            onClick={() => window.location.reload()} 
            variant="secondary"
            size="sm"
          >
            Retry
          </Button>
        </Card>
      </div>
    )
  }

  if (!analytics) {
    return (
      <div className={`p-6 ${className}`}>
        <Card className="p-8 text-center">
          {isLoading ? (
            <div className="animate-pulse">
              <div className="h-6 bg-gray-200 rounded mb-4"></div>
              <div className="h-4 bg-gray-200 rounded mb-2"></div>
              <div className="h-4 bg-gray-200 rounded"></div>
            </div>
          ) : (
            <div>
              <h3 className="text-lg font-semibold text-gray-600 mb-2">No Data Available</h3>
              <p className="text-sm text-gray-500">Create some journal entries to see analytics</p>
            </div>
          )}
        </Card>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Action Buttons - Moved from header since title is now in modal */}
      <div className="flex items-center justify-end gap-2 p-6 border-b border-gray-200 flex-shrink-0">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportAnalytics}
          disabled={isLoading}
          className="flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Export
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setAnalytics(analyticsManager.generateAnalytics(entries))}
          disabled={isLoading}
          className="flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Content - Matching Export Modal style */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Analytics Summary - Matching Export Modal summary style */}
        <div className="bg-gray-50 p-4 rounded-lg">
          <h3 className="font-medium text-gray-900 mb-2">Analytics Summary</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Total Entries:</span>
              <span className="ml-2 font-medium">{analytics.overview.totalEntries}</span>
            </div>
            <div>
              <span className="text-gray-600">Period:</span>
              <span className="ml-2 font-medium capitalize">{selectedPeriod}</span>
            </div>
            <div>
              <span className="text-gray-600">Total Audio Time:</span>
              <span className="ml-2 font-medium">{Math.round(analytics.overview.totalAudioTime / 60)}m</span>
            </div>
            <div>
              <span className="text-gray-600">Success Rate:</span>
              <span className="ml-2 font-medium">{analytics.performance.successRate.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        {/* Period Selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Time Period
          </label>
          <div className="flex gap-2">
            {(['week', 'month', 'year', 'all'] as const).map((period) => (
              <Button
                key={period}
                variant={selectedPeriod === period ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setSelectedPeriod(period)}
                disabled={isLoading}
                className="touch-manipulation"
              >
                {period.charAt(0).toUpperCase() + period.slice(1)}
              </Button>
            ))}
          </div>
        </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <FileText className="w-8 h-8 text-blue-500" />
            <div>
              <p className="text-sm text-gray-600">Total Entries</p>
              <p className="text-2xl font-bold text-gray-900">{analytics.overview.totalEntries}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Clock className="w-8 h-8 text-green-500" />
            <div>
              <p className="text-sm text-gray-600">Total Audio Time</p>
              <p className="text-2xl font-bold text-gray-900">
                {Math.round(analytics.overview.totalAudioTime / 60)}m
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-purple-500" />
            <div>
              <p className="text-sm text-gray-600">Avg Entry Length</p>
              <p className="text-2xl font-bold text-gray-900">
                {Math.round(analytics.overview.averageEntryLength)} chars
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <TrendingUp className="w-8 h-8 text-orange-500" />
            <div>
              <p className="text-sm text-gray-600">This Week</p>
              <p className="text-2xl font-bold text-gray-900">{analytics.overview.entriesThisWeek}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Writing Patterns */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Writing Patterns</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Morning (6-12)</span>
              <span className="font-medium">{analytics.insights.writingPatterns.morningEntries}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Afternoon (12-17)</span>
              <span className="font-medium">{analytics.insights.writingPatterns.afternoonEntries}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Evening (17-22)</span>
              <span className="font-medium">{analytics.insights.writingPatterns.eveningEntries}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Night (22-6)</span>
              <span className="font-medium">{analytics.insights.writingPatterns.nightEntries}</span>
            </div>
          </div>
        </Card>

        {/* Activity Insights */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Activity Insights</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Most Active Day</span>
              <span className="font-medium">{analytics.insights.mostActiveDay}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Most Active Hour</span>
              <span className="font-medium">{analytics.insights.mostActiveHour}:00</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Total Words</span>
              <span className="font-medium">{analytics.insights.totalWords.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Avg Words/Entry</span>
              <span className="font-medium">{Math.round(analytics.insights.averageWordsPerEntry)}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Common Topics */}
      {analytics.insights.commonTopics.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Common Topics</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {analytics.insights.commonTopics.slice(0, 10).map((topic, index) => (
              <div key={topic.topic} className="text-center">
                <div className="text-2xl font-bold text-gray-900">{topic.count}</div>
                <div className="text-sm text-gray-600 capitalize">{topic.topic}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Performance Metrics */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {analytics.performance.successRate.toFixed(1)}%
            </div>
            <div className="text-sm text-gray-600">Success Rate</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {Math.round(analytics.performance.storageUsage.totalSize / 1024 / 1024)} MB
            </div>
            <div className="text-sm text-gray-600">Storage Used</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {Math.round(analytics.performance.storageUsage.averageSize / 1024)} KB
            </div>
            <div className="text-sm text-gray-600">Avg File Size</div>
          </div>
        </div>
      </Card>

      {/* Advanced Analytics - Tag Analysis */}
      {advancedAnalytics && (
        <>
          {/* Tag Analytics */}
          <Card className="p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Tag Analysis</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Mood Tags */}
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Mood Patterns</h4>
                <div className="space-y-2">
                  {advancedAnalytics.tagAnalytics.moodTags.slice(0, 5).map((tag, index) => (
                    <div key={index} className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">#{tag.tag}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-blue-500 h-2 rounded-full" 
                            style={{ width: `${tag.percentage}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-gray-500 w-8">{tag.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gratitude Tags */}
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Gratitude Themes</h4>
                <div className="space-y-2">
                  {advancedAnalytics.tagAnalytics.gratitudeTags.slice(0, 5).map((tag, index) => (
                    <div key={index} className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">#{tag.tag}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-green-500 h-2 rounded-full" 
                            style={{ width: `${tag.percentage}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-gray-500 w-8">{tag.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Goal Tags */}
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Goals & Aspirations</h4>
                <div className="space-y-2">
                  {advancedAnalytics.tagAnalytics.goalTags.slice(0, 5).map((tag, index) => (
                    <div key={index} className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">#{tag.tag}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-purple-500 h-2 rounded-full" 
                            style={{ width: `${tag.percentage}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-gray-500 w-8">{tag.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Theme Tags */}
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Life Themes</h4>
                <div className="space-y-2">
                  {advancedAnalytics.tagAnalytics.themeTags.slice(0, 5).map((tag, index) => (
                    <div key={index} className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">#{tag.tag}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-gray-500 h-2 rounded-full" 
                            style={{ width: `${tag.percentage}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-gray-500 w-8">{tag.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Mood Trends */}
          <Card className="p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Mood Trends</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-2">
                  {advancedAnalytics.overview.averageMoodScore.toFixed(1)}
                </div>
                <div className="text-sm text-gray-600">Average Mood Score</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-2">
                  {(advancedAnalytics.overview.sentimentDistribution.positive * 100).toFixed(0)}%
                </div>
                <div className="text-sm text-gray-600">Positive Entries</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">
                  {advancedAnalytics.insights.gratitudeFrequency.toFixed(0)}%
                </div>
                <div className="text-sm text-gray-600">Gratitude Frequency</div>
              </div>
            </div>
          </Card>

          {/* Personal Insights */}
          <Card className="p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Personal Insights</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Writing Patterns</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Morning (6-12)</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.writingPatterns.morningEntries}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Afternoon (12-17)</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.writingPatterns.afternoonEntries}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Evening (17-22)</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.writingPatterns.eveningEntries}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Night (22-6)</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.writingPatterns.nightEntries}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Activity Insights</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Most Active Day</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.mostActiveDay}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Most Active Hour</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.mostActiveHour}:00
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Total Words</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.totalWords.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Avg Words/Entry</span>
                    <span className="text-sm font-medium text-gray-900">
                      {advancedAnalytics.insights.averageWordsPerEntry.toFixed(0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Recommendations */}
          <Card className="p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Personalized Recommendations</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Mood & Wellbeing</h4>
                <div className="space-y-2">
                  {advancedAnalytics.recommendations.moodImprovement.map((rec, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="text-blue-500 mt-1">💡</span>
                      <span className="text-sm text-gray-600">{rec}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Goals & Growth</h4>
                <div className="space-y-2">
                  {advancedAnalytics.recommendations.goalAchievement.map((rec, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="text-purple-500 mt-1">🎯</span>
                      <span className="text-sm text-gray-600">{rec}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Writing Habits</h4>
                <div className="space-y-2">
                  {advancedAnalytics.recommendations.writingHabits.map((rec, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="text-green-500 mt-1">✍️</span>
                      <span className="text-sm text-gray-600">{rec}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-3">Personal Development</h4>
                <div className="space-y-2">
                  {advancedAnalytics.recommendations.personalGrowth.map((rec, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="text-orange-500 mt-1">🌱</span>
                      <span className="text-sm text-gray-600">{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </>
      )}
      </div>

      {/* Footer - Matching Export Modal style */}
      <div className="flex items-center justify-between p-6 border-t border-gray-200 flex-shrink-0">
        <div className="text-sm text-gray-500">
          {analytics.overview.totalEntries} entries analyzed for {selectedPeriod} period
        </div>
        <div className="flex gap-3">
          <Button
            variant="ghost"
            onClick={() => window.location.reload()}
            disabled={isLoading}
          >
            Refresh Data
          </Button>
          <Button
            onClick={handleExportAnalytics}
            disabled={isLoading || !analytics}
            className="flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Export Analytics
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
