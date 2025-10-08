import { JournalEntry } from './supabase'
import { errorLogger, ErrorType, ErrorSeverity } from './error-logger'

export interface AnalyticsData {
  overview: {
    totalEntries: number
    totalAudioTime: number
    totalTranscriptLength: number
    averageEntryLength: number
    entriesThisWeek: number
    entriesThisMonth: number
    longestEntry: JournalEntry | null
    shortestEntry: JournalEntry | null
  }
  trends: {
    dailyEntries: { date: string; count: number }[]
    weeklyEntries: { week: string; count: number }[]
    monthlyEntries: { month: string; count: number }[]
    averageEntryLengthOverTime: { date: string; length: number }[]
  }
  insights: {
    mostActiveDay: string
    mostActiveHour: number
    averageWordsPerEntry: number
    totalWords: number
    sentimentTrend: 'positive' | 'negative' | 'neutral'
    commonTopics: { topic: string; count: number }[]
    writingPatterns: {
      morningEntries: number
      afternoonEntries: number
      eveningEntries: number
      nightEntries: number
    }
  }
  performance: {
    averageProcessingTime: number
    successRate: number
    errorRate: number
    storageUsage: {
      totalSize: number
      averageSize: number
      largestFile: number
    }
  }
}

export interface AnalyticsFilters {
  dateRange?: {
    start: Date
    end: Date
  }
  includeDeleted?: boolean
  groupBy?: 'day' | 'week' | 'month'
}

class AnalyticsManager {
  private static instance: AnalyticsManager

  private constructor() {}

  public static getInstance(): AnalyticsManager {
    if (!AnalyticsManager.instance) {
      AnalyticsManager.instance = new AnalyticsManager()
    }
    return AnalyticsManager.instance
  }

  // Generate comprehensive analytics
  public generateAnalytics(entries: JournalEntry[], filters?: AnalyticsFilters): AnalyticsData {
    try {
      const filteredEntries = this.filterEntries(entries, filters)
      
      return {
        overview: this.generateOverview(filteredEntries),
        trends: this.generateTrends(filteredEntries, filters?.groupBy || 'day'),
        insights: this.generateInsights(filteredEntries),
        performance: this.generatePerformance(filteredEntries),
      }
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.UNKNOWN,
          ErrorSeverity.MEDIUM,
          { code: 'GENERATE_ANALYTICS_FAILED' }
        )
      )
      throw error
    }
  }

  // Filter entries based on criteria
  private filterEntries(entries: JournalEntry[], filters?: AnalyticsFilters): JournalEntry[] {
    let filtered = [...entries]

    if (filters?.dateRange) {
      filtered = filtered.filter(entry => {
        const entryDate = new Date(entry.created_at)
        return entryDate >= filters.dateRange!.start && entryDate <= filters.dateRange!.end
      })
    }

    if (!filters?.includeDeleted) {
      filtered = filtered.filter(entry => entry.processing_status !== 'deleted')
    }

    return filtered
  }

  // Generate overview statistics
  private generateOverview(entries: JournalEntry[]): AnalyticsData['overview'] {
    const now = new Date()
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    const totalAudioTime = entries.reduce((sum, entry) => sum + (entry.audio_duration || 0), 0)
    const totalTranscriptLength = entries.reduce((sum, entry) => sum + entry.transcript.length, 0)
    const averageEntryLength = entries.length > 0 ? totalTranscriptLength / entries.length : 0

    const entriesThisWeek = entries.filter(entry => new Date(entry.created_at) >= oneWeekAgo).length
    const entriesThisMonth = entries.filter(entry => new Date(entry.created_at) >= oneMonthAgo).length

    const sortedByLength = [...entries].sort((a, b) => b.transcript.length - a.transcript.length)
    const longestEntry = sortedByLength[0] || null
    const shortestEntry = sortedByLength[sortedByLength.length - 1] || null

    return {
      totalEntries: entries.length,
      totalAudioTime,
      totalTranscriptLength,
      averageEntryLength,
      entriesThisWeek,
      entriesThisMonth,
      longestEntry,
      shortestEntry,
    }
  }

  // Generate trend data
  private generateTrends(entries: JournalEntry[], groupBy: 'day' | 'week' | 'month'): AnalyticsData['trends'] {
    const dailyEntries = this.groupEntriesByDay(entries)
    const weeklyEntries = this.groupEntriesByWeek(entries)
    const monthlyEntries = this.groupEntriesByMonth(entries)
    const averageEntryLengthOverTime = this.calculateAverageLengthOverTime(entries, groupBy)

    return {
      dailyEntries,
      weeklyEntries,
      monthlyEntries,
      averageEntryLengthOverTime,
    }
  }

  // Generate insights
  private generateInsights(entries: JournalEntry[]): AnalyticsData['insights'] {
    const mostActiveDay = this.findMostActiveDay(entries)
    const mostActiveHour = this.findMostActiveHour(entries)
    const wordStats = this.calculateWordStats(entries)
    const sentimentTrend = this.analyzeSentimentTrend(entries)
    const commonTopics = this.extractCommonTopics(entries)
    const writingPatterns = this.analyzeWritingPatterns(entries)

    return {
      mostActiveDay,
      mostActiveHour,
      averageWordsPerEntry: wordStats.average,
      totalWords: wordStats.total,
      sentimentTrend,
      commonTopics,
      writingPatterns,
    }
  }

  // Generate performance metrics
  private generatePerformance(entries: JournalEntry[]): AnalyticsData['performance'] {
    const totalSize = entries.reduce((sum, entry) => sum + (entry.audio_size || 0), 0)
    const averageSize = entries.length > 0 ? totalSize / entries.length : 0
    const largestFile = Math.max(...entries.map(entry => entry.audio_size || 0), 0)

    const completedEntries = entries.filter(entry => entry.processing_status === 'completed').length
    const successRate = entries.length > 0 ? (completedEntries / entries.length) * 100 : 0
    const errorRate = 100 - successRate

    return {
      averageProcessingTime: 0, // Would need to track actual processing times
      successRate,
      errorRate,
      storageUsage: {
        totalSize,
        averageSize,
        largestFile,
      },
    }
  }

  // Group entries by day
  private groupEntriesByDay(entries: JournalEntry[]): { date: string; count: number }[] {
    const groups = new Map<string, number>()

    entries.forEach(entry => {
      const date = new Date(entry.created_at).toISOString().split('T')[0]
      groups.set(date, (groups.get(date) || 0) + 1)
    })

    return Array.from(groups.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date))
  }

  // Group entries by week
  private groupEntriesByWeek(entries: JournalEntry[]): { week: string; count: number }[] {
    const groups = new Map<string, number>()

    entries.forEach(entry => {
      const date = new Date(entry.created_at)
      const weekStart = new Date(date)
      weekStart.setDate(date.getDate() - date.getDay())
      const weekKey = weekStart.toISOString().split('T')[0]
      groups.set(weekKey, (groups.get(weekKey) || 0) + 1)
    })

    return Array.from(groups.entries())
      .map(([week, count]) => ({ week, count }))
      .sort((a, b) => a.week.localeCompare(b.week))
  }

  // Group entries by month
  private groupEntriesByMonth(entries: JournalEntry[]): { month: string; count: number }[] {
    const groups = new Map<string, number>()

    entries.forEach(entry => {
      const date = new Date(entry.created_at)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      groups.set(monthKey, (groups.get(monthKey) || 0) + 1)
    })

    return Array.from(groups.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month))
  }

  // Calculate average entry length over time
  private calculateAverageLengthOverTime(entries: JournalEntry[], groupBy: string): { date: string; length: number }[] {
    const groups = new Map<string, { total: number; count: number }>()

    entries.forEach(entry => {
      const date = new Date(entry.created_at)
      let key: string

      if (groupBy === 'day') {
        key = date.toISOString().split('T')[0]
      } else if (groupBy === 'week') {
        const weekStart = new Date(date)
        weekStart.setDate(date.getDate() - date.getDay())
        key = weekStart.toISOString().split('T')[0]
      } else {
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      }

      const existing = groups.get(key) || { total: 0, count: 0 }
      groups.set(key, {
        total: existing.total + entry.transcript.length,
        count: existing.count + 1,
      })
    })

    return Array.from(groups.entries())
      .map(([date, data]) => ({ date, length: data.total / data.count }))
      .sort((a, b) => a.date.localeCompare(b.date))
  }

  // Find most active day of the week
  private findMostActiveDay(entries: JournalEntry[]): string {
    const dayCounts = new Map<string, number>()
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

    entries.forEach(entry => {
      const day = days[new Date(entry.created_at).getDay()]
      dayCounts.set(day, (dayCounts.get(day) || 0) + 1)
    })

    let maxCount = 0
    let mostActiveDay = 'Monday'

    for (const [day, count] of dayCounts.entries()) {
      if (count > maxCount) {
        maxCount = count
        mostActiveDay = day
      }
    }

    return mostActiveDay
  }

  // Find most active hour
  private findMostActiveHour(entries: JournalEntry[]): number {
    const hourCounts = new Map<number, number>()

    entries.forEach(entry => {
      const hour = new Date(entry.created_at).getHours()
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1)
    })

    let maxCount = 0
    let mostActiveHour = 12

    for (const [hour, count] of hourCounts.entries()) {
      if (count > maxCount) {
        maxCount = count
        mostActiveHour = hour
      }
    }

    return mostActiveHour
  }

  // Calculate word statistics
  private calculateWordStats(entries: JournalEntry[]): { total: number; average: number } {
    const totalWords = entries.reduce((sum, entry) => {
      return sum + entry.transcript.split(/\s+/).filter(word => word.length > 0).length
    }, 0)

    return {
      total: totalWords,
      average: entries.length > 0 ? totalWords / entries.length : 0,
    }
  }

  // Analyze sentiment trend (simplified)
  private analyzeSentimentTrend(entries: JournalEntry[]): 'positive' | 'negative' | 'neutral' {
    // This is a simplified sentiment analysis
    // In a real implementation, you would use a proper sentiment analysis library
    const positiveWords = ['happy', 'great', 'amazing', 'wonderful', 'excellent', 'good', 'love', 'enjoy']
    const negativeWords = ['sad', 'bad', 'terrible', 'awful', 'hate', 'angry', 'frustrated', 'worried']

    let positiveCount = 0
    let negativeCount = 0

    entries.forEach(entry => {
      const text = entry.transcript.toLowerCase()
      positiveWords.forEach(word => {
        if (text.includes(word)) positiveCount++
      })
      negativeWords.forEach(word => {
        if (text.includes(word)) negativeCount++
      })
    })

    if (positiveCount > negativeCount) return 'positive'
    if (negativeCount > positiveCount) return 'negative'
    return 'neutral'
  }

  // Extract common topics (simplified)
  private extractCommonTopics(entries: JournalEntry[]): { topic: string; count: number }[] {
    const topicCounts = new Map<string, number>()
    const commonWords = ['work', 'family', 'friends', 'health', 'exercise', 'food', 'travel', 'music', 'book', 'movie']

    entries.forEach(entry => {
      const text = entry.transcript.toLowerCase()
      commonWords.forEach(word => {
        if (text.includes(word)) {
          topicCounts.set(word, (topicCounts.get(word) || 0) + 1)
        }
      })
    })

    return Array.from(topicCounts.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
  }

  // Analyze writing patterns by time of day
  private analyzeWritingPatterns(entries: JournalEntry[]): {
    morningEntries: number
    afternoonEntries: number
    eveningEntries: number
    nightEntries: number
  } {
    let morningEntries = 0
    let afternoonEntries = 0
    let eveningEntries = 0
    let nightEntries = 0

    entries.forEach(entry => {
      const hour = new Date(entry.created_at).getHours()
      if (hour >= 6 && hour < 12) morningEntries++
      else if (hour >= 12 && hour < 17) afternoonEntries++
      else if (hour >= 17 && hour < 22) eveningEntries++
      else nightEntries++
    })

    return {
      morningEntries,
      afternoonEntries,
      eveningEntries,
      nightEntries,
    }
  }

  // Get analytics for a specific time period
  public getAnalyticsForPeriod(
    entries: JournalEntry[],
    startDate: Date,
    endDate: Date
  ): AnalyticsData {
    return this.generateAnalytics(entries, {
      dateRange: { start: startDate, end: endDate },
    })
  }

  // Export analytics data
  public exportAnalytics(analytics: AnalyticsData): string {
    return JSON.stringify(analytics, null, 2)
  }
}

// Export singleton instance
export const analyticsManager = AnalyticsManager.getInstance()
