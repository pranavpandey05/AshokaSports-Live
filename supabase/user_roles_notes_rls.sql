-- =============================================================================
-- AshokaSports Live — user_roles.notes Credential Hint Column & RLS Safety
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- 1. Ensure public.user_roles has a nullable `notes` text column
ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- 2. Ensure RLS is enabled on public.user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. Helper function safety (idempotent)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
      AND approval_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_above()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role IN ('super_admin', 'admin')
      AND approval_status = 'approved'
  );
$$;

-- 4. Restrict SELECT on public.user_roles (including `notes`) from anon/student users.
--    Only the authenticated user (own row), Super Admin (all rows), or Admin (scorer rows) can read.
DROP POLICY IF EXISTS "View user roles policy" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;
CREATE POLICY "View user roles policy"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_super_admin()
    OR (public.is_admin_or_above() AND role = 'scorer')
  );

-- 5. Allow Super Admin to insert new admin/scorer roles directly (including `notes`),
--    and authenticated users to submit pending access requests.
DROP POLICY IF EXISTS "Users can request access or super admin can insert" ON public.user_roles;
CREATE POLICY "Users can request access or super admin can insert"
  ON public.user_roles FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      user_id = auth.uid()
      AND role IN ('admin', 'scorer')
      AND approval_status = 'pending'
    )
  );

-- 6. Allow Super Admin to update any user_roles row (including `notes`),
--    and Admin to update scorer rows only.
DROP POLICY IF EXISTS "Super admins and admins can update user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins manage user roles" ON public.user_roles;
CREATE POLICY "Super admins and admins can update user roles"
  ON public.user_roles FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_admin_or_above() AND role = 'scorer')
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_admin_or_above() AND role = 'scorer')
  );

-- 7. Revoke any accidental anon access to user_roles
REVOKE ALL ON public.user_roles FROM anon;
