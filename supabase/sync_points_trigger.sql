-- ==============================================================================
-- AshokaSports Live — Match Completion & Standings Synchronization Trigger
-- Ashoka Institute of Technology and Management (AITM), Varanasi
-- Session 2026-27 • Idempotent Points Table & Department Tally Recomputation
--
-- INSTRUCTIONS FOR SUPABASE SQL EDITOR:
-- Paste this script into your Supabase Dashboard -> SQL Editor and click Run.
-- Safe to execute repeatedly without duplicating points or creating conflicts.
-- ==============================================================================

-- 1. Numeric score extraction helper (handles strings like "142/6", "3", "2-1", etc.)
CREATE OR REPLACE FUNCTION public.parse_score_numeric(val TEXT)
RETURNS NUMERIC AS $$
BEGIN
  IF val IS NULL OR trim(val) = '' OR trim(val) = '-' OR lower(trim(val)) LIKE '%yet%' THEN
    RETURN 0;
  END IF;
  -- Extract leading numeric digits
  IF val ~ '^[0-9]+' THEN
    RETURN substring(val from '^[0-9]+')::numeric;
  END IF;
  RETURN 0;
EXCEPTION WHEN OTHERS THEN
  RETURN 0;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 2. Master function to recalculate points_table and departments.total_overall_pts
CREATE OR REPLACE FUNCTION public.recalculate_standings_from_matches()
RETURNS TRIGGER AS $$
DECLARE
  v_sport_id TEXT;
  v_bracket_gender TEXT;
  v_win_pts NUMERIC := 3;
  v_draw_pts NUMERIC := 1;
  v_loss_pts NUMERIC := 0;
  r_dept RECORD;
  v_played INT;
  v_won INT;
  v_drawn INT;
  v_lost INT;
  v_score_for NUMERIC;
  v_score_against NUMERIC;
  v_score_diff NUMERIC;
  v_total_points NUMERIC;
  v_stage_norm TEXT;
  v_winner_dept_id TEXT;
  v_team_a_dept_id TEXT;
  v_team_b_dept_id TEXT;
  v_loser_dept_id TEXT;
BEGIN
  -- Identify affected sport and bracket gender
  IF TG_OP = 'DELETE' THEN
    v_sport_id := OLD.sport_id;
    v_bracket_gender := OLD.bracket_gender;
  ELSE
    v_sport_id := NEW.sport_id;
    v_bracket_gender := NEW.bracket_gender;
  END IF;

  -- Resolve canonical sport ID and sport win/draw/loss points
  SELECT s.id, COALESCE(s.win_pts, 3), COALESCE(s.draw_pts, 1), COALESCE(s.loss_pts, 0)
  INTO v_sport_id, v_win_pts, v_draw_pts, v_loss_pts
  FROM sports s
  WHERE s.id = v_sport_id OR s.name = v_sport_id
  LIMIT 1;

  -- Sync Final (Gold = 10, Silver = 8) & 3rd Position Match (Bronze = 5) to podium_results
  IF TG_OP IN ('INSERT', 'UPDATE')
     AND v_sport_id IS NOT NULL
     AND v_bracket_gender IS NOT NULL
     AND NEW.status = 'completed'
     AND NEW.winner_id IS NOT NULL
     AND NEW.winner_id != ''
     AND lower(NEW.winner_id) != 'draw' THEN

    v_stage_norm := lower(trim(COALESCE(NEW.stage_label, '')));

    SELECT id INTO v_winner_dept_id
    FROM departments
    WHERE id = NEW.winner_id OR short_code = NEW.winner_id
    LIMIT 1;

    SELECT id INTO v_team_a_dept_id
    FROM departments
    WHERE id = NEW.team_a_id OR short_code = NEW.team_a_id
    LIMIT 1;

    SELECT id INTO v_team_b_dept_id
    FROM departments
    WHERE id = NEW.team_b_id OR short_code = NEW.team_b_id
    LIMIT 1;

    IF v_winner_dept_id IS NOT NULL THEN
      v_loser_dept_id := CASE
        WHEN v_winner_dept_id = v_team_a_dept_id THEN v_team_b_dept_id
        WHEN v_winner_dept_id = v_team_b_dept_id THEN v_team_a_dept_id
        ELSE NULL
      END;

      IF v_stage_norm IN ('final', 'finals', 'grand final') THEN
        DELETE FROM public.podium_results
        WHERE sport_id = v_sport_id
          AND bracket_gender = v_bracket_gender
          AND position = 1;

        INSERT INTO public.podium_results (
          sport_id, bracket_gender, position, department_id, performance_mark, awarded_pts
        ) VALUES (
          v_sport_id, v_bracket_gender, 1, v_winner_dept_id,
          COALESCE(NEW.result_note, 'Final Champion (Gold)'), 10
        );

        IF v_loser_dept_id IS NOT NULL AND v_loser_dept_id != v_winner_dept_id THEN
          DELETE FROM public.podium_results
          WHERE sport_id = v_sport_id
            AND bracket_gender = v_bracket_gender
            AND position = 2;

          INSERT INTO public.podium_results (
            sport_id, bracket_gender, position, department_id, performance_mark, awarded_pts
          ) VALUES (
            v_sport_id, v_bracket_gender, 2, v_loser_dept_id,
            COALESCE(NEW.result_note, 'Final Runner-up (Silver)'), 8
          );
        END IF;
      ELSIF v_stage_norm IN ('3rd position match', '3rd place match', '3rd place playoff', 'bronze medal match') THEN
        DELETE FROM public.podium_results
        WHERE sport_id = v_sport_id
          AND bracket_gender = v_bracket_gender
          AND position = 3;

        INSERT INTO public.podium_results (
          sport_id, bracket_gender, position, department_id, performance_mark, awarded_pts
        ) VALUES (
          v_sport_id, v_bracket_gender, 3, v_winner_dept_id,
          COALESCE(NEW.result_note, '3rd Position Match Winner (Bronze)'), 5
        );
      END IF;
    END IF;
  END IF;

  IF v_sport_id IS NOT NULL AND v_bracket_gender IS NOT NULL THEN
    -- Loop over every registered department
    FOR r_dept IN SELECT id, short_code FROM departments LOOP
      -- Aggregate match statistics from all COMPLETED matches
      SELECT
        COUNT(*),
        COUNT(*) FILTER (WHERE (m.winner_id = r_dept.id OR m.winner_id = r_dept.short_code)),
        COUNT(*) FILTER (WHERE m.winner_id IS NULL OR m.winner_id = '' OR lower(m.winner_id) = 'draw'),
        COUNT(*) FILTER (WHERE m.winner_id IS NOT NULL AND m.winner_id != '' AND lower(m.winner_id) != 'draw' AND m.winner_id != r_dept.id AND m.winner_id != r_dept.short_code),
        COALESCE(SUM(CASE WHEN (m.team_a_id = r_dept.id OR m.team_a_id = r_dept.short_code) THEN public.parse_score_numeric(m.team_a_score) ELSE public.parse_score_numeric(m.team_b_score) END), 0),
        COALESCE(SUM(CASE WHEN (m.team_a_id = r_dept.id OR m.team_a_id = r_dept.short_code) THEN public.parse_score_numeric(m.team_b_score) ELSE public.parse_score_numeric(m.team_a_score) END), 0)
      INTO
        v_played, v_won, v_drawn, v_lost, v_score_for, v_score_against
      FROM matches m
      WHERE (m.sport_id = v_sport_id OR m.sport_id = (SELECT name FROM sports WHERE id = v_sport_id))
        AND m.bracket_gender = v_bracket_gender
        AND m.status = 'completed'
        AND (
          m.team_a_id = r_dept.id OR m.team_a_id = r_dept.short_code OR
          m.team_b_id = r_dept.id OR m.team_b_id = r_dept.short_code
        );

      v_score_diff := v_score_for - v_score_against;
      v_total_points := (v_won * v_win_pts) + (v_drawn * v_draw_pts) + (v_lost * v_loss_pts);

      -- Upsert points_table row
      IF v_played > 0 OR EXISTS (
        SELECT 1 FROM points_table
        WHERE sport_id = v_sport_id AND department_id = r_dept.id AND bracket_gender = v_bracket_gender
      ) THEN
        INSERT INTO points_table (
          sport_id, department_id, bracket_gender,
          played, won, drawn, lost,
          score_for, score_against, score_diff,
          total_points, updated_at
        )
        VALUES (
          v_sport_id, r_dept.id, v_bracket_gender,
          v_played, v_won, v_drawn, v_lost,
          v_score_for, v_score_against, v_score_diff,
          v_total_points, now()
        )
        ON CONFLICT (sport_id, department_id, bracket_gender)
        DO UPDATE SET
          played = EXCLUDED.played,
          won = EXCLUDED.won,
          drawn = EXCLUDED.drawn,
          lost = EXCLUDED.lost,
          score_for = EXCLUDED.score_for,
          score_against = EXCLUDED.score_against,
          score_diff = EXCLUDED.score_diff,
          total_points = EXCLUDED.total_points,
          updated_at = now();
      END IF;
    END LOOP;
  END IF;

  -- 3. Idempotently recompute medal counts & total_overall_pts for ALL departments:
  -- Total = (Sum of match points from points_table) + (Sum of podium points: Gold=10, Silver=8, Bronze=5)
  -- Zero fair-play bonus points. Uniform across all sports including Football & Cricket.
  UPDATE departments d
  SET gold_count = COALESCE((SELECT COUNT(*) FROM podium_results WHERE department_id = d.id AND position = 1), 0),
      silver_count = COALESCE((SELECT COUNT(*) FROM podium_results WHERE department_id = d.id AND position = 2), 0),
      bronze_count = COALESCE((SELECT COUNT(*) FROM podium_results WHERE department_id = d.id AND position = 3), 0),
      total_overall_pts = COALESCE((
        SELECT SUM(pt.total_points)
        FROM points_table pt
        WHERE pt.department_id = d.id
      ), 0) + COALESCE((
        SELECT SUM(
          CASE 
            WHEN pr.position = 1 THEN 10
            WHEN pr.position = 2 THEN 8
            WHEN pr.position = 3 THEN 5
            ELSE COALESCE(pr.awarded_pts, 0)
          END
        )
        FROM podium_results pr
        WHERE pr.department_id = d.id
      ), 0),
      updated_at = now()
  WHERE d.id IS NOT NULL;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Automatic podium awarded points trigger (Enforces Gold = 10, Silver = 8, Bronze = 5 for all sports)
CREATE OR REPLACE FUNCTION public.set_podium_awarded_pts()
RETURNS TRIGGER AS $$
BEGIN
  -- Strict uniform podium points: 1st (Gold) = 10, 2nd (Silver) = 8, 3rd (Bronze) = 5
  NEW.awarded_pts := CASE 
    WHEN NEW.position = 1 THEN 10
    WHEN NEW.position = 2 THEN 8
    WHEN NEW.position = 3 THEN 5
    ELSE COALESCE(NEW.awarded_pts, 0)
  END;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Podium recomputation trigger function
CREATE OR REPLACE FUNCTION public.recalculate_standings_from_podium()
RETURNS TRIGGER AS $$
BEGIN
  -- Recompute gold, silver, bronze counts and total_overall_pts for all departments
  -- Uniform points across all sports: Gold = 10, Silver = 8, Bronze = 5
  UPDATE departments d
  SET gold_count = COALESCE((SELECT COUNT(*) FROM podium_results WHERE department_id = d.id AND position = 1), 0),
      silver_count = COALESCE((SELECT COUNT(*) FROM podium_results WHERE department_id = d.id AND position = 2), 0),
      bronze_count = COALESCE((SELECT COUNT(*) FROM podium_results WHERE department_id = d.id AND position = 3), 0),
      total_overall_pts = COALESCE((
        SELECT SUM(pt.total_points)
        FROM points_table pt
        WHERE pt.department_id = d.id
      ), 0) + COALESCE((
        SELECT SUM(
          CASE 
            WHEN pr.position = 1 THEN 10
            WHEN pr.position = 2 THEN 8
            WHEN pr.position = 3 THEN 5
            ELSE COALESCE(pr.awarded_pts, 0)
          END
        )
        FROM podium_results pr
        WHERE pr.department_id = d.id
      ), 0),
      updated_at = now()
  WHERE d.id IS NOT NULL;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. Attach Triggers
DROP TRIGGER IF EXISTS trigger_sync_match_standings ON matches;
CREATE TRIGGER trigger_sync_match_standings
AFTER INSERT OR UPDATE OR DELETE ON matches
FOR EACH ROW
EXECUTE FUNCTION public.recalculate_standings_from_matches();

-- Enforce 10 / 8 / 5 awarded points BEFORE insert or update on podium_results
DROP TRIGGER IF EXISTS trigger_set_podium_awarded_pts ON podium_results;
CREATE TRIGGER trigger_set_podium_awarded_pts
BEFORE INSERT OR UPDATE ON podium_results
FOR EACH ROW
EXECUTE FUNCTION public.set_podium_awarded_pts();

-- Recompute department tallies AFTER changes on podium_results
DROP TRIGGER IF EXISTS trigger_apply_podium_points ON podium_results;
DROP TRIGGER IF EXISTS trigger_sync_podium_standings ON podium_results;
CREATE TRIGGER trigger_sync_podium_standings
AFTER INSERT OR UPDATE OR DELETE ON podium_results
FOR EACH ROW
EXECUTE FUNCTION public.recalculate_standings_from_podium();
