-- =============================================================================
-- AshokaSports Live — Sports Coordinator Role & Pre-Match Notifications
-- Ashoka Institute of Technology and Management (AITM), Varanasi • Session 2026-27
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- 1. Hardened Role Helper Functions (matching user_id OR authenticated JWT email)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE approval_status = 'approved'
      AND role = 'super_admin'
      AND (
        user_id = auth.uid()
        OR (email IS NOT NULL AND lower(email) = lower(coalesce(auth.jwt()->>'email', '')))
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_sports_coordinator_or_above()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE approval_status = 'approved'
      AND role IN ('super_admin', 'sports_coordinator')
      AND (
        user_id = auth.uid()
        OR (email IS NOT NULL AND lower(email) = lower(coalesce(auth.jwt()->>'email', '')))
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_above()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE approval_status = 'approved'
      AND role IN ('super_admin', 'sports_coordinator', 'admin')
      AND (
        user_id = auth.uid()
        OR (email IS NOT NULL AND lower(email) = lower(coalesce(auth.jwt()->>'email', '')))
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_scorer_or_above()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE approval_status = 'approved'
      AND role IN ('super_admin', 'sports_coordinator', 'admin', 'scorer')
      AND (
        user_id = auth.uid()
        OR (email IS NOT NULL AND lower(email) = lower(coalesce(auth.jwt()->>'email', '')))
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_scorer_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT public.is_scorer_or_above();
$$;

CREATE OR REPLACE FUNCTION public.current_user_department_id()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT department_id
  FROM public.user_roles
  WHERE approval_status = 'approved'
    AND (
      user_id = auth.uid()
      OR (email IS NOT NULL AND lower(email) = lower(coalesce(auth.jwt()->>'email', '')))
    )
  LIMIT 1;
$$;

-- 2. Allow 'sports_coordinator' in user_roles.role check constraint if present
DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  SELECT c.conname INTO constraint_name
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  JOIN pg_namespace n ON t.relnamespace = n.oid
  WHERE n.nspname = 'public'
    AND t.relname = 'user_roles'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%role%';

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.user_roles DROP CONSTRAINT %I', constraint_name);
    ALTER TABLE public.user_roles
      ADD CONSTRAINT user_roles_role_check
      CHECK (role IN ('super_admin', 'sports_coordinator', 'admin', 'scorer'));
  END IF;
END $$;

-- 3. Matches RLS: Public read; Scorers update unlocked matches;
--    Fixture scheduling, editing, lock/unlock & deletion restricted to Sports Coordinators & Super Admins
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view matches" ON public.matches;
CREATE POLICY "Public can view matches"
  ON public.matches FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage matches" ON public.matches;
DROP POLICY IF EXISTS "Authorized scorers and admins can insert matches" ON public.matches;
DROP POLICY IF EXISTS "Sports Coordinators and Super Admins can insert matches" ON public.matches;
CREATE POLICY "Sports Coordinators and Super Admins can insert matches"
  ON public.matches FOR INSERT
  TO authenticated
  WITH CHECK (public.is_sports_coordinator_or_above());

DROP POLICY IF EXISTS "Scorers can update unlocked matches; Admins can update all" ON public.matches;
DROP POLICY IF EXISTS "Scorers can update unlocked matches" ON public.matches;
DROP POLICY IF EXISTS "Sports Coordinators manage all matches; Scorers update unlocked" ON public.matches;
CREATE POLICY "Sports Coordinators manage all matches; Scorers update unlocked"
  ON public.matches FOR UPDATE
  TO authenticated
  USING (
    public.is_sports_coordinator_or_above()
    OR (public.is_scorer_or_above() AND is_locked = false)
  )
  WITH CHECK (
    public.is_sports_coordinator_or_above()
    OR (public.is_scorer_or_above() AND is_locked = false)
  );

DROP POLICY IF EXISTS "Super admins can delete matches" ON public.matches;
DROP POLICY IF EXISTS "Admins and super admins can delete matches" ON public.matches;
DROP POLICY IF EXISTS "Sports Coordinators and Super Admins can delete matches" ON public.matches;
CREATE POLICY "Sports Coordinators and Super Admins can delete matches"
  ON public.matches FOR DELETE
  TO authenticated
  USING (public.is_sports_coordinator_or_above());

-- 4. Pre-Match Notifications & Reminders Table (Idempotent)
CREATE TABLE IF NOT EXISTS public.match_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id TEXT REFERENCES public.matches(id) ON DELETE CASCADE,
  department_code TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL DEFAULT 'pre_match_reminder',
  squad_readiness TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  scheduled_for TIMESTAMPTZ,
  is_read BOOLEAN NOT NULL DEFAULT false,
  webhook_dispatched BOOLEAN NOT NULL DEFAULT false,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure match_id is TEXT matching public.matches(id) if table already existed
DO $$
DECLARE
  col_type TEXT;
BEGIN
  SELECT data_type INTO col_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'match_notifications'
    AND column_name = 'match_id';

  IF col_type IS NOT NULL AND col_type <> 'text' THEN
    ALTER TABLE public.match_notifications
      DROP CONSTRAINT IF EXISTS match_notifications_match_id_fkey;
    ALTER TABLE public.match_notifications
      ALTER COLUMN match_id TYPE TEXT USING match_id::text;
    ALTER TABLE public.match_notifications
      ADD CONSTRAINT match_notifications_match_id_fkey
      FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Ensure columns exist if table was created by an earlier migration
ALTER TABLE public.match_notifications
  ADD COLUMN IF NOT EXISTS squad_readiness TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS webhook_dispatched BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_by TEXT;

CREATE INDEX IF NOT EXISTS idx_match_notifications_dept_created
  ON public.match_notifications (department_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_match_notifications_match_id
  ON public.match_notifications (match_id);

ALTER TABLE public.match_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view match notifications" ON public.match_notifications;
CREATE POLICY "Public can view match notifications"
  ON public.match_notifications FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Coordinators can insert match notifications" ON public.match_notifications;
CREATE POLICY "Coordinators can insert match notifications"
  ON public.match_notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_sports_coordinator_or_above()
    OR (
      public.is_admin_or_above()
      AND upper(department_code) = upper(coalesce(public.current_user_department_id(), ''))
    )
  );

DROP POLICY IF EXISTS "Coordinators can update match notifications" ON public.match_notifications;
CREATE POLICY "Coordinators can update match notifications"
  ON public.match_notifications FOR UPDATE
  TO authenticated
  USING (
    public.is_sports_coordinator_or_above()
    OR (
      public.is_admin_or_above()
      AND (
        upper(department_code) = upper(coalesce(public.current_user_department_id(), ''))
        OR upper(department_code) = 'ALL'
      )
    )
  )
  WITH CHECK (
    public.is_sports_coordinator_or_above()
    OR (
      public.is_admin_or_above()
      AND (
        upper(department_code) = upper(coalesce(public.current_user_department_id(), ''))
        OR upper(department_code) = 'ALL'
      )
    )
  );

DROP POLICY IF EXISTS "Sports Coordinators can delete match notifications" ON public.match_notifications;
CREATE POLICY "Sports Coordinators can delete match notifications"
  ON public.match_notifications FOR DELETE
  TO authenticated
  USING (public.is_sports_coordinator_or_above());

-- 5. Enable Realtime on public.match_notifications safely
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.match_notifications;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END $$;
