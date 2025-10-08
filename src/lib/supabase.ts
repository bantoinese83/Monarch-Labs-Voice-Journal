import { createClient } from '@supabase/supabase-js'
import { env } from './env'
import { logger } from './logger'

export const supabase = createClient(
  env?.NEXT_PUBLIC_SUPABASE_URL || '',
  env?.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  {
    auth: {
      persistSession: false, // Disable session persistence for anonymous users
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
}
