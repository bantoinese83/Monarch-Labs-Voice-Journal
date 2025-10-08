#!/usr/bin/env node

/**
 * Environment validation script for build time
 * This script validates all required environment variables before build
 */

const fs = require('fs')
const path = require('path')

// Load environment variables
try {
  require('dotenv').config({ path: '.env.local' })
} catch {
  // .env.local might not exist
}
try {
  require('dotenv').config({ path: '.env' })
} catch {
  // .env might not exist
}

// Required environment variables
const REQUIRED_VARS = {
  NEXT_PUBLIC_SUPABASE_URL: {
    required: true,
    pattern: /^https:\/\/[a-zA-Z0-9-]+\.supabase\.co$/,
    message: 'Must be a valid Supabase URL (https://xxx.supabase.co)',
  },
  NEXT_PUBLIC_SUPABASE_ANON_KEY: {
    required: true,
    pattern: /^eyJ[A-Za-z0-9+/=._-]+$/,
    message: 'Must be a valid JWT token starting with eyJ',
  },
  OPENAI_API_KEY: {
    required: process.env.NODE_ENV === 'production',
    pattern: /^sk-[A-Za-z0-9-_]+$/,
    message: 'Must be a valid OpenAI API key starting with sk-',
  },
  NODE_ENV: {
    required: true,
    pattern: /^(development|production|test)$/,
    message: 'Must be development, production, or test',
  },
}

// Optional environment variables
const OPTIONAL_VARS = {
  NEXT_PUBLIC_SENTRY_DSN: {
    pattern: /^https:\/\/[a-zA-Z0-9-]+@[a-zA-Z0-9.-]+\/[0-9]+$/,
    message: 'Must be a valid Sentry DSN URL',
  },
  NEXT_PUBLIC_GA_MEASUREMENT_ID: {
    pattern: /^G-[A-Z0-9]+$/,
    message: 'Must be a valid Google Analytics 4 Measurement ID',
  },
}

function validateEnvironment() {
  console.log('🔍 Validating environment variables...')

  const errors = []
  const warnings = []

  // Check required variables
  for (const [varName, config] of Object.entries(REQUIRED_VARS)) {
    const value = process.env[varName]

    if (!value) {
      if (config.required) {
        errors.push(`❌ ${varName}: Required but not set`)
      } else {
        console.log(`⚠️  ${varName}: Optional - not set`)
      }
      continue
    }

    if (config.pattern && !config.pattern.test(value)) {
      errors.push(`❌ ${varName}: ${config.message}`)
    } else {
      console.log(`✅ ${varName}: Valid`)
    }
  }

  // Check optional variables
  for (const [varName, config] of Object.entries(OPTIONAL_VARS)) {
    const value = process.env[varName]

    if (value && config.pattern && !config.pattern.test(value)) {
      warnings.push(`⚠️  ${varName}: ${config.message}`)
    } else if (value) {
      console.log(`✅ ${varName}: Valid`)
    }
  }

  // Check for .env.local file
  const envLocalPath = path.join(process.cwd(), '.env.local')
  if (!fs.existsSync(envLocalPath)) {
    warnings.push(
      '⚠️  .env.local file not found. Using .env or system environment variables.'
    )
  } else {
    console.log('✅ .env.local file found')
  }

  // Print results
  if (warnings.length > 0) {
    console.log('\n⚠️  Warnings:')
    warnings.forEach(warning => console.log(warning))
  }

  if (errors.length > 0) {
    console.log('\n❌ Environment validation failed:')
    errors.forEach(error => console.log(error))
    console.log('\n💡 Please check your environment variables and try again.')
    process.exit(1)
  }

  console.log('\n✅ Environment validation passed!')
  return true
}

// Run validation
if (require.main === module) {
  validateEnvironment()
}

module.exports = { validateEnvironment, REQUIRED_VARS, OPTIONAL_VARS }
