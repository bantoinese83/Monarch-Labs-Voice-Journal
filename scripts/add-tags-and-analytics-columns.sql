-- Migration to add auto-tagging and enhanced analytics columns to journal_entries table
-- Run this in your Supabase SQL editor

-- Add auto-tagging columns
ALTER TABLE journal_entries 
ADD COLUMN IF NOT EXISTS mood_tags TEXT[],
ADD COLUMN IF NOT EXISTS gratitude_tags TEXT[],
ADD COLUMN IF NOT EXISTS goal_tags TEXT[],
ADD COLUMN IF NOT EXISTS theme_tags TEXT[],
ADD COLUMN IF NOT EXISTS overall_sentiment TEXT;

-- Add enhanced analytics columns
ALTER TABLE journal_entries 
ADD COLUMN IF NOT EXISTS emotional_tone TEXT,
ADD COLUMN IF NOT EXISTS key_themes TEXT[],
ADD COLUMN IF NOT EXISTS personal_growth TEXT[],
ADD COLUMN IF NOT EXISTS action_items TEXT[],
ADD COLUMN IF NOT EXISTS mood_score INTEGER;

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_journal_entries_mood_tags ON journal_entries USING GIN (mood_tags);
CREATE INDEX IF NOT EXISTS idx_journal_entries_gratitude_tags ON journal_entries USING GIN (gratitude_tags);
CREATE INDEX IF NOT EXISTS idx_journal_entries_goal_tags ON journal_entries USING GIN (goal_tags);
CREATE INDEX IF NOT EXISTS idx_journal_entries_theme_tags ON journal_entries USING GIN (theme_tags);
CREATE INDEX IF NOT EXISTS idx_journal_entries_overall_sentiment ON journal_entries (overall_sentiment);
CREATE INDEX IF NOT EXISTS idx_journal_entries_mood_score ON journal_entries (mood_score);

-- Add comments for documentation
COMMENT ON COLUMN journal_entries.mood_tags IS 'Auto-generated mood tags (e.g., happy, sad, anxious)';
COMMENT ON COLUMN journal_entries.gratitude_tags IS 'Auto-generated gratitude tags (e.g., grateful, thankful)';
COMMENT ON COLUMN journal_entries.goal_tags IS 'Auto-generated goal tags (e.g., goal, aspiration, plan)';
COMMENT ON COLUMN journal_entries.theme_tags IS 'Auto-generated theme tags (e.g., work, family, health)';
COMMENT ON COLUMN journal_entries.overall_sentiment IS 'Overall sentiment: positive, negative, neutral, mixed';
COMMENT ON COLUMN journal_entries.emotional_tone IS 'AI-analyzed emotional tone of the entry';
COMMENT ON COLUMN journal_entries.key_themes IS 'AI-identified key themes in the entry';
COMMENT ON COLUMN journal_entries.personal_growth IS 'AI-identified personal growth insights';
COMMENT ON COLUMN journal_entries.action_items IS 'AI-identified actionable items from the entry';
COMMENT ON COLUMN journal_entries.mood_score IS 'Mood score from 1-10 (1=struggling, 10=excellent)';

-- Update RLS policies to include new columns (if needed)
-- The existing policies should already cover these columns since they're part of the journal_entries table
