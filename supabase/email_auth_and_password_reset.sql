-- =============================================================================
-- AshokaSports Live — Real Email Auth, Case-Insensitive Role Binding & RLS
-- Ashoka Institute of Technology and Management (AITM), Varanasi • Session 2026-27
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- 1. Ensure user_roles.email exists and add case-insensitive email index
ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS email TEXT;

CREATE INDEX IF NOT EXISTS idx_user_roles_lower_email
  ON public.user_roles (lower(email));

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id
  ON public.user_roles (user_id);

-- 2. Normalize existing emails to lowercase where non-null
UPDATE public.user_roles
SET email = lower(trim(email))
WHERE email IS NOT NULL
  AND email <> lower(trim(email));

-- 3. Role Helper Functions matching either auth.uid() OR lower(email)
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

-- 4. Allow authenticated users to read their own role row by user_id OR JWT email,
--    and bind user_id on first sign-in if pre-assigned by email
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own role by uid or email" ON public.user_roles;
CREATE POLICY "Users can view own role by uid or email"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR (email IS NOT NULL AND lower(email) = lower(coalesce(auth.jwt()->>'email', '')))
    OR public.is_admin_or_above()
  );

DROP POLICY IF EXISTS "Users can bind own user_id on email match" ON public.user_roles;
CREATE POLICY "Users can bind own user_id on email match"
  ON public.user_roles FOR UPDATE
  TO authenticated
  USING (
    user_id IS NULL
    AND email IS NOT NULL
    AND lower(email) = lower(coalesce(auth.jwt()->>'email', ''))
  )
  WITH CHECK (
    user_id = auth.uid()
    AND email IS NOT NULL
    AND lower(email) = lower(coalesce(auth.jwt()->>'email', ''))
  );
