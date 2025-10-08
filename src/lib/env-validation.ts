import './env-loader' // Load environment variables first
import { z } from 'zod'

// Environment validation schema
const envSchema = z.object({
  // Supabase Configuration
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL')
    .min(1, 'NEXT_PUBLIC_SUPABASE_URL is required'),
  
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required')
    .regex(/^eyJ/, 'NEXT_PUBLIC_SUPABASE_ANON_KEY must be a valid JWT token'),

  // OpenAI Configuration
  OPENAI_API_KEY: z
    .string()
    .min(1, 'OPENAI_API_KEY is required')
    .regex(/^sk-/, 'OPENAI_API_KEY must start with sk-'),

  // Environment
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  // Optional: Sentry DSN for error tracking
  NEXT_PUBLIC_SENTRY_DSN: z
    .string()
    .url('NEXT_PUBLIC_SENTRY_DSN must be a valid URL')
    .optional(),

  // Optional: Analytics
  NEXT_PUBLIC_GA_MEASUREMENT_ID: z
    .string()
    .regex(/^G-[A-Z0-9]+$/, 'NEXT_PUBLIC_GA_MEASUREMENT_ID must be a valid GA4 ID')
    .optional(),
})

// Validate environment variables
export function validateEnv() {
  try {
    const env = envSchema.parse(process.env)
    return { success: true, env, error: null }
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.errors.map(
        (err) => `${err.path.join('.')}: ${err.message}`
      )
      return {
        success: false,
        env: null,
        error: `Environment validation failed:\n${errorMessages.join('\n')}`,
      }
    }
    return {
      success: false,
      env: null,
      error: `Environment validation failed: ${error}`,
    }
  }
}

// Type-safe environment variables
export type Env = z.infer<typeof envSchema>

// Simple environment access without validation during build
export const env = {
  get NEXT_PUBLIC_SUPABASE_URL() {
    return process.env.NEXT_PUBLIC_SUPABASE_URL || ''
  },
  get NEXT_PUBLIC_SUPABASE_ANON_KEY() {
    return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  },
  get OPENAI_API_KEY() {
    return process.env.OPENAI_API_KEY || ''
  },
  get NODE_ENV() {
    return (process.env.NODE_ENV as 'development' | 'production' | 'test') || 'development'
  },
  get NEXT_PUBLIC_SENTRY_DSN() {
    return process.env.NEXT_PUBLIC_SENTRY_DSN
  },
  get NEXT_PUBLIC_GA_MEASUREMENT_ID() {
    return process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  }
} as Env
