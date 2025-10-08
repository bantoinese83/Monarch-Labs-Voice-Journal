import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { DailyFeed } from '@/components/daily-feed'
import { JournalEntry } from '@/lib/supabase'
import { AuthProvider } from '@/components/auth/auth-provider'

const mockEntries: JournalEntry[] = [
  {
    id: '2',
    created_at: '2023-01-02T14:30:00Z',
    audio_url: 'http://example.com/audio2.mp3',
    transcript: 'I need to focus on my work-life balance. Feeling a bit stressed.',
    summary: ['Stressed about work', 'Need better balance'],
    user_id: 'test-user-id',
    mood_tags: ['stressed'],
    gratitude_tags: [],
    goal_tags: ['work-life-balance'],
    theme_tags: ['work', 'wellbeing'],
    overall_sentiment: 'negative',
  },
  {
    id: '1',
    created_at: '2023-01-01T10:00:00Z',
    audio_url: 'http://example.com/audio1.mp3',
    transcript: 'I had a wonderful day today. I feel happy and grateful.',
    summary: ['Felt happy and grateful', 'Enjoyed the day'],
    user_id: 'test-user-id',
    mood_tags: ['happy'],
    gratitude_tags: ['family-support'],
    goal_tags: [],
    theme_tags: ['personal-growth'],
    overall_sentiment: 'positive',
  },
]

// Mock the auth store
jest.mock('@/stores/auth-store', () => ({
  useAuthStore: () => ({
    user: { id: 'test-user-id', email: 'test@example.com' },
    isLoading: false,
    isAuthenticated: true,
    error: null,
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    updateUser: jest.fn(),
    clearError: jest.fn(),
    refreshUser: jest.fn(),
    setUnauthenticated: jest.fn(),
  }),
}))

// Mock the cross-tab sync hook
jest.mock('@/hooks/use-cross-tab-sync', () => ({
  useCrossTabSync: () => {},
}))

// Test wrapper component
const TestWrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
)

describe('DailyFeed Component', () => {
  beforeEach(() => {
    // Mock Date.now() to return a fixed date
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2023-01-03T12:00:00Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('should render daily feed with entries', () => {
    render(
      <TestWrapper>
        <DailyFeed entries={mockEntries} />
      </TestWrapper>
    )
    
    expect(screen.getByText('Daily Feed')).toBeInTheDocument()
    expect(screen.getByText('2 recent entries')).toBeInTheDocument()
    expect(screen.getByText('Stressed about work')).toBeInTheDocument()
  })

  it('should show no entries message when empty', () => {
    render(
      <TestWrapper>
        <DailyFeed entries={[]} />
      </TestWrapper>
    )
    
    expect(screen.getByText('No recent entries to display')).toBeInTheDocument()
    expect(screen.getByText('Start recording to see your daily feed')).toBeInTheDocument()
  })

  it('should display entry details correctly', () => {
    render(
      <TestWrapper>
        <DailyFeed entries={mockEntries} />
      </TestWrapper>
    )
    
    // Check first entry details (most recent)
    expect(screen.getByText(/Today/)).toBeInTheDocument()
    expect(screen.getByText('negative')).toBeInTheDocument()
    expect(screen.getByText('stressed')).toBeInTheDocument()
    expect(screen.getByText('work-life-balance')).toBeInTheDocument()
  })

  it('should handle navigation between entries', () => {
    render(
      <TestWrapper>
        <DailyFeed entries={mockEntries} />
      </TestWrapper>
    )
    
    // Check navigation dots (2 dots + 2 navigation buttons = 4 total)
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(4) // 2 dots + Previous + Next buttons
    
    // Click next button (the last button in the array)
    const nextButton = buttons[buttons.length - 1]
    fireEvent.click(nextButton)
    
    // Should show second entry
    expect(screen.getByText('Felt happy and grateful')).toBeInTheDocument()
  })

  it('should pause on hover', async () => {
    render(
      <TestWrapper>
        <DailyFeed entries={mockEntries} />
      </TestWrapper>
    )
    
    const feedContainer = screen.getByText('Daily Feed').closest('div')
    
    // Hover to pause
    fireEvent.mouseEnter(feedContainer!)
    
    // Advance time to check if auto-scroll is paused
    jest.advanceTimersByTime(5000)
    
    // Should still be on first entry
    expect(screen.getByText('Stressed about work')).toBeInTheDocument()
    
    // Leave hover to resume
    fireEvent.mouseLeave(feedContainer!)
  })

  it('should filter entries to show only recent ones', () => {
    const oldEntries: JournalEntry[] = [
      {
        ...mockEntries[0],
        created_at: '2022-01-01T10:00:00Z', // Very old entry
      }
    ]
    
    render(
      <TestWrapper>
        <DailyFeed entries={oldEntries} />
      </TestWrapper>
    )
    
    expect(screen.getByText('No recent entries to display')).toBeInTheDocument()
  })

  it('should display progress bar', () => {
    render(
      <TestWrapper>
        <DailyFeed entries={mockEntries} />
      </TestWrapper>
    )
    
    const progressBar = screen.getByRole('progressbar', { hidden: true })
    expect(progressBar).toBeInTheDocument()
  })

  it('should handle single entry correctly', () => {
    render(
      <TestWrapper>
        <DailyFeed entries={[mockEntries[0]]} />
      </TestWrapper>
    )
    
    expect(screen.getByText('1 recent entry')).toBeInTheDocument()
    expect(screen.getByText('1 of 1')).toBeInTheDocument()
  })
})
