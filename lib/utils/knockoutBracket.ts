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
  isWalkover?: boolean;
  format?: "round_robin_3" | "knockout" | "play_in";
  waitingTeam?: BracketTeamInput | null;
  participatingTeams?: BracketTeamInput[];
  nextMatchId?: string | null;
  nextMatchSlot?: "A" | "B" | null;
  loserNextMatchId?: string | null;
  loserNextMatchSlot?: "A" | "B" | null;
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
  roundIndexOffset?: number;
  forceStageLabel?: string;
}

function getOpeningStageLabel(teamCount: number): string {
  if (teamCount === 2) return "Final";
  if (teamCount === 3) return "Group Stage (Round-Robin)";
  if (teamCount === 4) return "Semifinal";
  if (teamCount === 8) return "Quarterfinal";
  return "Round 1 (Knockout)";
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function buildBaseMatchRow(params: {
  id: string;
  sportId: string;
  sportKey: string;
  bracketGender: "boys" | "girls";
  stageLabel: string;
  teamA: BracketTeamInput | null;
  teamB: BracketTeamInput | null;
  venue: string;
  scheduledAt: string;
  safeOvers: number;
  bracketMeta: BracketMatchMeta;
}) {
  const {
    id,
    sportId,
    sportKey,
    bracketGender,
    stageLabel,
    teamA,
    teamB,
    venue,
    scheduledAt,
    safeOvers,
    bracketMeta,
  } = params;

  const baseSportState =
    sportKey === "cricket"
      ? createInitialCricketState(safeOvers, "A")
      : sportKey === "kabaddi"
      ? createInitialKabaddiState(0, 0)
      : {};

  return {
    id,
    sport_id: sportId,
    bracket_gender: bracketGender,
    stage_label: stageLabel,
    team_a_id: teamA?.id ?? null,
    team_b_id: teamB?.id ?? null,
    venue,
    scheduled_at: scheduledAt,
    status: "scheduled",
    team_a_score: sportKey === "cricket" ? "0/0" : "0",
    team_b_score: sportKey === "cricket" ? "0/0" : "0",
    winner_id: null,
    result_note: null,
    is_locked: false,
    total_overs: sportKey === "cricket" ? safeOvers : null,
    match_state: {
      ...baseSportState,
      bracket: bracketMeta,
    },
  };
}

/**
 * Generates ONLY the opening-stage matches using a 100% fair-chance format (NO BYEs):
 * - 2 teams: direct Final (1 match)
 * - 3 teams: 3-match Group Stage (Round-Robin) — Top 2 advance to Final, 3rd earns Bronze
 * - Even N >= 4: N/2 opening head-to-head matches (Semifinal for 4, Quarterfinal for 8, Round 1 otherwise)
 * - Odd N >= 5: (N-1)/2 Round 1 matches + remaining team stored as waitingTeam for Play-In / Eliminator
 * Future rounds are NOT bulk-created as TBD placeholders; they unlock sequentially once prerequisite matches lock.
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
    roundIndexOffset = 0,
    forceStageLabel,
  } = params;

  if (teams.length < 2) {
    throw new Error("Select at least 2 participating departments to generate a draw.");
  }

  const orderedTeams = [...teams];
  if (shuffle) {
    for (let i = orderedTeams.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [orderedTeams[i], orderedTeams[j]] = [orderedTeams[j], orderedTeams[i]];
    }
  }

  const n = orderedTeams.length;
  const sportKey = normalizeSportKey(sportName);
  const safeOvers = Math.max(1, Math.min(100, Math.round(Number(totalOvers) || 10)));
  const baseDateMs = new Date(scheduledAtIso).getTime() || Date.now();
  const safeVenue = venue.trim() || "Main Campus Ground";
  const stageLabel = forceStageLabel || getOpeningStageLabel(n);

  // Special fair-chance format for 3 teams: 3-match Group Stage (Round-Robin)
  if (n === 3) {
    const pairs: [BracketTeamInput, BracketTeamInput][] = [
      [orderedTeams[0], orderedTeams[1]],
      [orderedTeams[1], orderedTeams[2]],
      [orderedTeams[2], orderedTeams[0]],
    ];

    return pairs.map(([teamA, teamB], idx) =>
      buildBaseMatchRow({
        id: generateUuid(),
        sportId,
        sportKey,
        bracketGender,
        stageLabel: forceStageLabel || "Group Stage (Round-Robin)",
        teamA,
        teamB,
        venue: safeVenue,
        scheduledAt: new Date(baseDateMs + idx * 45 * 60000).toISOString(),
        safeOvers,
        bracketMeta: {
          roundIndex: roundIndexOffset,
          slotIndex: idx,
          format: "round_robin_3",
          participatingTeams: orderedTeams,
        },
      })
    );
  }

  // Even or Odd >= 4: pair the first floor(N/2)*2 teams into real head-to-head matches
  const matchCount = Math.floor(n / 2);
  const waitingTeam = n % 2 === 1 ? orderedTeams[n - 1] : null;
  const rows: Record<string, any>[] = [];

  for (let s = 0; s < matchCount; s++) {
    const teamA = orderedTeams[s * 2];
    const teamB = orderedTeams[s * 2 + 1];
    rows.push(
      buildBaseMatchRow({
        id: generateUuid(),
        sportId,
        sportKey,
        bracketGender,
        stageLabel,
        teamA,
        teamB,
        venue: safeVenue,
        scheduledAt: new Date(baseDateMs + s * 45 * 60000).toISOString(),
        safeOvers,
        bracketMeta: {
          roundIndex: roundIndexOffset,
          slotIndex: s,
          format: "knockout",
          waitingTeam: s === 0 ? waitingTeam : null,
          participatingTeams: s === 0 ? orderedTeams : undefined,
        },
      })
    );
  }

  return rows;
}

export interface CompletedStageMatchInput {
  id: string;
  stage_label: string;
  team_a_id?: string | null;
  team_b_id?: string | null;
  team_a_code: string;
  team_b_code: string;
  winner_id?: string | null;
  status: string;
  is_locked?: boolean;
  match_state?: any;
}

export interface NextStageUnlockResult {
  ready: boolean;
  reason?: string;
  stageTitle: string;
  bronzeTeam?: BracketTeamInput | null;
  matches: Record<string, any>[];
}

/**
 * Inspects existing fixtures for a Sport + Bracket and generates the NEXT sequential stage
 * only when all prerequisite matches in the latest active stage are completed and locked.
 */
export function buildNextStageMatches(params: {
  existingMatches: CompletedStageMatchInput[];
  sportId: string;
  sportName: string;
  bracketGender: "boys" | "girls";
  venue: string;
  scheduledAtIso: string;
  totalOvers?: number | null;
}): NextStageUnlockResult {
  const {
    existingMatches,
    sportId,
    sportName,
    bracketGender,
    venue,
    scheduledAtIso,
    totalOvers = 10,
  } = params;

  if (existingMatches.length === 0) {
    return {
      ready: false,
      stageTitle: "No Matches Found",
      reason: "Generate and approve the opening round first.",
      matches: [],
    };
  }

  const hasFinal = existingMatches.some((m) => isFinalStage(m.stage_label));
  if (hasFinal) {
    return {
      ready: false,
      stageTitle: "Tournament Final Already Scheduled",
      reason: "The Final is already scheduled for this bracket.",
      matches: [],
    };
  }

  const unfinished = existingMatches.filter(
    (m) => m.status !== "completed" || !m.is_locked || !m.winner_id
  );
  if (unfinished.length > 0) {
    return {
      ready: false,
      stageTitle: "Waiting for Current Matches",
      reason: `Complete and lock ${unfinished.length} remaining match(es) before unlocking the next stage.`,
      matches: [],
    };
  }

  const sportKey = normalizeSportKey(sportName);
  const safeOvers = Math.max(1, Math.min(100, Math.round(Number(totalOvers) || 10)));
  const baseDateMs = new Date(scheduledAtIso).getTime() || Date.now();
  const safeVenue = venue.trim() || "Main Campus Ground";

  const maxRoundIndex = existingMatches.reduce((max, m) => {
    const r = Number(m.match_state?.bracket?.roundIndex ?? 0);
    return r > max ? r : max;
  }, 0);

  const latestRoundMatches = existingMatches.filter(
    (m) => Number(m.match_state?.bracket?.roundIndex ?? 0) === maxRoundIndex
  );

  // Case 1: 3-team Group Stage (Round-Robin) completed -> Unlock Final (Top 2) + note 3rd Place Bronze
  const isRoundRobin3 = latestRoundMatches.some(
    (m) =>
      m.match_state?.bracket?.format === "round_robin_3" ||
      m.stage_label.toLowerCase().includes("round-robin") ||
      m.stage_label.toLowerCase().includes("group stage")
  );

  if (isRoundRobin3) {
    const stats = new Map<string, { team: BracketTeamInput; wins: number; played: number }>();
    const ensureTeam = (id?: string | null, code?: string) => {
      if (!id) return;
      if (!stats.has(id)) {
        stats.set(id, { team: { id, code: code || "TEAM" }, wins: 0, played: 0 });
      }
    };

    for (const m of latestRoundMatches) {
      ensureTeam(m.team_a_id, m.team_a_code);
      ensureTeam(m.team_b_id, m.team_b_code);
      if (m.team_a_id) stats.get(m.team_a_id)!.played += 1;
      if (m.team_b_id) stats.get(m.team_b_id)!.played += 1;
      if (m.winner_id && stats.has(m.winner_id)) {
        stats.get(m.winner_id)!.wins += 1;
      }
    }

    const ranked = Array.from(stats.values()).sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      // Head-to-head tiebreaker
      const h2h = latestRoundMatches.find(
        (m) =>
          (m.team_a_id === a.team.id && m.team_b_id === b.team.id) ||
          (m.team_a_id === b.team.id && m.team_b_id === a.team.id)
      );
      if (h2h?.winner_id === a.team.id) return -1;
      if (h2h?.winner_id === b.team.id) return 1;
      return a.team.code.localeCompare(b.team.code);
    });

    if (ranked.length < 2) {
      return {
        ready: false,
        stageTitle: "Insufficient Teams",
        reason: "Could not determine top 2 teams from Group Stage.",
        matches: [],
      };
    }

    const finalMatch = buildBaseMatchRow({
      id: generateUuid(),
      sportId,
      sportKey,
      bracketGender,
      stageLabel: "Final",
      teamA: ranked[0].team,
      teamB: ranked[1].team,
      venue: safeVenue,
      scheduledAt: new Date(baseDateMs).toISOString(),
      safeOvers,
      bracketMeta: {
        roundIndex: maxRoundIndex + 1,
        slotIndex: 0,
        format: "knockout",
      },
    });

    return {
      ready: true,
      stageTitle: "Final Unlocked (Top 2 from Group Stage)",
      bronzeTeam: ranked[2]?.team || null,
      matches: [finalMatch],
    };
  }

  // Case 2: Semifinals completed -> Unlock 3rd Position Match & Final
  const isSemifinalRound = latestRoundMatches.some(
    (m) => m.stage_label.trim().toLowerCase() === "semifinal"
  );
  if (isSemifinalRound && latestRoundMatches.length === 2) {
    const winners: BracketTeamInput[] = [];
    const losers: BracketTeamInput[] = [];
    for (const m of latestRoundMatches) {
      const winnerIsA = m.winner_id === m.team_a_id;
      if (m.team_a_id && m.team_b_id) {
        winners.push({
          id: winnerIsA ? m.team_a_id : m.team_b_id,
          code: winnerIsA ? m.team_a_code : m.team_b_code,
        });
        losers.push({
          id: winnerIsA ? m.team_b_id : m.team_a_id,
          code: winnerIsA ? m.team_b_code : m.team_a_code,
        });
      }
    }

    const nextRows: Record<string, any>[] = [];
    if (losers.length === 2) {
      nextRows.push(
        buildBaseMatchRow({
          id: generateUuid(),
          sportId,
          sportKey,
          bracketGender,
          stageLabel: "3rd Position Match",
          teamA: losers[0],
          teamB: losers[1],
          venue: safeVenue,
          scheduledAt: new Date(baseDateMs).toISOString(),
          safeOvers,
          bracketMeta: {
            roundIndex: maxRoundIndex + 1,
            slotIndex: 0,
            format: "knockout",
          },
        })
      );
    }
    if (winners.length === 2) {
      nextRows.push(
        buildBaseMatchRow({
          id: generateUuid(),
          sportId,
          sportKey,
          bracketGender,
          stageLabel: "Final",
          teamA: winners[0],
          teamB: winners[1],
          venue: safeVenue,
          scheduledAt: new Date(baseDateMs + 45 * 60000).toISOString(),
          safeOvers,
          bracketMeta: {
            roundIndex: maxRoundIndex + 1,
            slotIndex: 1,
            format: "knockout",
          },
        })
      );
    }

    return {
      ready: nextRows.length > 0,
      stageTitle: "3rd Position Match & Final Unlocked",
      matches: nextRows,
    };
  }

  // Case 3: Odd opening round had a waitingTeam and Play-In / Eliminator hasn't been played yet
  const waitingTeam = latestRoundMatches.find(
    (m) => m.match_state?.bracket?.waitingTeam?.id
  )?.match_state?.bracket?.waitingTeam as BracketTeamInput | undefined;

  const alreadyPlayedPlayIn = existingMatches.some(
    (m) =>
      m.match_state?.bracket?.format === "play_in" ||
      m.stage_label.toLowerCase().includes("play-in") ||
      m.stage_label.toLowerCase().includes("eliminator")
  );

  if (waitingTeam && !alreadyPlayedPlayIn) {
    // Pair the waiting team against the first Round 1 winner so every team plays at least one real match
    const firstMatch = latestRoundMatches[0];
    const opponent: BracketTeamInput | null =
      firstMatch && firstMatch.winner_id
        ? {
            id: firstMatch.winner_id,
            code:
              firstMatch.winner_id === firstMatch.team_a_id
                ? firstMatch.team_a_code
                : firstMatch.team_b_code,
          }
        : null;

    if (opponent) {
      const playInRow = buildBaseMatchRow({
        id: generateUuid(),
        sportId,
        sportKey,
        bracketGender,
        stageLabel: "Play-In / Eliminator",
        teamA: waitingTeam,
        teamB: opponent,
        venue: safeVenue,
        scheduledAt: new Date(baseDateMs).toISOString(),
        safeOvers,
        bracketMeta: {
          roundIndex: maxRoundIndex + 1,
          slotIndex: 0,
          format: "play_in",
        },
      });

      return {
        ready: true,
        stageTitle: `Play-In / Eliminator Unlocked (${waitingTeam.code} enters play)`,
        matches: [playInRow],
      };
    }
  }

  // Case 4: Collect advancing teams from latest round (and any Round 1 winners waiting on Play-In)
  let advancingTeams: BracketTeamInput[] = latestRoundMatches
    .filter((m) => m.winner_id)
    .map((m) => ({
      id: m.winner_id!,
      code: m.winner_id === m.team_a_id ? m.team_a_code : m.team_b_code,
    }));

  const isPlayInJustFinished = latestRoundMatches.some(
    (m) => m.match_state?.bracket?.format === "play_in"
  );

  if (isPlayInJustFinished && maxRoundIndex > 0) {
    const prevRoundMatches = existingMatches.filter(
      (m) => Number(m.match_state?.bracket?.roundIndex ?? 0) === maxRoundIndex - 1
    );
    // Add the other Round 1 winners (skipping index 0 who just played in the Play-In)
    const otherPrevWinners = prevRoundMatches
      .slice(1)
      .filter((m) => m.winner_id)
      .map((m) => ({
        id: m.winner_id!,
        code: m.winner_id === m.team_a_id ? m.team_a_code : m.team_b_code,
      }));
    advancingTeams = [...advancingTeams, ...otherPrevWinners];
  }

  if (advancingTeams.length < 2) {
    return {
      ready: false,
      stageTitle: "No Next Stage Needed",
      reason: "Less than 2 advancing teams found.",
      matches: [],
    };
  }

  const nextRows = generateKnockoutDraw({
    teams: advancingTeams,
    sportId,
    sportName,
    bracketGender,
    venue: safeVenue,
    scheduledAtIso,
    totalOvers: safeOvers,
    shuffle: false,
    roundIndexOffset: maxRoundIndex + 1,
  });

  const nextStageName = nextRows[0]?.stage_label || "Next Stage";
  return {
    ready: true,
    stageTitle: `${nextStageName} Unlocked (${advancingTeams.length} Teams)`,
    matches: nextRows,
  };
}

/**
 * Propagates a completed match's winner (and Semifinal loser -> 3rd Position Match)
 * into any linked next-round fixture slots if they exist in match_state.bracket.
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
