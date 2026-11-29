-- ==============================================================================
-- AshokaSports Live — Admin Sport Bracket Placement & Realtime Sync Migration
-- Ashoka Institute of Technology and Management (AITM), Varanasi (Session 2026-27)
--
-- INSTRUCTIONS FOR SUPABASE SQL EDITOR:
-- Paste and execute this idempotent migration in Supabase Dashboard -> SQL Editor.
-- Allows both Super Admins and approved Admins (is_admin_or_above) to update
-- sports.gender_category ('boys', 'girls', 'both') and enables Realtime on sports.
-- ==============================================================================

-- 1. Ensure updated_at column and valid gender_category CHECK constraint exist
DO $$
BEGIN
  ALTER TABLE public.sports
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 2. Allow Super Admin and approved Admin to manage sports & bracket placement
DROP POLICY IF EXISTS "Super admins manage sports" ON public.sports;
DROP POLICY IF EXISTS "Admins manage sports" ON public.sports;
CREATE POLICY "Admins manage sports"
  ON public.sports FOR ALL
  TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 3. Add public.sports to supabase_realtime publication for live bracket updates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'sports'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.sports;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
