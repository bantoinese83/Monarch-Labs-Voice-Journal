import { supabase } from './supabase'
import { errorLogger, ErrorType, ErrorSeverity } from './error-logger'

export interface Migration {
  version: string
  name: string
  up: string
  down: string
  description: string
}

// Migration registry
export const migrations: Migration[] = [
  {
    version: '20250108000001',
    name: 'create_journal_entries_table',
    description: 'Create the main journal_entries table',
    up: `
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
    `,
    down: `
      DROP TABLE IF EXISTS public.journal_entries;
    `,
  },
  {
    version: '20250108000002',
    name: 'create_users_table',
    description: 'Create the users table',
    up: `
      CREATE TABLE IF NOT EXISTS public.users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE,
        name TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        last_active_at TIMESTAMPTZ DEFAULT NOW(),
        preferences JSONB DEFAULT '{}'
      );
    `,
    down: `
      DROP TABLE IF EXISTS public.users;
    `,
  },
  {
    version: '20250108000003',
    name: 'create_audio_files_table',
    description: 'Create the audio_files table for metadata',
    up: `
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
    `,
    down: `
      DROP TABLE IF EXISTS public.audio_files;
    `,
  },
  {
    version: '20250108000004',
    name: 'add_foreign_key_constraints',
    description: 'Add foreign key constraints',
    up: `
      ALTER TABLE public.journal_entries 
      ADD CONSTRAINT fk_journal_entries_user_id 
      FOREIGN KEY (user_id) REFERENCES public.users(id);
    `,
    down: `
      ALTER TABLE public.journal_entries 
      DROP CONSTRAINT IF EXISTS fk_journal_entries_user_id;
    `,
  },
  {
    version: '20250108000005',
    name: 'add_indexes_for_performance',
    description: 'Add indexes for better query performance',
    up: `
      CREATE INDEX IF NOT EXISTS idx_journal_entries_user_id ON public.journal_entries(user_id);
      CREATE INDEX IF NOT EXISTS idx_journal_entries_created_at_desc ON public.journal_entries(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_audio_files_journal_entry_id ON public.audio_files(journal_entry_id);
      CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
    `,
    down: `
      DROP INDEX IF EXISTS idx_journal_entries_user_id;
      DROP INDEX IF EXISTS idx_journal_entries_created_at_desc;
      DROP INDEX IF EXISTS idx_audio_files_journal_entry_id;
      DROP INDEX IF EXISTS idx_users_email;
    `,
  },
  {
    version: '20250108000006',
    name: 'enable_row_level_security',
    description: 'Enable RLS and create policies',
    up: `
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
    `,
    down: `
      -- Drop policies
      DROP POLICY IF EXISTS "Users can access their own data" ON public.users;
      DROP POLICY IF EXISTS "Users can access their own journal entries" ON public.journal_entries;
      DROP POLICY IF EXISTS "Users can access their own audio files" ON public.audio_files;
      DROP POLICY IF EXISTS "Anonymous users can access journal entries" ON public.journal_entries;
      DROP POLICY IF EXISTS "Anonymous users can access audio files" ON public.audio_files;

      -- Disable RLS
      ALTER TABLE public.journal_entries DISABLE ROW LEVEL SECURITY;
      ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
      ALTER TABLE public.audio_files DISABLE ROW LEVEL SECURITY;
    `,
  },
  {
    version: '20250108000007',
    name: 'create_updated_at_trigger',
    description: 'Create trigger for automatic updated_at timestamp',
    up: `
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
    `,
    down: `
      DROP TRIGGER IF EXISTS update_journal_entries_updated_at ON public.journal_entries;
      DROP TRIGGER IF EXISTS update_users_updated_at ON public.users;
      DROP TRIGGER IF EXISTS update_audio_files_updated_at ON public.audio_files;
      DROP FUNCTION IF EXISTS public.update_updated_at_column();
    `,
  },
]

// Migration tracking table
const MIGRATIONS_TABLE = 'schema_migrations'

export class MigrationRunner {
  private static instance: MigrationRunner

  private constructor() {}

  public static getInstance(): MigrationRunner {
    if (!MigrationRunner.instance) {
      MigrationRunner.instance = new MigrationRunner()
    }
    return MigrationRunner.instance
  }

  // Initialize migrations table
  private async initializeMigrationsTable(): Promise<void> {
    try {
      await supabase.rpc('exec_sql', {
        sql: `
          CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
            version VARCHAR(255) PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            executed_at TIMESTAMPTZ DEFAULT NOW()
          );
        `,
      })
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.HIGH,
          { code: 'MIGRATION_TABLE_INIT_FAILED' }
        )
      )
      throw error
    }
  }

  // Get applied migrations
  private async getAppliedMigrations(): Promise<string[]> {
    try {
      const { data, error } = await supabase
        .from(MIGRATIONS_TABLE)
        .select('version')
        .order('version')

      if (error) {
        throw error
      }

      return data?.map(row => row.version) || []
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.HIGH,
          { code: 'GET_APPLIED_MIGRATIONS_FAILED' }
        )
      )
      return []
    }
  }

  // Apply a single migration
  private async applyMigration(migration: Migration): Promise<void> {
    try {
      // Execute the migration SQL
      await supabase.rpc('exec_sql', {
        sql: migration.up,
      })

      // Record the migration
      await supabase
        .from(MIGRATIONS_TABLE)
        .insert({
          version: migration.version,
          name: migration.name,
          description: migration.description,
        })

      errorLogger.logInfo(`Migration applied: ${migration.name}`, {
        version: migration.version,
      })
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.HIGH,
          { 
            code: 'MIGRATION_APPLY_FAILED',
            context: { migration: migration.name, version: migration.version }
          }
        )
      )
      throw error
    }
  }

  // Run all pending migrations
  public async runMigrations(): Promise<void> {
    try {
      await this.initializeMigrationsTable()
      
      const appliedMigrations = await this.getAppliedMigrations()
      const pendingMigrations = migrations.filter(
        migration => !appliedMigrations.includes(migration.version)
      )

      if (pendingMigrations.length === 0) {
        errorLogger.logInfo('No pending migrations to run')
        return
      }

      errorLogger.logInfo(`Running ${pendingMigrations.length} pending migrations`)

      for (const migration of pendingMigrations) {
        await this.applyMigration(migration)
      }

      errorLogger.logInfo('All migrations completed successfully')
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.CRITICAL,
          { code: 'MIGRATION_RUN_FAILED' }
        )
      )
      throw error
    }
  }

  // Rollback last migration
  public async rollbackLastMigration(): Promise<void> {
    try {
      const appliedMigrations = await this.getAppliedMigrations()
      
      if (appliedMigrations.length === 0) {
        errorLogger.logInfo('No migrations to rollback')
        return
      }

      const lastMigrationVersion = appliedMigrations[appliedMigrations.length - 1]
      const migration = migrations.find(m => m.version === lastMigrationVersion)
      
      if (!migration) {
        throw new Error(`Migration not found: ${lastMigrationVersion}`)
      }

      // Execute rollback SQL
      await supabase.rpc('exec_sql', {
        sql: migration.down,
      })

      // Remove migration record
      await supabase
        .from(MIGRATIONS_TABLE)
        .delete()
        .eq('version', lastMigrationVersion)

      errorLogger.logInfo(`Migration rolled back: ${migration.name}`)
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.HIGH,
          { code: 'MIGRATION_ROLLBACK_FAILED' }
        )
      )
      throw error
    }
  }

  // Get migration status
  public async getMigrationStatus(): Promise<{
    applied: string[]
    pending: string[]
    total: number
  }> {
    try {
      const appliedMigrations = await this.getAppliedMigrations()
      const pendingMigrations = migrations
        .filter(migration => !appliedMigrations.includes(migration.version))
        .map(migration => migration.version)

      return {
        applied: appliedMigrations,
        pending: pendingMigrations,
        total: migrations.length,
      }
    } catch (error) {
      errorLogger.logError(
        errorLogger.createError(
          error instanceof Error ? error.message : 'Unknown error',
          ErrorType.DATABASE,
          ErrorSeverity.MEDIUM,
          { code: 'MIGRATION_STATUS_FAILED' }
        )
      )
      return {
        applied: [],
        pending: migrations.map(m => m.version),
        total: migrations.length,
      }
    }
  }
}

// Export singleton instance
export const migrationRunner = MigrationRunner.getInstance()
