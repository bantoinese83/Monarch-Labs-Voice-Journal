import React, { ReactElement } from 'react'
import { render, RenderOptions } from '@testing-library/react'
import { JournalEntry } from '@/lib/supabase'

// Mock data factories
export const createMockJournalEntry = (
  overrides: Partial<JournalEntry> = {}
): JournalEntry => ({
  id: 'test-id-1',
  created_at: '2024-01-15T10:30:00Z',
  audio_url: 'https://example.com/audio.webm',
  transcript: 'This is a test transcript of my voice journal entry.',
  summary: [
    'Feeling grateful for the beautiful weather today',
    'Excited about the new project at work',
    'Need to remember to call mom this weekend',
  ],
  user_id: 'anonymous',
  ...overrides,
})

export const createMockJournalEntries = (count: number): JournalEntry[] => {
  return Array.from({ length: count }, (_, index) =>
    createMockJournalEntry({
      id: `test-id-${index + 1}`,
      created_at: new Date(
        Date.now() - index * 24 * 60 * 60 * 1000
      ).toISOString(),
      transcript: `Test transcript ${index + 1}`,
      summary: [`Summary point ${index + 1}`, `Another point ${index + 1}`],
    })
  )
}

// Mock API responses
export const mockApiResponses = {
  success: {
    entries: createMockJournalEntries(3),
  },
  empty: {
    entries: [],
  },
  error: {
    error: 'Failed to fetch entries',
  },
}

// Custom render function with providers
const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>
}

const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) => render(ui, { wrapper: AllTheProviders, ...options })

// Re-export everything
export * from '@testing-library/react'
export { customRender as render }

// Test helpers
export const waitForLoadingToFinish = () => {
  return new Promise(resolve => setTimeout(resolve, 100))
}

export const mockFetch = (response: any, status = 200) => {
  ;(global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(response),
  })
}

export const mockFetchError = (error: string) => {
  ;(global.fetch as jest.Mock).mockRejectedValueOnce(new Error(error))
}

export const mockGetUserMedia = (shouldReject = false) => {
  if (shouldReject) {
    ;(navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValueOnce(
      new Error('Permission denied')
    )
  } else {
    ;(navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValueOnce({
      getTracks: () => [
        {
          stop: jest.fn(),
          kind: 'audio',
        },
      ],
    })
  }
}

// Test suite for test utilities
describe('Test Utilities', () => {
  it('should create mock journal entry', () => {
    const entry = createMockJournalEntry()
    expect(entry).toHaveProperty('id')
    expect(entry).toHaveProperty('transcript')
    expect(entry).toHaveProperty('summary')
  })

  it('should create multiple mock journal entries', () => {
    const entries = createMockJournalEntries(3)
    expect(entries).toHaveLength(3)
    expect(entries[0].id).toBe('test-id-1')
    expect(entries[1].id).toBe('test-id-2')
  })
})
