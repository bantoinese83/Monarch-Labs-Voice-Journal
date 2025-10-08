// Environment loader - must be imported first
// This ensures environment variables are loaded before any validation

import dotenv from 'dotenv'

// Load environment variables from .env.local first, then .env
try {
  dotenv.config({ path: '.env.local' })
} catch {
  // .env.local might not exist
}

try {
  dotenv.config({ path: '.env' })
} catch {
  // .env might not exist
}

// Also load from system environment variables
// This ensures we have access to all environment variables
export {}
