import {
  createInitialCricketState,
  createInitialKabaddiState,
  normalizeSportKey,
} from "@/lib/scoring/sportState";
import { isFinalStage, isThirdPositionStage } from "@/lib/constants/sports";

export interface BracketTeamInput {
  id: string;
  code: string;
  name?: string;
}

export interface BracketMatchMeta {
  roundIndex: number;
  slotIndex: number;
  isBye?: boolean;
  isWalkover?: boolean;
  nextMatchId?: string | null;
  nextMatchSlot?: "A" | "B" | null;
  loserNextMatchId?: string | null;
  loserNextMatchSlot?: "A" | "B" | null;
  byeTeamCode?: string | null;
}

export interface GenerateKnockoutDrawParams {
  teams: BracketTeamInput[];
  sportId: string;
  sportName: string;
  bracketGender: "boys" | "girls";
  venue: string;
  scheduledAtIso: string;
  totalOvers?: number | null;
  shuffle?: boolean;
}

function getStageNameForRoundSize(matchCount: number): string {
  if (matchCount === 1) return "Final";
  if (matchCount === 2) return "Semifinal";
  if (matchCount === 4) return "Quarterfinal";
  if (matchCount === 8) return "Round 1 (Knockout)";
  return "Round 1 (Knockout)";
}

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Builds a complete pure-knockout bracket draw sized to the participating teams,
 * automatically assigning balanced BYEs when team count is not a power of 2,
 * wiring nextMatchId/nextMatchSlot, and routing Semifinal losers to 3rd Position Match.
 */
export function generateKnockoutDraw(params: GenerateKnockoutDrawParams) {
  const {
    teams,
    sportId,
    sportName,
    bracketGender,
    venue,
    scheduledAtIso,
    totalOvers = 10,
    shuffle = false,
  } = params;

  if (teams.length < 2) {
    throw new Error("Select at least 2 participating departments to generate a knockout draw.");
  }

  const orderedTeams = [...teams];
  if (shuffle) {
    for (let i = orderedTeams.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orderedTeams[i], orderedTeams[j]] = [orderedTeams[j], orderedTeams[i]];
    }
  }

  const n = orderedTeams.length;
  let bracketSize = 2;
  while (bracketSize < n) {
    bracketSize *= 2;
  }

  const totalRounds = Math.round(Math.log2(bracketSize));
  const round0MatchesCount = bracketSize / 2;
  const numByes = bracketSize - n;

  // Evenly distribute BYEs across Round 0 slots
  const byeSlotIndices = new Set<number>();
  for (let b = 0; b < numByes; b++) {
    byeSlotIndices.add(Math.floor((b * round0MatchesCount) / numByes));
  }

  const sportKey = normalizeSportKey(sportName);
  const safeOvers = Math.max(1, Math.min(100, Math.round(Number(totalOvers) || 10)));
  const baseDateMs = new Date(scheduledAtIso).getTime() || Date.now();
  const safeVenue = venue.trim() || "Main Campus Ground";

  const createBaseSportState = () =>
    sportKey === "cricket"
      ? createInitialCricketState(safeOvers, "A")
      : sportKey === "kabaddi"
      ? createInitialKabaddiState(0, 0)
      : {};

  // Pre-allocate match IDs for every round slot
  const roundIds: string[][] = [];
  for (let r = 0; r < totalRounds; r++) {
    const count = bracketSize / Math.pow(2, r + 1);
    const ids: string[] = [];
    for (let s = 0; s < count; s++) {
      ids.push(generateUuid());
    }
    roundIds.push(ids);
  }

  const thirdPosMatchId = bracketSize >= 4 ? generateUuid() : null;
  const rowsById = new Map<string, Record<string, any>>();

  // Create empty/placeholder rows for all rounds first
  for (let r = 0; r < totalRounds; r++) {
    const count = roundIds[r].length;
    const stageLabel = getStageNameForRoundSize(count);
    const isSemifinal = stageLabel === "Semifinal";

    for (let s = 0; s < count; s++) {
      const id = roundIds[r][s];
      const nextMatchId = r + 1 < totalRounds ? roundIds[r + 1][Math.floor(s / 2)] : null;
      const nextMatchSlot: "A" | "B" | null =
        r + 1 < totalRounds ? (s % 2 === 0 ? "A" : "B") : null;

      const loserNextMatchId = isSemifinal ? thirdPosMatchId : null;
      const loserNextMatchSlot: "A" | "B" | null = isSemifinal
        ? s === 0
          ? "A"
          : "B"
        : null;

      const bracketMeta: BracketMatchMeta = {
        roundIndex: r,
        slotIndex: s,
        nextMatchId,
        nextMatchSlot,
        loserNextMatchId,
        loserNextMatchSlot,
      };

      const slotTime = new Date(baseDateMs + r * 2 * 3600000 + s * 15 * 60000).toISOString();

      rowsById.set(id, {
        id,
        sport_id: sportId,
        bracket_gender: bracketGender,
        stage_label: stageLabel,
        team_a_id: null,
        team_b_id: null,
        venue: safeVenue,
        scheduled_at: slotTime,
        status: "scheduled",
        team_a_score: sportKey === "cricket" ? "0/0" : "0",
        team_b_score: sportKey === "cricket" ? "0/0" : "0",
        winner_id: null,
        result_note: null,
        is_locked: false,
        total_overs: sportKey === "cricket" ? safeOvers : null,
        match_state: {
          ...createBaseSportState(),
          bracket: bracketMeta,
        },
      });
    }
  }

  // Create 3rd Position Match if >= 3 teams (bracketSize >= 4)
  if (thirdPosMatchId) {
    const sfRoundIndex = Math.max(0, totalRounds - 2);
    const thirdTime = new Date(
      baseDateMs + (totalRounds - 1) * 2 * 3600000 - 30 * 60000
    ).toISOString();

    rowsById.set(thirdPosMatchId, {
      id: thirdPosMatchId,
      sport_id: sportId,
      bracket_gender: bracketGender,
      stage_label: "3rd Position Match",
      team_a_id: null,
      team_b_id: null,
      venue: safeVenue,
      scheduled_at: thirdTime,
      status: "scheduled",
      team_a_score: sportKey === "cricket" ? "0/0" : "0",
      team_b_score: sportKey === "cricket" ? "0/0" : "0",
      winner_id: null,
      result_note: null,
      is_locked: false,
      total_overs: sportKey === "cricket" ? safeOvers : null,
      match_state: {
        ...createBaseSportState(),
        bracket: {
          roundIndex: sfRoundIndex,
          slotIndex: 99,
          nextMatchId: null,
          nextMatchSlot: null,
          loserNextMatchId: null,
          loserNextMatchSlot: null,
        } satisfies BracketMatchMeta,
      },
    });
  }

  // Populate Round 0 with participating teams and BYEs
  let teamCursor = 0;
  for (let s = 0; s < round0MatchesCount; s++) {
    const matchId = roundIds[0][s];
    const row = rowsById.get(matchId)!;

    if (byeSlotIndices.has(s)) {
      const teamA = orderedTeams[teamCursor++];
      row.team_a_id = teamA.id;
      row.team_b_id = null;
      row.status = "completed";
      row.winner_id = teamA.id;
      row.is_locked = true;
      row.team_a_score = "BYE";
      row.team_b_score = "—";
      row.result_note = `${teamA.code} auto-advanced (BYE)`;
      row.match_state = {
        ...row.match_state,
        bracket: {
          ...(row.match_state.bracket as BracketMatchMeta),
          isBye: true,
          byeTeamCode: teamA.code,
        },
      };

      // Auto-advance BYE recipient into Round 1
      const bracketMeta = row.match_state.bracket as BracketMatchMeta;
      if (bracketMeta.nextMatchId && bracketMeta.nextMatchSlot) {
        const nextRow = rowsById.get(bracketMeta.nextMatchId);
        if (nextRow) {
          if (bracketMeta.nextMatchSlot === "A") {
            nextRow.team_a_id = teamA.id;
          } else {
            nextRow.team_b_id = teamA.id;
          }
        }
      }
    } else {
      const teamA = orderedTeams[teamCursor++];
      const teamB = orderedTeams[teamCursor++];
      row.team_a_id = teamA?.id ?? null;
      row.team_b_id = teamB?.id ?? null;
    }
  }

  return Array.from(rowsById.values());
}

/**
 * Propagates a completed match's winner (and Semifinal loser -> 3rd Position Match)
 * into the linked next-round fixture slots stored in match_state.bracket.
 */
export async function propagateMatchProgression(
  supabaseClient: any,
  matchId: string,
  winnerId: string | null,
  loserId: string | null
): Promise<{ advancedToNext: boolean; routedToThird: boolean }> {
  if (!supabaseClient || !matchId || !winnerId) {
    return { advancedToNext: false, routedToThird: false };
  }

  try {
    const { data: matchRow, error } = await supabaseClient
      .from("matches")
      .select("id, match_state, team_a_id, team_b_id")
      .eq("id", matchId)
      .single();

    if (error || !matchRow) {
      return { advancedToNext: false, routedToThird: false };
    }

    const bracket = (matchRow.match_state?.bracket || {}) as Partial<BracketMatchMeta>;
    let advancedToNext = false;
    let routedToThird = false;

    if (bracket.nextMatchId && bracket.nextMatchSlot) {
      const slotField = bracket.nextMatchSlot === "A" ? "team_a_id" : "team_b_id";
      const { error: nextErr } = await supabaseClient
        .from("matches")
        .update({
          [slotField]: winnerId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", bracket.nextMatchId);

      if (!nextErr) {
        advancedToNext = true;
      }
    }

    if (bracket.loserNextMatchId && bracket.loserNextMatchSlot && loserId) {
      const loserSlotField = bracket.loserNextMatchSlot === "A" ? "team_a_id" : "team_b_id";
      const { error: thirdErr } = await supabaseClient
        .from("matches")
        .update({
          [loserSlotField]: loserId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", bracket.loserNextMatchId);

      if (!thirdErr) {
        routedToThird = true;
      }
    }

    return { advancedToNext, routedToThird };
  } catch {
    return { advancedToNext: false, routedToThird: false };
  }
}

export interface DeleteFixtureTarget {
  id: string;
  sport_id?: string | null;
  sport_name?: string | null;
  bracket_gender?: "boys" | "girls" | string | null;
  stage_label?: string | null;
}

/**
 * Safely deletes a fixture from Supabase `public.matches`, removing any linked
 * `podium_results` rows if the match was a Final (positions 1 & 2) or 3rd Position Match (position 3).
 */
export async function deleteFixtureSafely(
  supabaseClient: any,
  match: DeleteFixtureTarget
): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseClient || !match?.id) {
    return { ok: false, error: "Invalid match reference." };
  }

  try {
    const isFinal = isFinalStage(match.stage_label);
    const isThird = isThirdPositionStage(match.stage_label);

    // Clean up any linked podium_results rows for Final or 3rd Position Match
    if ((isFinal || isThird) && match.bracket_gender) {
      const sportIds = Array.from(
        new Set(
          [match.sport_id, match.sport_name?.toLowerCase()]
            .filter((v): v is string => Boolean(v && v.trim()))
        )
      );

      if (sportIds.length > 0) {
        const positions = isFinal ? [1, 2] : [3];
        const { error: podiumErr } = await supabaseClient
          .from("podium_results")
          .delete()
          .in("sport_id", sportIds)
          .eq("bracket_gender", match.bracket_gender)
          .in("position", positions);

        if (podiumErr) {
          console.warn("Note deleting linked podium_results:", podiumErr.message);
        }
      }
    }

    const { error } = await supabaseClient
      .from("matches")
      .delete()
      .eq("id", match.id);

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Unexpected error deleting fixture." };
  }
}
