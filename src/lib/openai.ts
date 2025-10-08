import OpenAI from 'openai'
import { env } from './env'
import { logger } from './logger'

const openai = new OpenAI({
  apiKey: env?.OPENAI_API_KEY || '',
})

export async function transcribeAudio(audioBuffer: Buffer): Promise<string> {
  try {
    logger.logDebug('Starting audio transcription', {
      bufferSize: audioBuffer.length,
    })

    // Convert Buffer to File for OpenAI API
    const audioFile = new File([new Uint8Array(audioBuffer)], 'audio.webm', {
      type: 'audio/webm',
    })

    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-1',
      language: 'en', // Specify language for better accuracy
      response_format: 'verbose_json', // Get more detailed response
      temperature: 0.0, // More consistent transcription
    })

    // Extract text from verbose response
    const transcriptText = transcription.text || ''

    // Validate transcription quality
    if (transcriptText.length < 10) {
      logger.logDebug('Transcription appears too short, may be low quality', {
        textLength: transcriptText.length,
      })
    }

    logger.logDebug('Audio transcription completed', {
      textLength: transcriptText.length,
      language: transcription.language,
      duration: transcription.duration,
    })

    return transcriptText
  } catch (error) {
    logger.logError(error as Error, {
      additionalContext: { message: 'Audio transcription failed' },
    })

    // Handle specific OpenAI errors with more detailed messages
    if (error instanceof Error) {
      if (error.message.includes('rate_limit_exceeded')) {
        throw new Error(
          'OpenAI rate limit exceeded. Please try again in a few minutes.'
        )
      }
      if (error.message.includes('insufficient_quota')) {
        throw new Error(
          'OpenAI quota exceeded. Please check your account billing.'
        )
      }
      if (error.message.includes('invalid_api_key')) {
        throw new Error(
          'OpenAI API key is invalid. Please check your configuration.'
        )
      }
      if (error.message.includes('file_size_exceeded')) {
        throw new Error(
          'Audio file is too large. Please try a shorter recording.'
        )
      }
      if (error.message.includes('invalid_file_format')) {
        throw new Error(
          'Audio format not supported. Please try a different recording.'
        )
      }
    }

    throw new Error('Failed to transcribe audio. Please try again.')
  }
}

export async function summarizeTranscript(
  transcript: string
): Promise<string[]> {
  try {
    logger.logDebug('Starting transcript summarization', {
      transcriptLength: transcript.length,
    })

    // Enhanced prompt engineering with clear structure and examples
    const systemPrompt = `You are an expert journaling assistant. Your task is to analyze journal transcripts and extract meaningful insights.

CRITICAL: You MUST return a JSON array with 3-6 meaningful insights. Never return an empty array [].

Format: ["insight 1", "insight 2", "insight 3"]

Examples:
Input: "I had a tough day at work. My boss criticized my presentation. I felt embarrassed but realized I need to improve my communication skills."
Output: ["Felt embarrassed after public criticism from boss", "Recognized need to improve communication skills", "Experienced a challenging work situation"]

Input: "Today was great. I finished my project and felt proud."
Output: ["Felt proud after completing project", "Experienced satisfaction from accomplishment", "Had a positive day overall"]

Requirements:
- ALWAYS return 3-6 insights, never empty array
- Extract emotional insights and key thoughts
- Use present tense for feelings and realizations
- Keep each point 10-25 words
- Be specific to the content
- Even for very short transcripts, find meaningful insights`

    const userPrompt = `JOURNAL TRANSCRIPT: "${transcript}"

ANALYSIS: Extract 3-6 meaningful insights from this journal entry. Return as JSON array of strings.`

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      temperature: 0.7, // Higher temperature for more creative and varied insights
      max_tokens: 300,
      // Remove response_format to allow array response
    })

    const responseText = completion.choices[0]?.message?.content || ''
    
    // Log the raw response for debugging
    logger.logDebug('Raw AI response', {
      responseText: responseText,
      responseLength: responseText.length,
    })

    // Parse JSON response
    let parsedResponse
    try {
      parsedResponse = JSON.parse(responseText)
    } catch (parseError) {
      logger.logError(parseError as Error, {
        additionalContext: { 
          message: 'Failed to parse JSON response',
          responseText: responseText.substring(0, 200) + (responseText.length > 200 ? '...' : ''),
        },
      })
      // Return empty array if JSON parsing fails
      return []
    }

    // Extract bullet points from JSON response
    const bulletPoints = Array.isArray(parsedResponse)
      ? parsedResponse
      : parsedResponse.insights ||
        parsedResponse.summary ||
        parsedResponse.bulletPoints ||
        []

    // Validate and clean the results
    const cleanedPoints = bulletPoints
      .filter(
        (point: unknown) => typeof point === 'string' && point.trim().length > 0
      )
      .map((point: unknown) => (point as string).trim())
      .slice(0, 6) // Ensure max 6 points

    // If we don't have enough points, return empty array (no fallback)
    if (cleanedPoints.length < 2) {
      logger.logDebug('Insufficient points from AI response', {
        cleanedPoints: cleanedPoints,
        originalResponse: responseText,
      })
      return []
    }

    logger.logDebug('Transcript summarization completed', {
      bulletPointsCount: cleanedPoints.length,
      method: 'json_parsing',
    })
    return cleanedPoints
  } catch (error) {
    logger.logError(error as Error, {
      additionalContext: { message: 'Transcript summarization failed' },
    })

    // Handle specific OpenAI errors with more detailed messages
    if (error instanceof Error) {
      if (error.message.includes('rate_limit_exceeded')) {
        throw new Error(
          'OpenAI rate limit exceeded. Please try again in a few minutes.'
        )
      }
      if (error.message.includes('insufficient_quota')) {
        throw new Error(
          'OpenAI quota exceeded. Please check your account billing.'
        )
      }
      if (error.message.includes('invalid_api_key')) {
        throw new Error(
          'OpenAI API key is invalid. Please check your configuration.'
        )
      }
      if (error.message.includes('context_length_exceeded')) {
        throw new Error(
          'Journal entry is too long. Please try a shorter recording.'
        )
      }
      if (error.message.includes('content_filter')) {
        throw new Error('Content could not be processed. Please try again.')
      }
    }

    throw new Error('Failed to summarize transcript. Please try again.')
  }
}


// New function for generating deeper insights and analytics
export async function generateJournalInsights(
  transcript: string,
  summary: string[]
): Promise<{
  emotionalTone: string
  keyThemes: string[]
  personalGrowth: string[]
  actionItems: string[]
  moodScore: number
}> {
  try {
    logger.logDebug('Starting journal insights generation', {
      transcriptLength: transcript.length,
      summaryLength: summary.length,
    })

    const systemPrompt = `### ROLE
You are an expert personal development coach and emotional intelligence specialist. Your task is to analyze journal entries and provide deep, actionable insights for personal growth.

### TASK
Analyze the provided journal transcript and summary to extract:
1. Emotional tone and mood assessment
2. Key recurring themes and patterns
3. Personal growth opportunities
4. Actionable next steps
5. Mood score (1-10 scale)

### OUTPUT FORMAT
Return ONLY a JSON object with this exact structure:
{
  "emotionalTone": "string describing overall emotional state",
  "keyThemes": ["theme1", "theme2", "theme3"],
  "personalGrowth": ["growth insight 1", "growth insight 2"],
  "actionItems": ["actionable step 1", "actionable step 2"],
  "moodScore": number
}

### GUIDELINES
- Be empathetic and supportive in tone
- Focus on constructive insights, not criticism
- Keep themes and insights specific to the content
- Action items should be realistic and achievable
- Mood score: 1-3 (struggling), 4-6 (neutral), 7-8 (positive), 9-10 (excellent)
- Use warm, encouraging language
- Avoid generic advice - be specific to the journal content`

    const userPrompt = `### JOURNAL TRANSCRIPT
${transcript}

### SUMMARY
${summary.join('\n')}

### ANALYSIS REQUEST
Please analyze this journal entry and provide insights in the specified JSON format.`

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      temperature: 0.4, // Balanced creativity and consistency
      max_tokens: 800,
      response_format: { type: 'json_object' },
    })

    const responseText = completion.choices[0]?.message?.content || ''

    // Parse JSON response
    let insights
    try {
      insights = JSON.parse(responseText)
    } catch (parseError) {
      logger.logError(parseError as Error, {
        additionalContext: { message: 'Failed to parse insights JSON' },
      })
      // Return default structure if parsing fails
      return {
        emotionalTone: 'Unable to analyze',
        keyThemes: [],
        personalGrowth: [],
        actionItems: [],
        moodScore: 5,
      }
    }

    // Validate and clean the response
    const cleanedInsights = {
      emotionalTone: insights.emotionalTone || 'Neutral',
      keyThemes: Array.isArray(insights.keyThemes)
        ? insights.keyThemes.slice(0, 5)
        : [],
      personalGrowth: Array.isArray(insights.personalGrowth)
        ? insights.personalGrowth.slice(0, 3)
        : [],
      actionItems: Array.isArray(insights.actionItems)
        ? insights.actionItems.slice(0, 3)
        : [],
      moodScore:
        typeof insights.moodScore === 'number'
          ? Math.max(1, Math.min(10, insights.moodScore))
          : 5,
    }

    logger.logDebug('Journal insights generation completed', {
      emotionalTone: cleanedInsights.emotionalTone,
      themesCount: cleanedInsights.keyThemes.length,
      moodScore: cleanedInsights.moodScore,
    })

    return cleanedInsights
  } catch (error) {
    logger.logError(error as Error, {
      additionalContext: { message: 'Journal insights generation failed' },
    })

    // Handle specific OpenAI errors
    if (error instanceof Error) {
      if (error.message.includes('rate_limit_exceeded')) {
        throw new Error(
          'OpenAI rate limit exceeded. Please try again in a few minutes.'
        )
      }
      if (error.message.includes('insufficient_quota')) {
        throw new Error(
          'OpenAI quota exceeded. Please check your account billing.'
        )
      }
      if (error.message.includes('invalid_api_key')) {
        throw new Error(
          'OpenAI API key is invalid. Please check your configuration.'
        )
      }
    }

    // Return default insights on error
    return {
      emotionalTone: 'Unable to analyze',
      keyThemes: [],
      personalGrowth: [],
      actionItems: [],
      moodScore: 5,
    }
  }
}

// Function for generating weekly/monthly reflection summaries
export async function generateReflectionSummary(
  entries: Array<{ transcript: string; summary: string[]; created_at: string }>
): Promise<{
  period: string
  overallMood: string
  keyInsights: string[]
  growthAreas: string[]
  recommendations: string[]
}> {
  try {
    logger.logDebug('Starting reflection summary generation', {
      entriesCount: entries.length,
    })

    const systemPrompt = `### ROLE
You are an expert personal development coach specializing in journal analysis and pattern recognition. Your task is to analyze multiple journal entries over a period and provide comprehensive insights.

### TASK
Analyze the provided journal entries to identify:
1. Overall mood and emotional patterns
2. Key recurring insights and themes
3. Areas of personal growth and development
4. Recommendations for continued growth

### OUTPUT FORMAT
Return ONLY a JSON object with this exact structure:
{
  "period": "string describing the time period",
  "overallMood": "string describing overall emotional state",
  "keyInsights": ["insight 1", "insight 2", "insight 3"],
  "growthAreas": ["area 1", "area 2", "area 3"],
  "recommendations": ["recommendation 1", "recommendation 2"]
}

### GUIDELINES
- Look for patterns across multiple entries
- Identify both positive and challenging themes
- Provide constructive, actionable recommendations
- Use encouraging and supportive language
- Focus on growth opportunities, not problems
- Keep insights specific to the actual content`

    const entriesText = entries
      .map(
        (entry, index) =>
          `Entry ${index + 1} (${new Date(entry.created_at).toLocaleDateString()}):\n${entry.transcript}\nSummary: ${entry.summary.join(', ')}`
      )
      .join('\n\n')

    const userPrompt = `### JOURNAL ENTRIES
${entriesText}

### ANALYSIS REQUEST
Please analyze these journal entries and provide a comprehensive reflection summary in the specified JSON format.`

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      temperature: 0.5,
      max_tokens: 1000,
      response_format: { type: 'json_object' },
    })

    const responseText = completion.choices[0]?.message?.content || ''

    // Parse JSON response
    let summary
    try {
      summary = JSON.parse(responseText)
    } catch (parseError) {
      logger.logError(parseError as Error, {
        additionalContext: {
          message: 'Failed to parse reflection summary JSON',
        },
      })
      return {
        period: 'Recent entries',
        overallMood: 'Unable to analyze',
        keyInsights: [],
        growthAreas: [],
        recommendations: [],
      }
    }

    // Validate and clean the response
    const cleanedSummary = {
      period: summary.period || 'Recent entries',
      overallMood: summary.overallMood || 'Neutral',
      keyInsights: Array.isArray(summary.keyInsights)
        ? summary.keyInsights.slice(0, 5)
        : [],
      growthAreas: Array.isArray(summary.growthAreas)
        ? summary.growthAreas.slice(0, 3)
        : [],
      recommendations: Array.isArray(summary.recommendations)
        ? summary.recommendations.slice(0, 3)
        : [],
    }

    logger.logDebug('Reflection summary generation completed', {
      period: cleanedSummary.period,
      insightsCount: cleanedSummary.keyInsights.length,
    })

    return cleanedSummary
  } catch (error) {
    logger.logError(error as Error, {
      additionalContext: { message: 'Reflection summary generation failed' },
    })

    // Handle specific OpenAI errors
    if (error instanceof Error) {
      if (error.message.includes('rate_limit_exceeded')) {
        throw new Error(
          'OpenAI rate limit exceeded. Please try again in a few minutes.'
        )
      }
      if (error.message.includes('insufficient_quota')) {
        throw new Error(
          'OpenAI quota exceeded. Please check your account billing.'
        )
      }
      if (error.message.includes('invalid_api_key')) {
        throw new Error(
          'OpenAI API key is invalid. Please check your configuration.'
        )
      }
    }

    // Return default summary on error
    return {
      period: 'Recent entries',
      overallMood: 'Unable to analyze',
      keyInsights: [],
      growthAreas: [],
      recommendations: [],
    }
  }
}

// Auto-tagging system for journal entries
export async function generateAutoTags(
  transcript: string,
  summary: string[]
): Promise<{
  mood: string[]
  gratitude: string[]
  goals: string[]
  themes: string[]
  overallSentiment: string
}> {
  try {
    logger.logDebug('Starting auto-tagging generation', {
      transcriptLength: transcript.length,
      summaryLength: summary.length,
    })

    const systemPrompt = `### ROLE
You are an expert content analyst specializing in personal journal analysis and emotional intelligence. Your task is to analyze journal entries and automatically generate relevant tags for organization and insights.

### TASK
Analyze the provided journal transcript and summary to generate automatic tags in these categories:
1. Mood tags (#happy, #sad, #anxious, #calm, #excited, #frustrated, etc.)
2. Gratitude tags (#grateful, #thankful, #appreciation, #blessed, etc.)
3. Goals tags (#goal, #aspiration, #plan, #objective, #target, etc.)
4. General themes (#work, #family, #health, #relationships, #personal-growth, etc.)
5. Overall sentiment assessment

### OUTPUT FORMAT
Return ONLY a JSON object with this exact structure:
{
  "mood": ["mood1", "mood2", "mood3"],
  "gratitude": ["gratitude1", "gratitude2"],
  "goals": ["goal1", "goal2"],
  "themes": ["theme1", "theme2", "theme3"],
  "overallSentiment": "positive|negative|neutral|mixed"
}

### GUIDELINES
- Be specific and accurate in tag generation
- Use lowercase, hyphenated tags (e.g., "work-stress", "family-time")
- Generate 1-3 tags per category maximum
- Focus on the most prominent themes and emotions
- Overall sentiment should reflect the general emotional tone
- Avoid generic tags - be specific to the content
- If no clear evidence for a category, return empty array
- Use common, intuitive tag names that users would understand

### EXAMPLES
Input: "I'm feeling really grateful for my family's support today. I had a tough day at work but knowing they're there for me makes everything better. I want to focus more on work-life balance this year."

Output: {
  "mood": ["grateful", "touched", "determined"],
  "gratitude": ["family-support", "emotional-support"],
  "goals": ["work-life-balance", "self-improvement"],
  "themes": ["family", "work", "personal-growth"],
  "overallSentiment": "positive"
}`

    const userPrompt = `### JOURNAL TRANSCRIPT
${transcript}

### SUMMARY
${summary.join('\n')}

### ANALYSIS REQUEST
Please analyze this journal entry and generate automatic tags in the specified JSON format.`

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      temperature: 0.3, // Low temperature for consistent tagging
      max_tokens: 600,
      response_format: { type: 'json_object' },
    })

    const responseText = completion.choices[0]?.message?.content || ''

    // Parse JSON response
    let tags
    try {
      tags = JSON.parse(responseText)
    } catch (parseError) {
      logger.logError(parseError as Error, {
        additionalContext: { message: 'Failed to parse auto-tags JSON' },
      })
      // Return default structure if parsing fails
      return {
        mood: [],
        gratitude: [],
        goals: [],
        themes: [],
        overallSentiment: 'neutral',
      }
    }

    // Validate and clean the response
    const cleanedTags = {
      mood: Array.isArray(tags.mood) ? tags.mood.slice(0, 3) : [],
      gratitude: Array.isArray(tags.gratitude) ? tags.gratitude.slice(0, 2) : [],
      goals: Array.isArray(tags.goals) ? tags.goals.slice(0, 2) : [],
      themes: Array.isArray(tags.themes) ? tags.themes.slice(0, 3) : [],
      overallSentiment: ['positive', 'negative', 'neutral', 'mixed'].includes(tags.overallSentiment)
        ? tags.overallSentiment
        : 'neutral',
    }

    logger.logDebug('Auto-tagging generation completed', {
      moodCount: cleanedTags.mood.length,
      gratitudeCount: cleanedTags.gratitude.length,
      goalsCount: cleanedTags.goals.length,
      themesCount: cleanedTags.themes.length,
      sentiment: cleanedTags.overallSentiment,
    })

    return cleanedTags
  } catch (error) {
    logger.logError(error as Error, {
      additionalContext: { message: 'Auto-tagging generation failed' },
    })

    // Handle specific OpenAI errors
    if (error instanceof Error) {
      if (error.message.includes('rate_limit_exceeded')) {
        throw new Error(
          'OpenAI rate limit exceeded. Please try again in a few minutes.'
        )
      }
      if (error.message.includes('insufficient_quota')) {
        throw new Error(
          'OpenAI quota exceeded. Please check your account billing.'
        )
      }
      if (error.message.includes('invalid_api_key')) {
        throw new Error(
          'OpenAI API key is invalid. Please check your configuration.'
        )
      }
    }

    // Return default tags on error
    return {
      mood: [],
      gratitude: [],
      goals: [],
      themes: [],
      overallSentiment: 'neutral',
    }
  }
}
