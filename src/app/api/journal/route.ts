import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { transcribeAudio, summarizeTranscript, generateAutoTags, generateJournalInsights } from '@/lib/openai'
import { logger } from '@/lib/logger'

// Rate limiting store (in production, use Redis or similar)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const windowMs = 15 * 60 * 1000 // 15 minutes
  const maxRequests = process.env.NODE_ENV === 'development' ? 100 : 10 // More lenient in development

  // Skip rate limiting for localhost in development
  if (process.env.NODE_ENV === 'development' && (ip === '127.0.0.1' || ip === '::1' || ip === 'unknown')) {
    return true
  }

  const userLimit = rateLimitStore.get(ip)

  if (!userLimit || now > userLimit.resetTime) {
    rateLimitStore.set(ip, { count: 1, resetTime: now + windowMs })
    return true
  }

  if (userLimit.count >= maxRequests) {
    return false
  }

  userLimit.count++
  return true
}

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip =
      request.headers.get('x-forwarded-for') ||
      request.headers.get('x-real-ip') ||
      'unknown'
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }

    logger.logInfo('Processing journal entry upload')

    const formData = await request.formData()
    const audioFile = formData.get('audio') as File

    if (!audioFile) {
      return NextResponse.json(
        { error: 'No audio file provided' },
        { status: 400 }
      )
    }

    // Validate file size
    if (audioFile.size > 25 * 1024 * 1024) {
      // 25MB limit
      return NextResponse.json(
        { error: 'Audio file too large. Maximum size is 25MB.' },
        { status: 400 }
      )
    }

    // Validate file type
    const allowedTypes = [
      'audio/webm',
      'audio/wav',
      'audio/mp3',
      'audio/mpeg',
      'audio/ogg',
    ]
    if (!allowedTypes.includes(audioFile.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Please upload an audio file.' },
        { status: 400 }
      )
    }

    // Validate file is not empty
    if (audioFile.size === 0) {
      return NextResponse.json(
        { error: 'Audio file is empty.' },
        { status: 400 }
      )
    }

    const audioBuffer = Buffer.from(await audioFile.arrayBuffer())

    // Generate unique filename with proper extension
    const timestamp = Date.now()
    const fileExtension = audioFile.type.split('/')[1] || 'webm'
    const filename = `journal-${timestamp}.${fileExtension}`

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('journal-audio')
      .upload(filename, audioBuffer, {
        contentType: audioFile.type,
      })

    if (uploadError) {
      logger.logError(uploadError, { additionalContext: { message: 'Audio upload failed' } })
      return NextResponse.json(
        { error: 'Failed to upload audio' },
        { status: 500 }
      )
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('journal-audio')
      .getPublicUrl(filename)

    const audioUrl = urlData.publicUrl

    // Transcribe audio
    const transcript = await transcribeAudio(audioBuffer)

    // Sanitize transcript
    const sanitizedTranscript = transcript
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<[^>]*>/g, '')
      .trim()

    // Summarize transcript
    const summary = await summarizeTranscript(sanitizedTranscript)

    // Sanitize summary
    const sanitizedSummary = summary.map(item =>
      item
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<[^>]*>/g, '')
        .trim()
    )

    // Generate auto-tags
    logger.logDebug('Generating auto-tags')
    const autoTags = await generateAutoTags(sanitizedTranscript, sanitizedSummary)

    // Generate enhanced insights
    logger.logDebug('Generating enhanced insights')
    const insights = await generateJournalInsights(sanitizedTranscript, sanitizedSummary)

    // Get or create anonymous user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('email', 'anonymous@example.com')
      .single()

    if (userError && userError.code !== 'PGRST116') {
      logger.logError(userError, { additionalContext: { message: 'Failed to get user' } })
      return NextResponse.json({ error: 'Failed to get user' }, { status: 500 })
    }

    const userId = user?.id || '00000000-0000-0000-0000-000000000000'

    // Save to database with enhanced metadata
    const { data: entry, error: dbError } = await supabase
      .from('journal_entries')
      .insert({
        audio_url: audioUrl,
        transcript: sanitizedTranscript,
        summary: sanitizedSummary,
        user_id: userId,
        audio_duration: null, // Will be calculated if needed
        audio_size: audioFile.size,
        audio_format: audioFile.type,
        processing_status: 'completed',
        // Auto-tagging fields
        mood_tags: autoTags.mood,
        gratitude_tags: autoTags.gratitude,
        goal_tags: autoTags.goals,
        theme_tags: autoTags.themes,
        overall_sentiment: autoTags.overallSentiment,
        // Enhanced analytics fields
        emotional_tone: insights.emotionalTone,
        key_themes: insights.keyThemes,
        personal_growth: insights.personalGrowth,
        action_items: insights.actionItems,
        mood_score: insights.moodScore,
      })
      .select()
      .single()

    if (dbError) {
      logger.logError(dbError, { additionalContext: { message: 'Database insert failed' } })
      return NextResponse.json(
        { error: 'Failed to save entry' },
        { status: 500 }
      )
    }

    // Save detailed audio file metadata
    const { error: audioFileError } = await supabase
      .from('audio_files')
      .insert({
        journal_entry_id: entry.id,
        file_name: filename,
        file_path: filename,
        file_size: audioFile.size,
        format: fileExtension,
        mime_type: audioFile.type,
        storage_bucket: 'journal-audio',
      })

    if (audioFileError) {
      logger.logError(audioFileError, { additionalContext: { message: 'Failed to save audio file metadata' } })
      // Don't fail the request, just log the error
    }

    logger.logInfo('Journal entry processed successfully', { entryId: entry.id })

    return NextResponse.json({ success: true, entry })
  } catch (error) {
    logger.logError(error as Error, { additionalContext: { message: 'Journal entry processing failed' } })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    logger.logInfo('Fetching journal entries')

    // Get anonymous user ID
    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('email', 'anonymous@example.com')
      .single()

    const userId = user?.id || '00000000-0000-0000-0000-000000000000'

    const { data: entries, error } = await supabase
      .from('journal_entries')
      .select(
        `
        *,
        audio_files (
          id,
          file_name,
          file_size,
          duration,
          format,
          mime_type
        )
      `
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      logger.logError(error as Error, { additionalContext: { message: 'Failed to fetch entries' } })
      return NextResponse.json(
        { error: 'Failed to fetch entries' },
        { status: 500 }
      )
    }

    logger.logInfo('Journal entries fetched successfully', { count: entries.length })

    return NextResponse.json({ entries })
  } catch (error) {
    logger.logError(error as Error, { additionalContext: { message: 'Failed to fetch journal entries' } })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Rate limiting
    const ip =
      request.headers.get('x-forwarded-for') ||
      request.headers.get('x-real-ip') ||
      'unknown'
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }

    const { searchParams } = new URL(request.url)
    const entryId = searchParams.get('id')

    if (!entryId) {
      return NextResponse.json(
        { error: 'Entry ID is required' },
        { status: 400 }
      )
    }

    logger.logInfo('Deleting journal entry', { entryId })

    // Get the entry to find the audio file
    const { data: entry, error: fetchError } = await supabase
      .from('journal_entries')
      .select('audio_url, audio_files(*)')
      .eq('id', entryId)
      .single()

    if (fetchError) {
      logger.logError(fetchError, { additionalContext: { message: 'Failed to fetch entry for deletion' } })
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 })
    }

    // Delete audio file from storage
    if (entry.audio_url) {
      const fileName = entry.audio_url.split('/').pop()
      if (fileName) {
        const { error: storageError } = await supabase.storage
          .from('journal-audio')
          .remove([fileName])

        if (storageError) {
          logger.logError(storageError, { additionalContext: { message: 'Failed to delete audio file from storage' } })
          // Continue with database deletion even if storage deletion fails
        }
      }
    }

    // Delete from database (cascade will handle audio_files)
    const { error: deleteError } = await supabase
      .from('journal_entries')
      .delete()
      .eq('id', entryId)

    if (deleteError) {
      logger.logError(deleteError, { additionalContext: { message: 'Failed to delete entry from database' } })
      return NextResponse.json(
        { error: 'Failed to delete entry' },
        { status: 500 }
      )
    }

    logger.logInfo('Journal entry deleted successfully', { entryId })

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.logError(error as Error, { additionalContext: { message: 'Journal entry deletion failed' } })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Rate limiting
    const ip =
      request.headers.get('x-forwarded-for') ||
      request.headers.get('x-real-ip') ||
      'unknown'
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const { id, transcript, summary } = body

    if (!id) {
      return NextResponse.json(
        { error: 'Entry ID is required' },
        { status: 400 }
      )
    }

    if (!transcript && !summary) {
      return NextResponse.json(
        { error: 'Transcript or summary is required for update' },
        { status: 400 }
      )
    }

    logger.logInfo('Updating journal entry', { entryId: id })

    // Sanitize inputs
    const sanitizedTranscript = transcript
      ? transcript
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/<[^>]*>/g, '')
          .trim()
      : undefined

    const sanitizedSummary = summary
      ? summary.map((item: string) =>
          item
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/<[^>]*>/g, '')
            .trim()
        )
      : undefined

    // Update the entry
    const updateData: any = {}
    if (sanitizedTranscript) updateData.transcript = sanitizedTranscript
    if (sanitizedSummary) updateData.summary = sanitizedSummary
    updateData.updated_at = new Date().toISOString()

    const { data: updatedEntry, error: updateError } = await supabase
      .from('journal_entries')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (updateError) {
      logger.logError(updateError, { additionalContext: { message: 'Failed to update entry' } })
      return NextResponse.json(
        { error: 'Failed to update entry' },
        { status: 500 }
      )
    }

    logger.logInfo('Journal entry updated successfully', { entryId: id })

    return NextResponse.json({ success: true, entry: updatedEntry })
  } catch (error) {
    logger.logError(error as Error, { additionalContext: { message: 'Journal entry update failed' } })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
