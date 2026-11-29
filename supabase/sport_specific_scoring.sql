-- ==============================================================================
-- AshokaSports Live — Sport-Specific Live Scorecards & Scoring State Migration
-- Ashoka Institute of Technology and Management (AITM), Varanasi • Session 2026-27
--
-- Adds structured sport-specific state (`match_state` JSONB) and Cricket
-- overs configuration (`total_overs` INTEGER) to `public.matches`, while
-- preserving all 10 / 8 / 5 medal points triggers, pg_safeupdate WHERE clauses,
-- and existing 3-tier RLS policies.
--
-- INSTRUCTIONS FOR SUPABASE SQL EDITOR:
-- Paste this script into Supabase Dashboard -> SQL Editor and click Run.
-- Safe and idempotent to run multiple times.
-- ==============================================================================

-- 1. Add total_overs & match_state columns to public.matches safely
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS total_overs INTEGER;

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS match_state JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Add positive overs check constraint safely
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_matches_total_overs_positive'
  ) THEN
    ALTER TABLE public.matches
      ADD CONSTRAINT chk_matches_total_overs_positive
      CHECK (total_overs IS NULL OR (total_overs >= 1 AND total_overs <= 100));
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 3. Create GIN index on match_state for efficient querying if needed
CREATE INDEX IF NOT EXISTS idx_matches_match_state_gin
  ON public.matches USING gin (match_state);

-- 4. Ensure Realtime publication & REPLICA IDENTITY FULL remain active for matches
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;
EXCEPTION WHEN duplicate_object THEN
  NULL;
WHEN undefined_object THEN
  NULL;
END $$;

ALTER TABLE public.matches REPLICA IDENTITY FULL;
