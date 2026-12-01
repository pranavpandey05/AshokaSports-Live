-- =============================================================================
-- AshokaSports Live — Strict 10 / 8 / 5 Medal Points Championship Trigger
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- Ensures departments.total_overall_pts = (gold_count * 10) + (silver_count * 8) + (bronze_count * 5)
-- with zero extra/duplicate match points added.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_standings_from_matches()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.departments d
  SET gold_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 1), 0),
      silver_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 2), 0),
      bronze_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 3), 0),
      total_overall_pts = (
        COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 1), 0) * 10 +
        COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 2), 0) * 8 +
        COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 3), 0) * 5
      ),
      updated_at = now()
  WHERE d.id IS NOT NULL;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.recalculate_standings_from_podium()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.departments d
  SET gold_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 1), 0),
      silver_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 2), 0),
      bronze_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 3), 0),
      total_overall_pts = (
        COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 1), 0) * 10 +
        COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 2), 0) * 8 +
        COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 3), 0) * 5
      ),
      updated_at = now()
  WHERE d.id IS NOT NULL;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Immediately recalculate all 14 department totals strictly from podium_results (10 / 8 / 5)
UPDATE public.departments d
SET gold_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 1), 0),
    silver_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 2), 0),
    bronze_count = COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 3), 0),
    total_overall_pts = (
      COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 1), 0) * 10 +
      COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 2), 0) * 8 +
      COALESCE((SELECT COUNT(*) FROM public.podium_results WHERE department_id = d.id AND position = 3), 0) * 5
    ),
    updated_at = now()
WHERE d.id IS NOT NULL;
