-- =============================================================================
-- AshokaSports Live — Match-Specific Scorer Access Requests & RLS Enforcement
-- Ashoka Institute of Technology and Management (AITM), Varanasi • Session 2026-27
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- 1. Add assigned scorer columns to public.matches
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS assigned_scorer_id UUID,
  ADD COLUMN IF NOT EXISTS assigned_scorer_email TEXT,
  ADD COLUMN IF NOT EXISTS assigned_scorer_name TEXT;

CREATE INDEX IF NOT EXISTS idx_matches_assigned_scorer_id
  ON public.matches (assigned_scorer_id);

-- 2. Create public.match_scorer_requests (match_id is TEXT to match public.matches(id))
CREATE TABLE IF NOT EXISTS public.match_scorer_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id TEXT NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  scorer_id UUID NOT NULL,
  scorer_email TEXT NOT NULL,
  scorer_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_match_scorer_requests_match_id
  ON public.match_scorer_requests (match_id);

CREATE INDEX IF NOT EXISTS idx_match_scorer_requests_scorer_id
  ON public.match_scorer_requests (scorer_id);

CREATE INDEX IF NOT EXISTS idx_match_scorer_requests_status
  ON public.match_scorer_requests (status);

-- Prevent duplicate pending requests by the same scorer for the same match
CREATE UNIQUE INDEX IF NOT EXISTS idx_match_scorer_requests_unique_pending
  ON public.match_scorer_requests (match_id, scorer_id)
  WHERE status = 'pending';

-- 3. Enable RLS on public.match_scorer_requests
ALTER TABLE public.match_scorer_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scorers view own requests and coordinators view all" ON public.match_scorer_requests;
CREATE POLICY "Scorers view own requests and coordinators view all"
  ON public.match_scorer_requests FOR SELECT
  TO authenticated
  USING (
    scorer_id = auth.uid()
    OR public.is_sports_coordinator_or_above()
  );

DROP POLICY IF EXISTS "Approved scorers can request match access" ON public.match_scorer_requests;
CREATE POLICY "Approved scorers can request match access"
  ON public.match_scorer_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_scorer_or_above()
    AND scorer_id = auth.uid()
    AND status = 'pending'
  );

DROP POLICY IF EXISTS "Sports coordinators and super admins manage scorer requests" ON public.match_scorer_requests;
CREATE POLICY "Sports coordinators and super admins manage scorer requests"
  ON public.match_scorer_requests FOR UPDATE
  TO authenticated
  USING (public.is_sports_coordinator_or_above())
  WITH CHECK (public.is_sports_coordinator_or_above());

DROP POLICY IF EXISTS "Sports coordinators and super admins delete scorer requests" ON public.match_scorer_requests;
CREATE POLICY "Sports coordinators and super admins delete scorer requests"
  ON public.match_scorer_requests FOR DELETE
  TO authenticated
  USING (public.is_sports_coordinator_or_above());

-- 4. Enforce strict match update RLS:
--    Sports Coordinators & Super Admins can update any match;
--    Scorers can ONLY update unlocked matches where assigned_scorer_id = auth.uid()
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scorers and admins can update matches" ON public.matches;
DROP POLICY IF EXISTS "Assigned scorers or coordinators can update matches" ON public.matches;
CREATE POLICY "Assigned scorers or coordinators can update matches"
  ON public.matches FOR UPDATE
  TO authenticated
  USING (
    public.is_sports_coordinator_or_above()
    OR (
      public.is_scorer_or_above()
      AND assigned_scorer_id = auth.uid()
      AND COALESCE(is_locked, false) = false
    )
  )
  WITH CHECK (
    public.is_sports_coordinator_or_above()
    OR (
      public.is_scorer_or_above()
      AND assigned_scorer_id = auth.uid()
    )
  );

-- 5. Enforce strict score_events RLS if score_events table exists
DO $$
BEGIN
  IF to_regclass('public.score_events') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.score_events ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Assigned scorers or coordinators can insert score events" ON public.score_events';
    EXECUTE $p$
      CREATE POLICY "Assigned scorers or coordinators can insert score events"
        ON public.score_events FOR INSERT
        TO authenticated
        WITH CHECK (
          public.is_sports_coordinator_or_above()
          OR EXISTS (
            SELECT 1 FROM public.matches m
            WHERE m.id = score_events.match_id
              AND m.assigned_scorer_id = auth.uid()
              AND COALESCE(m.is_locked, false) = false
          )
        )
    $p$;
  END IF;
END $$;

-- 6. Enable Supabase Realtime for match_scorer_requests
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'match_scorer_requests'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.match_scorer_requests;
    END IF;
  END IF;
END $$;
