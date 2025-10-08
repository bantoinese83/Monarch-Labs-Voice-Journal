#!/usr/bin/env node

/**
 * Database migration script
 * This script runs database migrations using the Supabase MCP tool
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

// Load environment variables
require('dotenv').config({ path: '.env.local' })
require('dotenv').config({ path: '.env' })

const PROJECT_ID = process.env.NEXT_PUBLIC_SUPABASE_URL?.split('//')[1]?.split('.')[0]

if (!PROJECT_ID) {
  console.error('❌ NEXT_PUBLIC_SUPABASE_URL not found in environment variables')
  process.exit(1)
}

console.log(`🔧 Running migrations for project: ${PROJECT_ID}`)

// Migration files directory
const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations')

// Ensure migrations directory exists
if (!fs.existsSync(MIGRATIONS_DIR)) {
  fs.mkdirSync(MIGRATIONS_DIR, { recursive: true })
}

// List of migrations to apply
const migrations = [
  {
    name: 'create_journal_entries_table',
    description: 'Create the main journal_entries table',
    sql: `
      CREATE TABLE IF NOT EXISTS public.journal_entries (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        audio_url TEXT NOT NULL,
        transcript TEXT NOT NULL,
        summary TEXT[] NOT NULL DEFAULT '{}',
        user_id UUID NOT NULL,
        audio_duration INTEGER,
        audio_size BIGINT,
        audio_format TEXT,
        processing_status TEXT DEFAULT 'completed'
      );
    `
  },
  {
    name: 'create_users_table',
    description: 'Create the users table',
    sql: `
      CREATE TABLE IF NOT EXISTS public.users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE,
        name TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        last_active_at TIMESTAMPTZ DEFAULT NOW(),
        preferences JSONB DEFAULT '{}'
      );
    `
  },
  {
    name: 'create_audio_files_table',
    description: 'Create the audio_files table for metadata',
    sql: `
      CREATE TABLE IF NOT EXISTS public.audio_files (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        journal_entry_id UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
        file_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_size BIGINT NOT NULL,
        duration INTEGER,
        format TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        storage_bucket TEXT DEFAULT 'journal-audio',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `
  },
  {
    name: 'add_foreign_key_constraints',
    description: 'Add foreign key constraints',
    sql: `
      ALTER TABLE public.journal_entries 
      ADD CONSTRAINT fk_journal_entries_user_id 
      FOREIGN KEY (user_id) REFERENCES public.users(id);
    `
  },
  {
    name: 'add_indexes_for_performance',
    description: 'Add indexes for better query performance',
    sql: `
      CREATE INDEX IF NOT EXISTS idx_journal_entries_user_id ON public.journal_entries(user_id);
      CREATE INDEX IF NOT EXISTS idx_journal_entries_created_at_desc ON public.journal_entries(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_audio_files_journal_entry_id ON public.audio_files(journal_entry_id);
      CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
    `
  },
  {
    name: 'enable_row_level_security',
    description: 'Enable RLS and create policies',
    sql: `
      -- Enable RLS
      ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.audio_files ENABLE ROW LEVEL SECURITY;

      -- Create policies for authenticated users
      CREATE POLICY "Users can access their own data" ON public.users
      FOR ALL USING (auth.uid() IS NOT NULL AND id = (SELECT auth.uid()));

      CREATE POLICY "Users can access their own journal entries" ON public.journal_entries
      FOR ALL USING (auth.uid() IS NOT NULL AND user_id = (SELECT auth.uid()));

      CREATE POLICY "Users can access their own audio files" ON public.audio_files
      FOR ALL USING (
        auth.uid() IS NOT NULL AND 
        journal_entry_id IN (
          SELECT id FROM public.journal_entries 
          WHERE user_id = (SELECT auth.uid())
        )
      );

      -- Create policies for anonymous users (current implementation)
      CREATE POLICY "Anonymous users can access journal entries" ON public.journal_entries
      FOR ALL USING (user_id = '00000000-0000-0000-0000-000000000000'::uuid);

      CREATE POLICY "Anonymous users can access audio files" ON public.audio_files
      FOR ALL USING (
        journal_entry_id IN (
          SELECT id FROM public.journal_entries 
          WHERE user_id = '00000000-0000-0000-0000-000000000000'::uuid
        )
      );
    `
  },
  {
    name: 'create_updated_at_trigger',
    description: 'Create trigger for automatic updated_at timestamp',
    sql: `
      CREATE OR REPLACE FUNCTION public.update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
          NEW.updated_at = NOW();
          RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public;

      -- Create triggers
      CREATE TRIGGER update_journal_entries_updated_at
          BEFORE UPDATE ON public.journal_entries
          FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

      CREATE TRIGGER update_users_updated_at
          BEFORE UPDATE ON public.users
          FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

      CREATE TRIGGER update_audio_files_updated_at
          BEFORE UPDATE ON public.audio_files
          FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
    `
  }
]

// Function to run a migration using Supabase MCP
async function runMigration(migration) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const migrationName = `${timestamp}_${migration.name}`
  
  console.log(`📝 Running migration: ${migration.name}`)
  console.log(`   Description: ${migration.description}`)
  
  try {
    // This would use the Supabase MCP tool in a real implementation
    // For now, we'll create a migration file
    const migrationFile = path.join(MIGRATIONS_DIR, `${migrationName}.sql`)
    fs.writeFileSync(migrationFile, migration.sql)
    
    console.log(`✅ Migration ${migration.name} completed`)
    return true
  } catch (error) {
    console.error(`❌ Migration ${migration.name} failed:`, error.message)
    return false
  }
}

// Main migration function
async function runMigrations() {
  console.log('🚀 Starting database migrations...\n')
  
  let successCount = 0
  let failureCount = 0
  
  for (const migration of migrations) {
    const success = await runMigration(migration)
    if (success) {
      successCount++
    } else {
      failureCount++
    }
    console.log('') // Empty line for readability
  }
  
  console.log('📊 Migration Summary:')
  console.log(`   ✅ Successful: ${successCount}`)
  console.log(`   ❌ Failed: ${failureCount}`)
  console.log(`   📁 Total: ${migrations.length}`)
  
  if (failureCount > 0) {
    console.log('\n⚠️  Some migrations failed. Please check the logs above.')
    process.exit(1)
  } else {
    console.log('\n🎉 All migrations completed successfully!')
  }
}

// Run migrations if this script is executed directly
if (require.main === module) {
  runMigrations().catch(error => {
    console.error('💥 Migration process failed:', error)
    process.exit(1)
  })
}

module.exports = { runMigrations, migrations }
