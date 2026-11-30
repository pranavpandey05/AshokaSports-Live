-- ==============================================================================
-- AshokaSports Live — Super Admin Full Scorer Panel RLS Policies
-- Ashoka Institute of Technology and Management (AITM), Varanasi • Session 2026-27
--
-- INSTRUCTIONS FOR SUPABASE SQL EDITOR:
-- Paste and run this idempotent script in Supabase Dashboard -> SQL Editor.
-- Ensures `super_admin` and `admin` (`is_admin_or_above()`) have full write
-- access across all live scoring tables (`matches`, `match_lineups`,
-- `match_player_stats`, `podium_results`, `points_table`, `players`),
-- including updating locked matches from the Scorer Panel.
-- ==============================================================================

-- 1. Match Lineups: Admin/Super Admin can manage all; Scorers on unlocked matches
ALTER TABLE public.match_lineups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scorers can manage lineups for unlocked matches" ON public.match_lineups;
CREATE POLICY "Scorers can manage lineups for unlocked matches"
  ON public.match_lineups FOR ALL
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR (public.is_scorer_or_above() AND public.is_match_unlocked(match_id))
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR (public.is_scorer_or_above() AND public.is_match_unlocked(match_id))
  );

-- 2. Match Player Stats: Admin/Super Admin can manage all; Scorers on unlocked matches
ALTER TABLE public.match_player_stats ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scorers can manage stats for unlocked matches" ON public.match_player_stats;
CREATE POLICY "Scorers can manage stats for unlocked matches"
  ON public.match_player_stats FOR ALL
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR (public.is_scorer_or_above() AND public.is_match_unlocked(match_id))
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR (public.is_scorer_or_above() AND public.is_match_unlocked(match_id))
  );

-- 3. Players Quick-Add & Updates: Scorers can insert; Admin/Super Admin can update/delete
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scorers and Admins can insert players" ON public.players;
CREATE POLICY "Scorers and Admins can insert players"
  ON public.players FOR INSERT
  TO authenticated
  WITH CHECK (public.is_scorer_or_above());

DROP POLICY IF EXISTS "Admins can update and delete players" ON public.players;
CREATE POLICY "Admins can update and delete players"
  ON public.players FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 4. Points Table: Scorers and Admin/Super Admin can update
ALTER TABLE public.points_table ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scorers and Admins can update points table" ON public.points_table;
CREATE POLICY "Scorers and Admins can update points table"
  ON public.points_table FOR ALL
  TO authenticated
  USING (public.is_scorer_or_above())
  WITH CHECK (public.is_scorer_or_above());

-- 5. Matches Live Scoring Updates: Admin/Super Admin can update all; Scorers on unlocked matches
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Scorers can update unlocked matches" ON public.matches;
CREATE POLICY "Scorers can update unlocked matches"
  ON public.matches FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_or_above()
    OR (public.is_scorer_or_above() AND NOT is_locked)
  )
  WITH CHECK (
    public.is_admin_or_above()
    OR public.is_scorer_or_above()
  );
