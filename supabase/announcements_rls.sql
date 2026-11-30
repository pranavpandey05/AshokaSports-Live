-- =============================================================================
-- AshokaSports Live — Official Directives / Announcements Table & RLS
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.announcements (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  message TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT 'Update',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row-Level Security
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Public & authenticated users can read active directives; Admins/Super Admins can read all
DROP POLICY IF EXISTS "Public can view active announcements" ON public.announcements;
CREATE POLICY "Public can view active announcements"
  ON public.announcements FOR SELECT
  TO public
  USING (is_active = true OR public.is_admin_or_above());

-- Admin and Super Admin can insert, update, and delete directives
DROP POLICY IF EXISTS "Admins can insert announcements" ON public.announcements;
CREATE POLICY "Admins can insert announcements"
  ON public.announcements FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS "Admins can update announcements" ON public.announcements;
CREATE POLICY "Admins can update announcements"
  ON public.announcements FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS "Admins can delete announcements" ON public.announcements;
CREATE POLICY "Admins can delete announcements"
  ON public.announcements FOR DELETE
  TO authenticated
  USING (public.is_admin_or_above());

-- Enable Realtime broadcasting for live home banner updates
ALTER TABLE public.announcements REPLICA IDENTITY FULL;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
EXCEPTION WHEN duplicate_object THEN
  NULL;
WHEN undefined_object THEN
  NULL;
END $$;

-- Seed default Official Directives if not already present
INSERT INTO public.announcements (id, message, tag, is_active, created_by)
VALUES
  (
    'notice-1',
    'Mandatory prescribed sports dress & valid college ID required for all events (Ref: Ashoka/SAC/Sports/2026-27/003).',
    'Eligibility & Dress Code',
    true,
    'Sports Council'
  ),
  (
    'notice-2',
    'Reporting Time: 30 mins prior for Track & Field; 15 mins prior for Football, Volleyball, Kho-Kho & Indoor games.',
    'Discipline',
    true,
    'Sports Council'
  ),
  (
    'notice-3',
    'All-Sports Medal Points: 1st (Gold) = 10 pts, 2nd (Silver) = 8 pts, 3rd (Bronze) = 5 pts across all sports (including Football & Cricket).',
    'Championship Rules',
    true,
    'Sports Council'
  )
ON CONFLICT (id) DO NOTHING;
