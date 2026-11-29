-- =============================================================================
-- AshokaSports Live — Departmental Admin Scoped Player & Lineup RLS
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.current_user_department_id()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT department_id
  FROM public.user_roles
  WHERE user_id = auth.uid()
    AND approval_status = 'approved'
  LIMIT 1;
$$;

-- Allow Departmental Admins to insert/update/delete players strictly in their own department
DROP POLICY IF EXISTS "Scorers and Admins can insert players" ON public.players;
CREATE POLICY "Scorers and Admins can insert players"
  ON public.players FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_admin_or_above()
      AND department_id = public.current_user_department_id()
    )
    OR public.is_scorer_or_admin()
  );

DROP POLICY IF EXISTS "Admins can update and delete players" ON public.players;
CREATE POLICY "Admins can update and delete players"
  ON public.players FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR (
      public.is_admin_or_above()
      AND department_id = public.current_user_department_id()
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_admin_or_above()
      AND department_id = public.current_user_department_id()
    )
  );

DROP POLICY IF EXISTS "Admins can delete players" ON public.players;
CREATE POLICY "Admins can delete players"
  ON public.players FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin()
    OR (
      public.is_admin_or_above()
      AND department_id = public.current_user_department_id()
    )
  );
