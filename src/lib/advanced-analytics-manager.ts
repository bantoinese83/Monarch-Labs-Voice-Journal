import { JournalEntry } from './supabase'
import { logger } from './logger'

export interface AdvancedAnalyticsData {
  overview: {
    totalEntries: number
    totalAudioTime: number
    averageEntryLength: number
    entriesThisWeek: number
    entriesThisMonth: number
    averageMoodScore: number
    sentimentDistribution: {
      positive: number
      negative: number
      neutral: number
      mixed: number
    }
  }
  tagAnalytics: {
    moodTags: TagFrequency[]
    gratitudeTags: TagFrequency[]
    goalTags: TagFrequency[]
    themeTags: TagFrequency[]
    mostCommonTags: TagFrequency[]
  }
  moodTrends: {
    dailyMoodScores: { date: string; score: number; sentiment: string }[]
    weeklyAverages: { week: string; averageScore: number; trend: 'up' | 'down' | 'stable' }[]
    monthlyAverages: { month: string; averageScore: number; trend: 'up' | 'down' | 'stable' }[]
  }
  insights: {
    topMoodPatterns: string[]
    gratitudeFrequency: number
    goalProgress: string[]
    emotionalGrowth: string[]
    writingPatterns: {
      morningEntries: number
      afternoonEntries: number
      eveningEntries: number
      nightEntries: number
    }
    mostActiveDay: string
    mostActiveHour: number
    totalWords: number
    averageWordsPerEntry: number
  }
  performance: {
    successRate: number
    storageUsage: {
      totalSize: number
      averageSize: number
      largestEntry: number
      smallestEntry: number
    }
    processingTime: {
      averageTranscriptionTime: number
      averageSummaryTime: number
      averageTaggingTime: number
    }
  }
  recommendations: {
    moodImprovement: string[]
    goalAchievement: string[]
    writingHabits: string[]
    personalGrowth: string[]
  }
}

export interface TagFrequency {
  tag: string
  count: number
  percentage: number
  trend: 'up' | 'down' | 'stable'
}

export class AdvancedAnalyticsManager {
  generateAdvancedAnalytics(entries: JournalEntry[]): AdvancedAnalyticsData {
    if (entries.length === 0) {
      return this.getEmptyAnalytics()
    }

    try {
      logger.logDebug('Generating advanced analytics', {
        entriesCount: entries.length,
      })

      const overview = this.calculateOverview(entries)
      const tagAnalytics = this.calculateTagAnalytics(entries)
      const moodTrends = this.calculateMoodTrends(entries)
      const insights = this.calculateInsights(entries)
      const performance = this.calculatePerformance(entries)
      const recommendations = this.generateRecommendations(entries, insights)

      const analytics: AdvancedAnalyticsData = {
        overview,
        tagAnalytics,
        moodTrends,
        insights,
        performance,
        recommendations,
      }

      logger.logDebug('Advanced analytics generated successfully', {
        totalEntries: overview.totalEntries,
        averageMoodScore: overview.averageMoodScore,
        tagCount: tagAnalytics.mostCommonTags.length,
      })

      return analytics
    } catch (error) {
      logger.logError(error as Error, {
        additionalContext: { message: 'Failed to generate advanced analytics' },
      })
      return this.getEmptyAnalytics()
    }
  }

  private calculateOverview(entries: JournalEntry[]) {
    const now = new Date()
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    const entriesThisWeek = entries.filter(
      entry => new Date(entry.created_at) >= oneWeekAgo
    ).length

    const entriesThisMonth = entries.filter(
      entry => new Date(entry.created_at) >= oneMonthAgo
    ).length

    const totalAudioTime = entries.reduce(
      (sum, entry) => sum + (entry.audio_duration || 0),
      0
    )

    const averageEntryLength = entries.reduce(
      (sum, entry) => sum + entry.transcript.length,
      0
    ) / entries.length

    // Calculate mood scores and sentiment distribution
    const moodScores = entries
      .filter(entry => entry.mood_score !== undefined)
      .map(entry => entry.mood_score!)

    const averageMoodScore = moodScores.length > 0
      ? moodScores.reduce((sum, score) => sum + score, 0) / moodScores.length
      : 0

    const sentimentCounts = entries.reduce(
      (acc, entry) => {
        const sentiment = entry.overall_sentiment || 'neutral'
        acc[sentiment] = (acc[sentiment] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    const total = entries.length
    const sentimentDistribution = {
      positive: (sentimentCounts.positive || 0) / total,
      negative: (sentimentCounts.negative || 0) / total,
      neutral: (sentimentCounts.neutral || 0) / total,
      mixed: (sentimentCounts.mixed || 0) / total,
    }

    return {
      totalEntries: entries.length,
      totalAudioTime,
      averageEntryLength,
      entriesThisWeek,
      entriesThisMonth,
      averageMoodScore,
      sentimentDistribution,
    }
  }

  private calculateTagAnalytics(entries: JournalEntry[]) {
    const allMoodTags = entries.flatMap(entry => entry.mood_tags || [])
    const allGratitudeTags = entries.flatMap(entry => entry.gratitude_tags || [])
    const allGoalTags = entries.flatMap(entry => entry.goal_tags || [])
    const allThemeTags = entries.flatMap(entry => entry.theme_tags || [])

    const moodTags = this.calculateTagFrequencies(allMoodTags)
    const gratitudeTags = this.calculateTagFrequencies(allGratitudeTags)
    const goalTags = this.calculateTagFrequencies(allGoalTags)
    const themeTags = this.calculateTagFrequencies(allThemeTags)

    // Combine all tags for most common analysis
    const allTags = [...allMoodTags, ...allGratitudeTags, ...allGoalTags, ...allThemeTags]
    const mostCommonTags = this.calculateTagFrequencies(allTags)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)

    return {
      moodTags,
      gratitudeTags,
      goalTags,
      themeTags,
      mostCommonTags,
    }
  }

  private calculateTagFrequencies(tags: string[]): TagFrequency[] {
    const tagCounts = tags.reduce((acc, tag) => {
      acc[tag] = (acc[tag] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    const total = tags.length
    return Object.entries(tagCounts)
      .map(([tag, count]) => ({
        tag,
        count,
        percentage: (count / total) * 100,
        trend: 'stable' as const, // Could be enhanced with historical data
      }))
      .sort((a, b) => b.count - a.count)
  }

  private calculateMoodTrends(entries: JournalEntry[]) {
    const entriesWithMood = entries
      .filter(entry => entry.mood_score !== undefined)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

    const dailyMoodScores = entriesWithMood.map(entry => ({
      date: new Date(entry.created_at).toISOString().split('T')[0],
      score: entry.mood_score!,
      sentiment: entry.overall_sentiment || 'neutral',
    }))

    // Group by week and month for trend analysis
    const weeklyAverages = this.calculateWeeklyAverages(entriesWithMood)
    const monthlyAverages = this.calculateMonthlyAverages(entriesWithMood)

    return {
      dailyMoodScores,
      weeklyAverages,
      monthlyAverages,
    }
  }

  private calculateWeeklyAverages(entries: JournalEntry[]) {
    const weeklyData = new Map<string, { scores: number[]; count: number }>()

    entries.forEach(entry => {
      const date = new Date(entry.created_at)
      const weekStart = new Date(date)
      weekStart.setDate(date.getDate() - date.getDay())
      const weekKey = weekStart.toISOString().split('T')[0]

      if (!weeklyData.has(weekKey)) {
        weeklyData.set(weekKey, { scores: [], count: 0 })
      }

      const weekData = weeklyData.get(weekKey)!
      weekData.scores.push(entry.mood_score!)
      weekData.count++
    })

    return Array.from(weeklyData.entries())
      .map(([week, data]) => ({
        week,
        averageScore: data.scores.reduce((sum, score) => sum + score, 0) / data.scores.length,
        trend: 'stable' as const, // Could be enhanced with historical comparison
      }))
      .sort((a, b) => a.week.localeCompare(b.week))
  }

  private calculateMonthlyAverages(entries: JournalEntry[]) {
    const monthlyData = new Map<string, { scores: number[]; count: number }>()

    entries.forEach(entry => {
      const date = new Date(entry.created_at)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

      if (!monthlyData.has(monthKey)) {
        monthlyData.set(monthKey, { scores: [], count: 0 })
      }

      const monthData = monthlyData.get(monthKey)!
      monthData.scores.push(entry.mood_score!)
      monthData.count++
    })

    return Array.from(monthlyData.entries())
      .map(([month, data]) => ({
        month,
        averageScore: data.scores.reduce((sum, score) => sum + score, 0) / data.scores.length,
        trend: 'stable' as const, // Could be enhanced with historical comparison
      }))
      .sort((a, b) => a.month.localeCompare(b.month))
  }

  private calculateInsights(entries: JournalEntry[]) {
    const now = new Date()
    const morningEntries = entries.filter(entry => {
      const hour = new Date(entry.created_at).getHours()
      return hour >= 6 && hour < 12
    }).length

    const afternoonEntries = entries.filter(entry => {
      const hour = new Date(entry.created_at).getHours()
      return hour >= 12 && hour < 17
    }).length

    const eveningEntries = entries.filter(entry => {
      const hour = new Date(entry.created_at).getHours()
      return hour >= 17 && hour < 22
    }).length

    const nightEntries = entries.filter(entry => {
      const hour = new Date(entry.created_at).getHours()
      return hour >= 22 || hour < 6
    }).length

    // Find most active day and hour
    const dayCounts = new Map<string, number>()
    const hourCounts = new Map<number, number>()

    entries.forEach(entry => {
      const date = new Date(entry.created_at)
      const day = date.toLocaleDateString('en-US', { weekday: 'long' })
      const hour = date.getHours()

      dayCounts.set(day, (dayCounts.get(day) || 0) + 1)
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1)
    })

    const mostActiveDay = Array.from(dayCounts.entries())
      .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Unknown'

    const mostActiveHour = Array.from(hourCounts.entries())
      .sort((a, b) => b[1] - a[1])[0]?.[0] || 12

    const totalWords = entries.reduce(
      (sum, entry) => sum + entry.transcript.split(' ').length,
      0
    )

    const averageWordsPerEntry = totalWords / entries.length

    // Analyze mood patterns
    const moodTags = entries.flatMap(entry => entry.mood_tags || [])
    const topMoodPatterns = this.calculateTagFrequencies(moodTags)
      .slice(0, 5)
      .map(tag => tag.tag)

    // Analyze gratitude frequency
    const gratitudeEntries = entries.filter(entry => 
      (entry.gratitude_tags || []).length > 0
    ).length
    const gratitudeFrequency = (gratitudeEntries / entries.length) * 100

    // Analyze goal progress
    const goalTags = entries.flatMap(entry => entry.goal_tags || [])
    const goalProgress = this.calculateTagFrequencies(goalTags)
      .slice(0, 3)
      .map(tag => tag.tag)

    // Analyze emotional growth
    const personalGrowth = entries.flatMap(entry => entry.personal_growth || [])
    const emotionalGrowth = this.calculateTagFrequencies(personalGrowth)
      .slice(0, 3)
      .map(tag => tag.tag)

    return {
      topMoodPatterns,
      gratitudeFrequency,
      goalProgress,
      emotionalGrowth,
      writingPatterns: {
        morningEntries,
        afternoonEntries,
        eveningEntries,
        nightEntries,
      },
      mostActiveDay,
      mostActiveHour,
      totalWords,
      averageWordsPerEntry,
    }
  }

  private calculatePerformance(entries: JournalEntry[]) {
    const totalSize = entries.reduce((sum, entry) => sum + (entry.audio_size || 0), 0)
    const averageSize = totalSize / entries.length
    const largestEntry = Math.max(...entries.map(entry => entry.audio_size || 0))
    const smallestEntry = Math.min(...entries.map(entry => entry.audio_size || 0))

    // Calculate success rate (entries with successful processing)
    const successfulEntries = entries.filter(entry => 
      entry.processing_status === 'completed'
    ).length
    const successRate = successfulEntries / entries.length

    return {
      successRate,
      storageUsage: {
        totalSize,
        averageSize,
        largestEntry,
        smallestEntry,
      },
      processingTime: {
        averageTranscriptionTime: 0, // Would need to track this
        averageSummaryTime: 0, // Would need to track this
        averageTaggingTime: 0, // Would need to track this
      },
    }
  }

  private generateRecommendations(entries: JournalEntry[], insights: any) {
    const recommendations = {
      moodImprovement: [] as string[],
      goalAchievement: [] as string[],
      writingHabits: [] as string[],
      personalGrowth: [] as string[],
    }

    // Mood improvement recommendations
    if (insights.gratitudeFrequency < 30) {
      recommendations.moodImprovement.push('Try writing about gratitude more often to boost positive mood')
    }
    if (insights.averageMoodScore < 6) {
      recommendations.moodImprovement.push('Consider journaling about positive experiences and achievements')
    }

    // Goal achievement recommendations
    if (insights.goalProgress.length === 0) {
      recommendations.goalAchievement.push('Start setting and tracking specific goals in your journal entries')
    } else {
      recommendations.goalAchievement.push('Continue tracking your goals and celebrate small wins')
    }

    // Writing habits recommendations
    if (insights.writingPatterns.morningEntries < 2) {
      recommendations.writingHabits.push('Try journaling in the morning to start your day with reflection')
    }
    if (insights.totalWords < 1000) {
      recommendations.writingHabits.push('Consider writing longer entries to capture more detailed thoughts')
    }

    // Personal growth recommendations
    if (insights.emotionalGrowth.length === 0) {
      recommendations.personalGrowth.push('Focus on personal development topics in your journal entries')
    } else {
      recommendations.personalGrowth.push('Keep exploring personal growth themes and track your progress')
    }

    return recommendations
  }

  private getEmptyAnalytics(): AdvancedAnalyticsData {
    return {
      overview: {
        totalEntries: 0,
        totalAudioTime: 0,
        averageEntryLength: 0,
        entriesThisWeek: 0,
        entriesThisMonth: 0,
        averageMoodScore: 0,
        sentimentDistribution: {
          positive: 0,
          negative: 0,
          neutral: 0,
          mixed: 0,
        },
      },
      tagAnalytics: {
        moodTags: [],
        gratitudeTags: [],
        goalTags: [],
        themeTags: [],
        mostCommonTags: [],
      },
      moodTrends: {
        dailyMoodScores: [],
        weeklyAverages: [],
        monthlyAverages: [],
      },
      insights: {
        topMoodPatterns: [],
        gratitudeFrequency: 0,
        goalProgress: [],
        emotionalGrowth: [],
        writingPatterns: {
          morningEntries: 0,
          afternoonEntries: 0,
          eveningEntries: 0,
          nightEntries: 0,
        },
        mostActiveDay: 'Unknown',
        mostActiveHour: 12,
        totalWords: 0,
        averageWordsPerEntry: 0,
      },
      performance: {
        successRate: 0,
        storageUsage: {
          totalSize: 0,
          averageSize: 0,
          largestEntry: 0,
          smallestEntry: 0,
        },
        processingTime: {
          averageTranscriptionTime: 0,
          averageSummaryTime: 0,
          averageTaggingTime: 0,
        },
      },
      recommendations: {
        moodImprovement: [],
        goalAchievement: [],
        writingHabits: [],
        personalGrowth: [],
      },
    }
  }

  exportAdvancedAnalytics(analytics: AdvancedAnalyticsData, format: 'json' | 'csv' = 'json') {
    if (format === 'csv') {
      return this.exportToCSV(analytics)
    }
    return this.exportToJSON(analytics)
  }

  private exportToJSON(analytics: AdvancedAnalyticsData) {
    const data = JSON.stringify(analytics, null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const filename = `advanced-analytics-${new Date().toISOString().split('T')[0]}.json`
    return { blob, filename }
  }

  private exportToCSV(analytics: AdvancedAnalyticsData) {
    const csvData = this.convertToCSV(analytics)
    const blob = new Blob([csvData], { type: 'text/csv' })
    const filename = `advanced-analytics-${new Date().toISOString().split('T')[0]}.csv`
    return { blob, filename }
  }

  private convertToCSV(analytics: AdvancedAnalyticsData): string {
    const rows = [
      ['Metric', 'Value'],
      ['Total Entries', analytics.overview.totalEntries.toString()],
      ['Average Mood Score', analytics.overview.averageMoodScore.toFixed(2)],
      ['Entries This Week', analytics.overview.entriesThisWeek.toString()],
      ['Entries This Month', analytics.overview.entriesThisMonth.toString()],
      ['Positive Sentiment %', (analytics.overview.sentimentDistribution.positive * 100).toFixed(1)],
      ['Gratitude Frequency %', analytics.insights.gratitudeFrequency.toFixed(1)],
      ['Most Active Day', analytics.insights.mostActiveDay],
      ['Most Active Hour', analytics.insights.mostActiveHour.toString()],
      ['Total Words', analytics.insights.totalWords.toString()],
      ['Average Words per Entry', analytics.insights.averageWordsPerEntry.toFixed(0)],
    ]

    return rows.map(row => row.join(',')).join('\n')
  }
}

export const advancedAnalyticsManager = new AdvancedAnalyticsManager()
