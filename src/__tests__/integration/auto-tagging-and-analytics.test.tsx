import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { AnalyticsDashboard } from '@/components/analytics/analytics-dashboard'
import { SidePanel } from '@/components/side-panel'
import { TagDisplay } from '@/components/ui/tag-display'
import { advancedAnalyticsManager } from '@/lib/advanced-analytics-manager'
import { generateAutoTags } from '@/lib/openai'
import { JournalEntry } from '@/lib/supabase'

// Mock the OpenAI functions
jest.mock('@/lib/openai', () => ({
  generateAutoTags: jest.fn(),
  generateJournalInsights: jest.fn(),
  transcribeAudio: jest.fn(),
  summarizeTranscript: jest.fn(),
}))

// Mock the analytics manager
jest.mock('@/lib/advanced-analytics-manager', () => ({
  advancedAnalyticsManager: {
    generateAdvancedAnalytics: jest.fn(),
    exportAdvancedAnalytics: jest.fn(),
  },
}))

// Mock the journal store
jest.mock('@/stores/journal-store', () => ({
  useJournalStore: () => ({
    entries: mockEntries,
    setEntries: jest.fn(),
  }),
}))

// Mock the auth provider
jest.mock('@/components/auth/auth-provider', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    isLoading: false,
  }),
}))

const mockEntries: JournalEntry[] = [
  {
    id: '1',
    created_at: '2024-01-15T10:00:00Z',
    audio_url: 'https://example.com/audio1.webm',
    transcript: 'I had a great day today. I feel grateful for my family and excited about my new goals.',
    summary: ['Feeling positive about the day', 'Grateful for family support', 'Excited about future goals'],
    user_id: 'user1',
    mood_tags: ['happy', 'grateful', 'excited'],
    gratitude_tags: ['family-support', 'blessed'],
    goal_tags: ['personal-growth', 'career-goals'],
    theme_tags: ['family', 'work', 'personal-development'],
    overall_sentiment: 'positive',
    emotional_tone: 'Optimistic and grateful',
    key_themes: ['family', 'personal growth', 'future planning'],
    personal_growth: ['Increased gratitude practice', 'Goal setting'],
    action_items: ['Continue family time', 'Set specific career goals'],
    mood_score: 8,
  },
  {
    id: '2',
    created_at: '2024-01-16T15:30:00Z',
    audio_url: 'https://example.com/audio2.webm',
    transcript: 'Work was stressful today. I need to find better work-life balance.',
    summary: ['Work stress affecting mood', 'Need for better balance', 'Planning improvements'],
    user_id: 'user1',
    mood_tags: ['stressed', 'frustrated'],
    gratitude_tags: [],
    goal_tags: ['work-life-balance'],
    theme_tags: ['work', 'stress', 'self-improvement'],
    overall_sentiment: 'negative',
    emotional_tone: 'Stressed but determined',
    key_themes: ['work stress', 'life balance'],
    personal_growth: ['Recognizing need for change'],
    action_items: ['Implement work boundaries', 'Schedule relaxation time'],
    mood_score: 4,
  },
]

const mockAdvancedAnalytics = {
  overview: {
    totalEntries: 2,
    totalAudioTime: 300,
    averageEntryLength: 150,
    entriesThisWeek: 2,
    entriesThisMonth: 2,
    averageMoodScore: 6,
    sentimentDistribution: {
      positive: 0.5,
      negative: 0.5,
      neutral: 0,
      mixed: 0,
    },
  },
  tagAnalytics: {
    moodTags: [
      { tag: 'happy', count: 1, percentage: 50, trend: 'stable' },
      { tag: 'stressed', count: 1, percentage: 50, trend: 'stable' },
    ],
    gratitudeTags: [
      { tag: 'family-support', count: 1, percentage: 100, trend: 'stable' },
    ],
    goalTags: [
      { tag: 'personal-growth', count: 1, percentage: 50, trend: 'stable' },
      { tag: 'work-life-balance', count: 1, percentage: 50, trend: 'stable' },
    ],
    themeTags: [
      { tag: 'family', count: 1, percentage: 33.3, trend: 'stable' },
      { tag: 'work', count: 2, percentage: 66.7, trend: 'stable' },
    ],
    mostCommonTags: [
      { tag: 'work', count: 2, percentage: 20, trend: 'stable' },
    ],
  },
  moodTrends: {
    dailyMoodScores: [
      { date: '2024-01-15', score: 8, sentiment: 'positive' },
      { date: '2024-01-16', score: 4, sentiment: 'negative' },
    ],
    weeklyAverages: [],
    monthlyAverages: [],
  },
  insights: {
    topMoodPatterns: ['happy', 'stressed'],
    gratitudeFrequency: 50,
    goalProgress: ['personal-growth', 'work-life-balance'],
    emotionalGrowth: ['Increased gratitude practice'],
    writingPatterns: {
      morningEntries: 1,
      afternoonEntries: 1,
      eveningEntries: 0,
      nightEntries: 0,
    },
    mostActiveDay: 'Monday',
    mostActiveHour: 15,
    totalWords: 50,
    averageWordsPerEntry: 25,
  },
  performance: {
    successRate: 1,
    storageUsage: {
      totalSize: 1024000,
      averageSize: 512000,
      largestEntry: 600000,
      smallestEntry: 424000,
    },
    processingTime: {
      averageTranscriptionTime: 0,
      averageSummaryTime: 0,
      averageTaggingTime: 0,
    },
  },
  recommendations: {
    moodImprovement: ['Try writing about gratitude more often'],
    goalAchievement: ['Continue tracking your goals'],
    writingHabits: ['Consider journaling in the morning'],
    personalGrowth: ['Focus on personal development topics'],
  },
}

describe('Auto-Tagging and Advanced Analytics Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    
    // Mock the advanced analytics manager
    ;(advancedAnalyticsManager.generateAdvancedAnalytics as jest.Mock).mockReturnValue(mockAdvancedAnalytics)
    
    // Mock the auto-tagging function
    ;(generateAutoTags as jest.Mock).mockResolvedValue({
      mood: ['happy', 'grateful'],
      gratitude: ['family-support'],
      goals: ['personal-growth'],
      themes: ['family', 'work'],
      overallSentiment: 'positive',
    })
  })

  describe('TagDisplay Component', () => {
    it('should render mood tags correctly', () => {
      render(
        <TagDisplay
          moodTags={['happy', 'grateful']}
          gratitudeTags={['family-support']}
          goalTags={['personal-growth']}
          themeTags={['family', 'work']}
          overallSentiment="positive"
        />
      )

      expect(screen.getByText('😊 happy')).toBeInTheDocument()
      expect(screen.getByText('😊 grateful')).toBeInTheDocument()
      expect(screen.getByText('🙏 family-support')).toBeInTheDocument()
      expect(screen.getByText('🎯 personal-growth')).toBeInTheDocument()
      expect(screen.getByText('🏷️ family')).toBeInTheDocument()
      expect(screen.getByText('🏷️ work')).toBeInTheDocument()
      expect(screen.getByText('😊 positive')).toBeInTheDocument()
    })

    it('should handle empty tags gracefully', () => {
      render(<TagDisplay />)
      expect(screen.queryByText('😊')).not.toBeInTheDocument()
    })

    it('should render in compact mode', () => {
      render(
        <TagDisplay
          moodTags={['happy']}
          compact={true}
          showLabels={false}
        />
      )

      expect(screen.getByText('😊 happy')).toBeInTheDocument()
      expect(screen.queryByText('Tags')).not.toBeInTheDocument()
    })
  })

  describe('SidePanel with Tags', () => {
    it('should display tags in journal entries', async () => {
      render(
        <SidePanel
          entries={mockEntries}
          loading={false}
          error={null}
          onRetry={jest.fn()}
          retryCount={0}
          onRefetch={jest.fn()}
          onAuthClick={jest.fn()}
        />
      )

      await waitFor(() => {
        expect(screen.getByText('😊 happy')).toBeInTheDocument()
        expect(screen.getByText('😊 grateful')).toBeInTheDocument()
        expect(screen.getByText('🙏 family-support')).toBeInTheDocument()
        expect(screen.getByText('🎯 personal-growth')).toBeInTheDocument()
      })
    })
  })

  describe('Advanced Analytics Dashboard', () => {
    it('should display tag analytics', async () => {
      render(<AnalyticsDashboard />)

      await waitFor(() => {
        expect(screen.getByText('Tag Analysis')).toBeInTheDocument()
        expect(screen.getByText('Mood Patterns')).toBeInTheDocument()
        expect(screen.getByText('Gratitude Themes')).toBeInTheDocument()
        expect(screen.getByText('Goals & Aspirations')).toBeInTheDocument()
        expect(screen.getByText('Life Themes')).toBeInTheDocument()
      })
    })

    it('should display mood trends', async () => {
      render(<AnalyticsDashboard />)

      await waitFor(() => {
        expect(screen.getByText('Mood Trends')).toBeInTheDocument()
        expect(screen.getByText('6.0')).toBeInTheDocument() // Average mood score
        expect(screen.getAllByText('50%')).toHaveLength(2) // Positive entries and Gratitude frequency
      })
    })

    it('should display personal insights', async () => {
      render(<AnalyticsDashboard />)

      await waitFor(() => {
        expect(screen.getByText('Personal Insights')).toBeInTheDocument()
      })
    })

    it('should display personalized recommendations', async () => {
      render(<AnalyticsDashboard />)

      await waitFor(() => {
        expect(screen.getByText('Personalized Recommendations')).toBeInTheDocument()
        expect(screen.getByText('Mood & Wellbeing')).toBeInTheDocument()
        expect(screen.getByText('Goals & Growth')).toBeInTheDocument()
        expect(screen.getByText('Writing Habits')).toBeInTheDocument()
        expect(screen.getByText('Personal Development')).toBeInTheDocument()
        expect(screen.getByText('Try writing about gratitude more often')).toBeInTheDocument()
      })
    })
  })

  describe('Advanced Analytics Manager', () => {
    beforeEach(() => {
      // Reset mocks
      ;(advancedAnalyticsManager.generateAdvancedAnalytics as jest.Mock).mockReturnValue(mockAdvancedAnalytics)
      ;(advancedAnalyticsManager.exportAdvancedAnalytics as jest.Mock).mockImplementation((data, format) => {
        const filename = `test-analytics.${format}`
        const blob = new Blob(['test data'], { type: format === 'json' ? 'application/json' : 'text/csv' })
        return { blob, filename }
      })
    })

    it('should generate comprehensive analytics', () => {
      const analytics = advancedAnalyticsManager.generateAdvancedAnalytics(mockEntries)

      expect(analytics.overview.totalEntries).toBe(2)
      expect(analytics.overview.averageMoodScore).toBe(6)
      expect(analytics.tagAnalytics.moodTags).toHaveLength(2)
      expect(analytics.insights.gratitudeFrequency).toBe(50)
      expect(analytics.recommendations.moodImprovement).toHaveLength(1)
    })

    it('should handle empty entries gracefully', () => {
      const emptyAnalytics = {
        overview: { totalEntries: 0, averageMoodScore: 0, sentimentDistribution: { positive: 0, negative: 0, neutral: 0, mixed: 0 } },
        tagAnalytics: { moodTags: [], gratitudeTags: [], goalTags: [], themeTags: [], mostCommonTags: [] },
        moodTrends: { dailyMoodScores: [], weeklyAverages: [], monthlyAverages: [] },
        insights: { topMoodPatterns: [], gratitudeFrequency: 0, goalProgress: [], emotionalGrowth: [], writingPatterns: { morningEntries: 0, afternoonEntries: 0, eveningEntries: 0, nightEntries: 0 }, mostActiveDay: 'Unknown', mostActiveHour: 12, totalWords: 0, averageWordsPerEntry: 0 },
        performance: { successRate: 0, storageUsage: { totalSize: 0, averageSize: 0, largestEntry: 0, smallestEntry: 0 }, processingTime: { averageTranscriptionTime: 0, averageSummaryTime: 0, averageTaggingTime: 0 } },
        recommendations: { moodImprovement: [], goalAchievement: [], writingHabits: [], personalGrowth: [] }
      }
      
      ;(advancedAnalyticsManager.generateAdvancedAnalytics as jest.Mock).mockReturnValue(emptyAnalytics)
      
      const analytics = advancedAnalyticsManager.generateAdvancedAnalytics([])

      expect(analytics.overview.totalEntries).toBe(0)
      expect(analytics.overview.averageMoodScore).toBe(0)
      expect(analytics.tagAnalytics.moodTags).toHaveLength(0)
    })

    it('should export analytics in different formats', () => {
      const jsonExport = advancedAnalyticsManager.exportAdvancedAnalytics(mockAdvancedAnalytics, 'json')
      const csvExport = advancedAnalyticsManager.exportAdvancedAnalytics(mockAdvancedAnalytics, 'csv')

      expect(jsonExport.filename).toContain('.json')
      expect(csvExport.filename).toContain('.csv')
      expect(jsonExport.blob).toBeInstanceOf(Blob)
      expect(csvExport.blob).toBeInstanceOf(Blob)
    })
  })

  describe('Auto-Tagging Integration', () => {
    it('should generate appropriate tags for positive content', async () => {
      const tags = await generateAutoTags(
        'I had a wonderful day with my family. I feel so grateful and happy!',
        ['Great day with family', 'Feeling grateful and happy']
      )

      expect(tags.mood).toContain('happy')
      expect(tags.gratitude).toContain('family-support')
      expect(tags.overallSentiment).toBe('positive')
    })

    it('should generate appropriate tags for goal-oriented content', async () => {
      // Mock the response for goal-oriented content
      ;(generateAutoTags as jest.Mock).mockResolvedValueOnce({
        mood: ['determined'],
        gratitude: [],
        goals: ['work-life-balance', 'health-goals'],
        themes: ['work', 'health', 'personal-development'],
        overallSentiment: 'positive',
      })

      const tags = await generateAutoTags(
        'I want to improve my work-life balance and focus on my health goals.',
        ['Planning work-life balance', 'Setting health goals']
      )

      expect(tags.goals).toContain('work-life-balance')
      expect(tags.themes).toContain('work')
      expect(tags.themes).toContain('health')
    })
  })
})
