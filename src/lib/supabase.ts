import { createClient } from '@supabase/supabase-js'
import { env } from './env'
import { logger } from './logger'

export const supabase = createClient(
  env?.NEXT_PUBLIC_SUPABASE_URL || '',
  env?.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  {
    auth: {
      persistSession: true, // Enable session persistence
      storage: typeof window !== 'undefined' ? {
        getItem: (key: string) => {
          if (typeof document === 'undefined') return null
          // Try cookies first, then localStorage as fallback
          const cookies = document.cookie.split('; ').reduce((acc, cookie) => {
            const [k, v] = cookie.split('=')
            acc[k] = v
            return acc
          }, {} as Record<string, string>)
          return cookies[key] || localStorage.getItem(key)
        },
        setItem: (key: string, value: string) => {
          if (typeof document === 'undefined') return
          const maxAge = 100 * 365 * 24 * 60 * 60 // 100 years
          // Set both cookie and localStorage for better cross-tab sync
          document.cookie = `${key}=${value}; path=/; max-age=${maxAge}; SameSite=Lax; secure`
          localStorage.setItem(key, value)
        },
        removeItem: (key: string) => {
          if (typeof document === 'undefined') return
          const expires = new Date(0).toUTCString()
          // Remove from both cookie and localStorage
          document.cookie = `${key}=; path=/; expires=${expires}; SameSite=Lax; secure`
          localStorage.removeItem(key)
        }
      } : undefined,
      autoRefreshToken: true,
      detectSessionInUrl: true
    },
    global: {
      headers: {
        'X-Client-Info': 'voice-journal-app',
      },
    },
  }
)

// Test Supabase connection
export async function testSupabaseConnection(): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('journal_entries')
      .select('count')
      .limit(1)
    if (error) {
      logger.logError(error, { additionalContext: { message: 'Supabase connection test failed' } })
      return false
    }
    logger.logInfo('Supabase connection test successful')
    return true
  } catch (error) {
    logger.logError(error as Error, { additionalContext: { message: 'Supabase connection test failed' } })
    return false
  }
}

export type AudioFile = {
  id: string
  journal_entry_id: string
  file_name: string
  file_path: string
  file_size: number
  duration?: number
  format: string
  mime_type: string
  storage_bucket: string
  created_at: string
  updated_at: string
}

export type JournalEntry = {
  id: string
  created_at: string
  updated_at?: string
  audio_url: string
  transcript: string
  summary: string[]
  user_id: string
  audio_duration?: number
  audio_size?: number
  audio_format?: string
  processing_status?: string
  audio_files?: AudioFile[]
  // Auto-tagging fields
  mood_tags?: string[]
  gratitude_tags?: string[]
  goal_tags?: string[]
  theme_tags?: string[]
  overall_sentiment?: string
  // Enhanced analytics fields
  emotional_tone?: string
  key_themes?: string[]
  personal_growth?: string[]
  action_items?: string[]
  mood_score?: number
}
