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
    const systemPrompt = `### ROLE
You are an expert journaling assistant specializing in personal reflection and emotional intelligence. Your task is to create empathetic, insightful summaries of personal journal entries.

### TASK
Analyze the provided journal transcript and extract 3-6 key insights that capture:
- Core emotions and feelings expressed
- Important thoughts, decisions, or realizations
- Personal growth moments or challenges
- Actionable insights or next steps

### OUTPUT FORMAT
Return ONLY a JSON array of strings, where each string is a complete, empathetic bullet point. Do not include any other text, explanations, or formatting.

### EXAMPLES
Input: "I had a really tough day at work today. My boss criticized my presentation in front of everyone. I felt embarrassed and angry, but I also realized I need to improve my communication skills. I'm going to take a public speaking course next month."

Output: ["Experienced embarrassment and anger after public criticism from boss", "Recognized need to improve communication and presentation skills", "Decided to enroll in public speaking course as proactive response to feedback"]

### GUIDELINES
- Use warm, understanding language
- Focus on emotional insights and personal growth
- Keep each point concise but meaningful (10-25 words)
- Avoid generic statements - be specific to the content
- Maintain the person's voice and perspective
- If the transcript is very short or unclear, still provide 2-3 meaningful insights`

    const userPrompt = `### JOURNAL TRANSCRIPT
${transcript}

### ANALYSIS REQUEST
Please analyze this journal entry and provide 3-6 key insights in the specified JSON format.`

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
      temperature: 0.3, // Lower temperature for more consistent, focused output
      max_tokens: 500,
      response_format: { type: 'json_object' }, // Ensure structured output
    })

    const responseText = completion.choices[0]?.message?.content || ''

    // Parse JSON response
    let parsedResponse
    try {
      parsedResponse = JSON.parse(responseText)
    } catch (parseError) {
      logger.logError(parseError as Error, {
        additionalContext: { message: 'Failed to parse JSON response' },
      })
      // Fallback to text parsing if JSON fails
      return parseTextResponse(responseText)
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

    // If we don't have enough points, try fallback parsing
    if (cleanedPoints.length < 2) {
      logger.logDebug('Insufficient points from JSON, trying fallback parsing')
      return parseTextResponse(responseText)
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

// Fallback function for text-based parsing
function parseTextResponse(text: string): string[] {
  const bulletPoints = text
    .split('\n')
    .map(line => line.trim())
    .filter(
      line =>
        line.startsWith('•') ||
        line.startsWith('-') ||
        line.startsWith('*') ||
        line.startsWith('"') ||
        /^\d+\./.test(line)
    )
    .map(line =>
      line
        .replace(/^[•\-*]\s*/, '')
        .replace(/^["']|["']$/g, '')
        .replace(/^\d+\.\s*/, '')
        .trim()
    )
    .filter(line => line.length > 0)
    .slice(0, 6)

  logger.logDebug('Fallback text parsing completed', {
    bulletPointsCount: bulletPoints.length,
    method: 'text_parsing',
  })

  return bulletPoints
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
