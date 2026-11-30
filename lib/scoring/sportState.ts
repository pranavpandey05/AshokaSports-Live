/**
 * AshokaSports Live — Shared Sport-Specific Scoring Engine & State Helpers
 * Handles structured live state for Cricket (Google/Cricbuzz-style), Kabaddi, and general team/court sports.
 */

export type CricketBallKind =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "6"
  | "WD"
  | "NB"
  | "B"
  | "LB"
  | "P"
  | "W";

export type CricketDismissalType =
  | "bowled"
  | "caught"
  | "lbw"
  | "run out"
  | "stumped"
  | "hit wicket";

export interface CricketDismissalInput {
  type: CricketDismissalType;
  fielderName?: string;
  dismissedBatterId?: string;
}

export interface CricketRosterPlayer {
  id: string;
  name: string;
  isCaptain?: boolean;
  isWicketkeeper?: boolean;
}

export interface CricketBatterLine {
  id: string;
  name: string;
  isCaptain?: boolean;
  isWicketkeeper?: boolean;
  status: "yet_to_bat" | "batting" | "out";
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissalText: string;
}

export interface CricketBowlerLine {
  id: string;
  name: string;
  isCaptain?: boolean;
  isWicketkeeper?: boolean;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  currentOverRuns: number;
  currentOverLegalBalls: number;
}

export interface CricketFallOfWicket {
  wicketNo: number;
  score: number;
  overDisplay: string;
  batterId: string;
  batterName: string;
  dismissalText: string;
}

export interface CricketBallEvent {
  id: string;
  innings: 1 | 2;
  battingTeam: "A" | "B";
  overNo: number;
  overDisplay: string;
  label: string;
  runsAwarded: number;
  legalBall: boolean;
  isWicket: boolean;
  isBoundary: boolean;
  extrasType?: "WD" | "NB" | "B" | "LB" | "P";
  strikerName?: string;
  bowlerName?: string;
  commentary?: string;
  timestamp: string;
}

export interface CricketInningsState {
  battingTeam: "A" | "B";
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    penalty: number;
  };
  strikerId: string | null;
  nonStrikerId: string | null;
  currentBowlerId: string | null;
  batters: CricketBatterLine[];
  bowlers: CricketBowlerLine[];
  fallOfWickets: CricketFallOfWicket[];
  events: CricketBallEvent[];
}

export interface CricketSnapshot {
  currentInnings: 1 | 2;
  targetRuns: number | null;
  teamARoster: CricketRosterPlayer[];
  teamBRoster: CricketRosterPlayer[];
  innings1: CricketInningsState;
  innings2: CricketInningsState;
}

export interface CricketMatchState {
  sport: "cricket";
  totalOvers: number;
  currentInnings: 1 | 2;
  targetRuns: number | null;
  teamARoster: CricketRosterPlayer[];
  teamBRoster: CricketRosterPlayer[];
  innings1: CricketInningsState;
  innings2: CricketInningsState;
  history: CricketSnapshot[];
}

export interface KabaddiEvent {
  id: string;
  team: "A" | "B";
  half: 1 | 2;
  label: string;
  points: number;
  kind: "+1" | "+2" | "ALL_OUT" | "BONUS" | "HALF";
  timestamp: string;
}

export interface KabaddiSnapshot {
  currentHalf: 1 | 2;
  teamAPoints: number;
  teamBPoints: number;
  teamAAllOuts: number;
  teamBAllOuts: number;
  teamABonusPts: number;
  teamBBonusPts: number;
  events: KabaddiEvent[];
}

export interface KabaddiMatchState {
  sport: "kabaddi";
  currentHalf: 1 | 2;
  teamAPoints: number;
  teamBPoints: number;
  teamAAllOuts: number;
  teamBAllOuts: number;
  teamABonusPts: number;
  teamBBonusPts: number;
  events: KabaddiEvent[];
  history: KabaddiSnapshot[];
}

export interface GenericSportEvent {
  id: string;
  team: "A" | "B";
  label: string;
  delta: number;
  period: string;
  timestamp: string;
}

export interface GenericSportState {
  sport: "other";
  periodLabel: string;
  events: GenericSportEvent[];
}

export type AnyMatchState = CricketMatchState | KabaddiMatchState | GenericSportState;

const MAX_EVENTS = 60;
const MAX_HISTORY = 40;

export function normalizeSportKey(sportName: string): "cricket" | "kabaddi" | "football" | "volleyball" | "other" {
  const s = (sportName || "").trim().toLowerCase();
  if (s.includes("cricket")) return "cricket";
  if (s.includes("kabaddi")) return "kabaddi";
  if (s.includes("football")) return "football";
  if (s.includes("volleyball")) return "volleyball";
  return "other";
}

// ==============================================================================
// CRICKET ENGINE (GOOGLE / CRICBUZZ SCORECARD & BALL-BY-BALL SCORER)
// ==============================================================================

export function formatOvers(legalBalls: number): string {
  const safe = Math.max(0, Math.floor(legalBalls || 0));
  const overs = Math.floor(safe / 6);
  const balls = safe % 6;
  return `${overs}.${balls}`;
}

export function computeCRR(runs: number, legalBalls: number): string {
  if (!legalBalls || legalBalls <= 0) return "0.00";
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function computeStrikeRate(runs: number, balls: number): string {
  if (!balls || balls <= 0) return "0.0";
  return ((runs * 100) / balls).toFixed(1);
}

export function computeEconomy(runsConceded: number, legalBalls: number): string {
  if (!legalBalls || legalBalls <= 0) return "0.00";
  return ((runsConceded * 6) / legalBalls).toFixed(2);
}

export function formatPlayerTagName(
  name: string,
  isCaptain?: boolean,
  isWicketkeeper?: boolean
): string {
  const tags: string[] = [];
  if (isCaptain) tags.push("c");
  if (isWicketkeeper) tags.push("wk");
  return tags.length > 0 ? `${name} (${tags.join(" & ")})` : name;
}

export function parseScoreRunsWickets(scoreStr: string | number | null | undefined): {
  runs: number;
  wickets: number;
} {
  if (scoreStr === null || scoreStr === undefined) return { runs: 0, wickets: 0 };
  const raw = String(scoreStr).trim();
  const match = raw.match(/^(\d+)(?:\s*\/\s*(\d+))?/);
  if (!match) return { runs: 0, wickets: 0 };
  return {
    runs: parseInt(match[1], 10) || 0,
    wickets: match[2] !== undefined ? Math.min(10, parseInt(match[2], 10) || 0) : 0,
  };
}

function emptyInnings(battingTeam: "A" | "B"): CricketInningsState {
  return {
    battingTeam,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 },
    strikerId: null,
    nonStrikerId: null,
    currentBowlerId: null,
    batters: [],
    bowlers: [],
    fallOfWickets: [],
    events: [],
  };
}

function cloneInnings(inn: CricketInningsState): CricketInningsState {
  return {
    battingTeam: inn.battingTeam,
    runs: inn.runs,
    wickets: inn.wickets,
    legalBalls: inn.legalBalls,
    extras: { ...inn.extras },
    strikerId: inn.strikerId,
    nonStrikerId: inn.nonStrikerId,
    currentBowlerId: inn.currentBowlerId,
    batters: inn.batters.map((b) => ({ ...b })),
    bowlers: inn.bowlers.map((bw) => ({ ...bw })),
    fallOfWickets: inn.fallOfWickets.map((f) => ({ ...f })),
    events: inn.events.map((ev) => ({ ...ev })),
  };
}

function cloneRoster(list: CricketRosterPlayer[]): CricketRosterPlayer[] {
  return list.map((p) => ({ ...p }));
}

export function createInitialCricketState(
  totalOvers: number = 10,
  firstBattingTeam: "A" | "B" = "A"
): CricketMatchState {
  const safeOvers = Number.isFinite(totalOvers) && totalOvers > 0 ? Math.round(totalOvers) : 10;
  return {
    sport: "cricket",
    totalOvers: safeOvers,
    currentInnings: 1,
    targetRuns: null,
    teamARoster: [],
    teamBRoster: [],
    innings1: emptyInnings(firstBattingTeam),
    innings2: emptyInnings(firstBattingTeam === "A" ? "B" : "A"),
    history: [],
  };
}

function hydrateInnings(rawInn: any, defaultTeam: "A" | "B"): CricketInningsState {
  const base = emptyInnings(defaultTeam);
  if (!rawInn || typeof rawInn !== "object") return base;
  return {
    battingTeam: rawInn.battingTeam === "B" ? "B" : rawInn.battingTeam === "A" ? "A" : defaultTeam,
    runs: Number(rawInn.runs) || 0,
    wickets: Number(rawInn.wickets) || 0,
    legalBalls: Number(rawInn.legalBalls) || 0,
    extras: {
      wides: Number(rawInn.extras?.wides) || 0,
      noBalls: Number(rawInn.extras?.noBalls) || 0,
      byes: Number(rawInn.extras?.byes) || 0,
      legByes: Number(rawInn.extras?.legByes) || 0,
      penalty: Number(rawInn.extras?.penalty) || 0,
    },
    strikerId: typeof rawInn.strikerId === "string" ? rawInn.strikerId : null,
    nonStrikerId: typeof rawInn.nonStrikerId === "string" ? rawInn.nonStrikerId : null,
    currentBowlerId: typeof rawInn.currentBowlerId === "string" ? rawInn.currentBowlerId : null,
    batters: Array.isArray(rawInn.batters) ? rawInn.batters : [],
    bowlers: Array.isArray(rawInn.bowlers) ? rawInn.bowlers : [],
    fallOfWickets: Array.isArray(rawInn.fallOfWickets) ? rawInn.fallOfWickets : [],
    events: Array.isArray(rawInn.events)
      ? rawInn.events.map((ev: any) => ({
          ...ev,
          overNo:
            typeof ev.overNo === "number"
              ? ev.overNo
              : parseInt(String(ev.overDisplay || "0").split(".")[0], 10) || 0,
        }))
      : [],
  };
}

export function parseCricketState(
  rawState: unknown,
  teamAScore?: string | number | null,
  teamBScore?: string | number | null,
  fallbackTotalOvers?: number | null
): CricketMatchState {
  const obj = rawState && typeof rawState === "object" ? (rawState as any) : null;
  const resolvedOvers =
    Number(obj?.totalOvers) > 0
      ? Number(obj.totalOvers)
      : Number(fallbackTotalOvers) > 0
      ? Number(fallbackTotalOvers)
      : 10;

  if (obj && obj.sport === "cricket" && obj.innings1 && obj.innings2) {
    return {
      sport: "cricket",
      totalOvers: resolvedOvers,
      currentInnings: obj.currentInnings === 2 ? 2 : 1,
      targetRuns: typeof obj.targetRuns === "number" ? obj.targetRuns : null,
      teamARoster: Array.isArray(obj.teamARoster) ? obj.teamARoster : [],
      teamBRoster: Array.isArray(obj.teamBRoster) ? obj.teamBRoster : [],
      innings1: hydrateInnings(obj.innings1, "A"),
      innings2: hydrateInnings(obj.innings2, "B"),
      history: Array.isArray(obj.history) ? obj.history : [],
    };
  }

  const base = createInitialCricketState(resolvedOvers, "A");
  const parsedA = parseScoreRunsWickets(teamAScore);
  const parsedB = parseScoreRunsWickets(teamBScore);
  base.innings1.runs = parsedA.runs;
  base.innings1.wickets = parsedA.wickets;
  base.innings2.runs = parsedB.runs;
  base.innings2.wickets = parsedB.wickets;
  if (parsedB.runs > 0 || parsedB.wickets > 0) {
    base.currentInnings = 2;
    base.targetRuns = parsedA.runs + 1;
  }
  return base;
}

function pushCricketSnapshot(state: CricketMatchState): CricketSnapshot[] {
  const snap: CricketSnapshot = {
    currentInnings: state.currentInnings,
    targetRuns: state.targetRuns,
    teamARoster: cloneRoster(state.teamARoster),
    teamBRoster: cloneRoster(state.teamBRoster),
    innings1: cloneInnings(state.innings1),
    innings2: cloneInnings(state.innings2),
  };
  return [...state.history, snap].slice(-MAX_HISTORY);
}

/**
 * Keep an innings' batters list synchronized with its team's roster while preserving
 * order, stats, and dismissal statuses of existing batters.
 */
function syncBattersWithRoster(
  innings: CricketInningsState,
  roster: CricketRosterPlayer[]
): CricketInningsState {
  const next = cloneInnings(innings);
  const rosterById = new Map(roster.map((r) => [r.id, r]));

  // Keep existing batters in their batting order (update tags/names from roster)
  const kept: CricketBatterLine[] = [];
  for (const b of next.batters) {
    const r = rosterById.get(b.id);
    if (r) {
      kept.push({
        ...b,
        name: r.name,
        isCaptain: !!r.isCaptain,
        isWicketkeeper: !!r.isWicketkeeper,
      });
    } else if (b.balls > 0 || b.runs > 0 || b.status !== "yet_to_bat") {
      kept.push(b);
    }
  }

  // Append newly added roster players as yet_to_bat
  const keptIds = new Set(kept.map((b) => b.id));
  for (const r of roster) {
    if (!keptIds.has(r.id)) {
      kept.push({
        id: r.id,
        name: r.name,
        isCaptain: !!r.isCaptain,
        isWicketkeeper: !!r.isWicketkeeper,
        status: "yet_to_bat",
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        dismissalText: "not out",
      });
    }
  }

  // Sync bowler tags/names too (when this team bowls, handled on opposite innings, so handled globally below)
  next.batters = kept;
  return next;
}

export function syncBothInningsRosters(state: CricketMatchState): CricketMatchState {
  const roster1 = state.innings1.battingTeam === "A" ? state.teamARoster : state.teamBRoster;
  const bowlRoster1 = state.innings1.battingTeam === "A" ? state.teamBRoster : state.teamARoster;
  const roster2 = state.innings2.battingTeam === "A" ? state.teamARoster : state.teamBRoster;
  const bowlRoster2 = state.innings2.battingTeam === "A" ? state.teamBRoster : state.teamARoster;

  const syncBowlers = (inn: CricketInningsState, bRoster: CricketRosterPlayer[]) => {
    const map = new Map(bRoster.map((p) => [p.id, p]));
    return {
      ...inn,
      bowlers: inn.bowlers.map((bw) => {
        const match = map.get(bw.id);
        return match
          ? {
              ...bw,
              name: match.name,
              isCaptain: !!match.isCaptain,
              isWicketkeeper: !!match.isWicketkeeper,
            }
          : bw;
      }),
    };
  };

  return {
    ...state,
    innings1: syncBowlers(syncBattersWithRoster(state.innings1, roster1), bowlRoster1),
    innings2: syncBowlers(syncBattersWithRoster(state.innings2, roster2), bowlRoster2),
  };
}

export function seedTeamRosterIfEmpty(
  state: CricketMatchState,
  team: "A" | "B",
  players: CricketRosterPlayer[]
): CricketMatchState {
  const existing = team === "A" ? state.teamARoster : state.teamBRoster;
  if (existing.length > 0 || players.length === 0) return state;
  const updated: CricketMatchState = {
    ...state,
    teamARoster: team === "A" ? cloneRoster(players) : state.teamARoster,
    teamBRoster: team === "B" ? cloneRoster(players) : state.teamBRoster,
  };
  return syncBothInningsRosters(updated);
}

export function addCricketRosterPlayer(
  state: CricketMatchState,
  team: "A" | "B",
  name: string,
  options?: { isCaptain?: boolean; isWicketkeeper?: boolean }
): CricketMatchState {
  const cleanName = name.trim();
  if (!cleanName) return state;

  const currentRoster = cloneRoster(team === "A" ? state.teamARoster : state.teamBRoster);
  const newPlayer: CricketRosterPlayer = {
    id: `crp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    isCaptain: !!options?.isCaptain,
    isWicketkeeper: !!options?.isWicketkeeper,
  };

  if (newPlayer.isCaptain) {
    currentRoster.forEach((p) => (p.isCaptain = false));
  }
  if (newPlayer.isWicketkeeper) {
    currentRoster.forEach((p) => (p.isWicketkeeper = false));
  }
  currentRoster.push(newPlayer);

  const next: CricketMatchState = {
    ...state,
    teamARoster: team === "A" ? currentRoster : state.teamARoster,
    teamBRoster: team === "B" ? currentRoster : state.teamBRoster,
  };
  return syncBothInningsRosters(next);
}

/**
 * Merges database lineup/department players into teamARoster / teamBRoster without
 * duplicating existing entries or overwriting active scoring stats.
 */
export function mergeCricketRosters(
  state: CricketMatchState,
  teamAPlayers: Array<{ id?: string; name: string; isCaptain?: boolean }>,
  teamBPlayers: Array<{ id?: string; name: string; isCaptain?: boolean }>
): CricketMatchState {
  const mergeList = (
    existing: CricketRosterPlayer[],
    incoming: Array<{ id?: string; name: string; isCaptain?: boolean }>
  ): { list: CricketRosterPlayer[]; changed: boolean } => {
    if (incoming.length === 0) return { list: existing, changed: false };
    const nextList = cloneRoster(existing);
    const seenNames = new Set(nextList.map((p) => p.name.trim().toLowerCase()));
    let changed = false;

    for (const p of incoming) {
      const cleanName = p.name.trim();
      if (!cleanName) continue;
      const key = cleanName.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      nextList.push({
        id: p.id || `crp-db-${Math.random().toString(36).slice(2, 8)}`,
        name: cleanName,
        isCaptain: !!p.isCaptain,
        isWicketkeeper: false,
      });
      changed = true;
    }

    return { list: nextList, changed };
  };

  const mergedA = mergeList(state.teamARoster, teamAPlayers);
  const mergedB = mergeList(state.teamBRoster, teamBPlayers);
  if (!mergedA.changed && !mergedB.changed) return state;

  return syncBothInningsRosters({
    ...state,
    teamARoster: mergedA.list,
    teamBRoster: mergedB.list,
  });
}

export function removeCricketRosterPlayer(
  state: CricketMatchState,
  team: "A" | "B",
  playerId: string
): CricketMatchState {
  const currentRoster = (team === "A" ? state.teamARoster : state.teamBRoster).filter(
    (p) => p.id !== playerId
  );
  const next: CricketMatchState = {
    ...state,
    teamARoster: team === "A" ? currentRoster : state.teamARoster,
    teamBRoster: team === "B" ? currentRoster : state.teamBRoster,
  };
  return syncBothInningsRosters(next);
}

export function toggleCricketPlayerTag(
  state: CricketMatchState,
  team: "A" | "B",
  playerId: string,
  tag: "c" | "wk"
): CricketMatchState {
  const roster = cloneRoster(team === "A" ? state.teamARoster : state.teamBRoster);
  const target = roster.find((p) => p.id === playerId);
  if (!target) return state;

  if (tag === "c") {
    const nextVal = !target.isCaptain;
    roster.forEach((p) => {
      p.isCaptain = p.id === playerId ? nextVal : false;
    });
  } else {
    const nextVal = !target.isWicketkeeper;
    roster.forEach((p) => {
      p.isWicketkeeper = p.id === playerId ? nextVal : false;
    });
  }

  const next: CricketMatchState = {
    ...state,
    teamARoster: team === "A" ? roster : state.teamARoster,
    teamBRoster: team === "B" ? roster : state.teamBRoster,
  };
  return syncBothInningsRosters(next);
}

export function moveYetToBatBatter(
  state: CricketMatchState,
  inningsNo: 1 | 2,
  batterId: string,
  direction: "up" | "down"
): CricketMatchState {
  const key = inningsNo === 1 ? "innings1" : "innings2";
  const inn = cloneInnings(state[key]);
  const idx = inn.batters.findIndex((b) => b.id === batterId);
  if (idx === -1) return state;

  // Find adjacent yet_to_bat swap candidate
  const step = direction === "up" ? -1 : 1;
  let swapIdx = idx + step;
  while (
    swapIdx >= 0 &&
    swapIdx < inn.batters.length &&
    inn.batters[swapIdx].status !== "yet_to_bat"
  ) {
    swapIdx += step;
  }
  if (swapIdx < 0 || swapIdx >= inn.batters.length) return state;

  const temp = inn.batters[idx];
  inn.batters[idx] = inn.batters[swapIdx];
  inn.batters[swapIdx] = temp;

  return {
    ...state,
    [key]: inn,
  };
}

export function setActiveCricketPlayers(
  state: CricketMatchState,
  updates: {
    strikerId?: string | null;
    nonStrikerId?: string | null;
    bowlerId?: string | null;
  }
): CricketMatchState {
  const key = state.currentInnings === 1 ? "innings1" : "innings2";
  const synced = syncBothInningsRosters(state);
  const inn = cloneInnings(synced[key]);
  const bowlingTeam = inn.battingTeam === "A" ? "B" : "A";
  const bowlingRoster = bowlingTeam === "A" ? synced.teamARoster : synced.teamBRoster;

  if (updates.strikerId !== undefined) {
    inn.strikerId = updates.strikerId;
    if (updates.strikerId) {
      const idx = inn.batters.findIndex((b) => b.id === updates.strikerId);
      if (idx !== -1 && inn.batters[idx].status === "yet_to_bat") {
        inn.batters[idx].status = "batting";
        inn.batters[idx].dismissalText = "not out";
      }
      if (inn.nonStrikerId === updates.strikerId) {
        inn.nonStrikerId = null;
      }
    }
  }

  if (updates.nonStrikerId !== undefined) {
    inn.nonStrikerId = updates.nonStrikerId;
    if (updates.nonStrikerId) {
      const idx = inn.batters.findIndex((b) => b.id === updates.nonStrikerId);
      if (idx !== -1 && inn.batters[idx].status === "yet_to_bat") {
        inn.batters[idx].status = "batting";
        inn.batters[idx].dismissalText = "not out";
      }
      if (inn.strikerId === updates.nonStrikerId) {
        inn.strikerId = null;
      }
    }
  }

  if (updates.bowlerId !== undefined) {
    inn.currentBowlerId = updates.bowlerId;
    if (updates.bowlerId) {
      const exists = inn.bowlers.some((bw) => bw.id === updates.bowlerId);
      if (!exists) {
        const rosterMember = bowlingRoster.find((p) => p.id === updates.bowlerId);
        if (rosterMember) {
          inn.bowlers.push({
            id: rosterMember.id,
            name: rosterMember.name,
            isCaptain: !!rosterMember.isCaptain,
            isWicketkeeper: !!rosterMember.isWicketkeeper,
            legalBalls: 0,
            maidens: 0,
            runsConceded: 0,
            wickets: 0,
            currentOverRuns: 0,
            currentOverLegalBalls: 0,
          });
        }
      }
    }
  }

  return {
    ...synced,
    [key]: inn,
  };
}

export function swapStrikerAndNonStriker(state: CricketMatchState): CricketMatchState {
  const key = state.currentInnings === 1 ? "innings1" : "innings2";
  const inn = cloneInnings(state[key]);
  const tmp = inn.strikerId;
  inn.strikerId = inn.nonStrikerId;
  inn.nonStrikerId = tmp;
  return {
    ...state,
    [key]: inn,
    history: pushCricketSnapshot(state),
  };
}

export function applyCricketBall(
  state: CricketMatchState,
  kind: CricketBallKind,
  extraRuns: number = 1,
  dismissal?: CricketDismissalInput
): CricketMatchState {
  const activeKey = state.currentInnings === 1 ? "innings1" : "innings2";
  const current = cloneInnings(state[activeKey]);

  const overNoBefore = Math.floor(current.legalBalls / 6);
  const isLegal = kind !== "WD" && kind !== "NB" && kind !== "P";
  const isWicket = kind === "W";

  const strikerIdx = current.strikerId
    ? current.batters.findIndex((b) => b.id === current.strikerId)
    : -1;
  const bowlerIdx = current.currentBowlerId
    ? current.bowlers.findIndex((bw) => bw.id === current.currentBowlerId)
    : -1;

  const strikerName = strikerIdx !== -1 ? current.batters[strikerIdx].name : undefined;
  const bowlerName = bowlerIdx !== -1 ? current.bowlers[bowlerIdx].name : undefined;

  let runsAwarded = 0;
  let bowlerRunsCharge = 0;
  let physicalRunsForRotation = 0;
  let label: string = kind;
  let extrasType: CricketBallEvent["extrasType"];

  if (kind === "0" || kind === "1" || kind === "2" || kind === "3" || kind === "4" || kind === "6") {
    const batRuns = Number(kind);
    runsAwarded = batRuns;
    bowlerRunsCharge = batRuns;
    physicalRunsForRotation = batRuns;
    if (strikerIdx !== -1) {
      current.batters[strikerIdx].status = "batting";
      current.batters[strikerIdx].runs += batRuns;
      current.batters[strikerIdx].balls += 1;
      if (batRuns === 4) current.batters[strikerIdx].fours += 1;
      if (batRuns === 6) current.batters[strikerIdx].sixes += 1;
    }
  } else if (kind === "WD") {
    runsAwarded = Math.max(1, extraRuns);
    bowlerRunsCharge = runsAwarded;
    physicalRunsForRotation = Math.max(0, runsAwarded - 1);
    current.extras.wides += runsAwarded;
    extrasType = "WD";
    label = runsAwarded > 1 ? `WD+${runsAwarded - 1}` : "WD";
  } else if (kind === "NB") {
    runsAwarded = Math.max(1, extraRuns);
    bowlerRunsCharge = runsAwarded;
    physicalRunsForRotation = Math.max(0, runsAwarded - 1);
    current.extras.noBalls += runsAwarded;
    extrasType = "NB";
    label = runsAwarded > 1 ? `NB+${runsAwarded - 1}` : "NB";
    if (strikerIdx !== -1) {
      // Standard cricket rule: No-ball counts as ball faced
      current.batters[strikerIdx].status = "batting";
      current.batters[strikerIdx].balls += 1;
    }
  } else if (kind === "B") {
    runsAwarded = Math.max(1, extraRuns);
    bowlerRunsCharge = 0; // Byes do not charge the bowler
    physicalRunsForRotation = runsAwarded;
    current.extras.byes += runsAwarded;
    extrasType = "B";
    label = runsAwarded > 1 ? `${runsAwarded}B` : "B";
    if (strikerIdx !== -1) {
      current.batters[strikerIdx].status = "batting";
      current.batters[strikerIdx].balls += 1;
    }
  } else if (kind === "LB") {
    runsAwarded = Math.max(1, extraRuns);
    bowlerRunsCharge = 0; // Leg Byes do not charge the bowler
    physicalRunsForRotation = runsAwarded;
    current.extras.legByes += runsAwarded;
    extrasType = "LB";
    label = runsAwarded > 1 ? `${runsAwarded}LB` : "LB";
    if (strikerIdx !== -1) {
      current.batters[strikerIdx].status = "batting";
      current.batters[strikerIdx].balls += 1;
    }
  } else if (kind === "P") {
    runsAwarded = Math.max(1, extraRuns);
    bowlerRunsCharge = 0;
    current.extras.penalty += runsAwarded;
    extrasType = "P";
    label = `${runsAwarded}P`;
  } else if (kind === "W") {
    runsAwarded = 0;
    bowlerRunsCharge = 0;
    current.wickets = Math.min(10, current.wickets + 1);
    if (strikerIdx !== -1) {
      current.batters[strikerIdx].balls += 1;
    }
  }

  current.runs += runsAwarded;
  if (isLegal) {
    current.legalBalls += 1;
  }

  // Update active bowler
  if (bowlerIdx !== -1) {
    const bw = current.bowlers[bowlerIdx];
    bw.runsConceded += bowlerRunsCharge;
    if (kind !== "P") {
      bw.currentOverRuns += bowlerRunsCharge;
    }
    if (isLegal) {
      bw.legalBalls += 1;
      bw.currentOverLegalBalls += 1;
      if (bw.currentOverLegalBalls >= 6) {
        if (bw.currentOverRuns === 0) {
          bw.maidens += 1;
        }
        bw.currentOverRuns = 0;
        bw.currentOverLegalBalls = 0;
      }
    }
    if (isWicket && dismissal?.type !== "run out") {
      bw.wickets += 1;
    }
  }

  const overDisplayNow = formatOvers(current.legalBalls);

  // Build dismissal string and Fall of Wickets entry on Wicket
  let commentaryNote = "";
  if (isWicket) {
    const targetBatterId = dismissal?.dismissedBatterId || current.strikerId;
    const outIdx = targetBatterId
      ? current.batters.findIndex((b) => b.id === targetBatterId)
      : strikerIdx;
    const bowlerShort = bowlerName || "Bowler";
    const fielderShort = dismissal?.fielderName?.trim() || "Fielder";

    let dismissalText = `b ${bowlerShort}`;
    if (dismissal?.type === "caught") {
      dismissalText =
        bowlerName && fielderShort.toLowerCase() === bowlerName.toLowerCase()
          ? `c & b ${bowlerShort}`
          : `c ${fielderShort} b ${bowlerShort}`;
    } else if (dismissal?.type === "lbw") {
      dismissalText = `lbw b ${bowlerShort}`;
    } else if (dismissal?.type === "run out") {
      dismissalText = `run out (${fielderShort})`;
    } else if (dismissal?.type === "stumped") {
      const bowlingTeam = current.battingTeam === "A" ? "B" : "A";
      const bowlingRoster = bowlingTeam === "A" ? state.teamARoster : state.teamBRoster;
      const wkName =
        dismissal?.fielderName?.trim() ||
        bowlingRoster.find((p) => p.isWicketkeeper)?.name ||
        "wk";
      dismissalText = `st ${wkName} b ${bowlerShort}`;
    } else if (dismissal?.type === "hit wicket") {
      dismissalText = `hit wicket b ${bowlerShort}`;
    }

    const outBatterName = outIdx !== -1 ? current.batters[outIdx].name : "Batter";
    if (outIdx !== -1) {
      current.batters[outIdx].status = "out";
      current.batters[outIdx].dismissalText = dismissalText;
    }

    current.fallOfWickets.push({
      wicketNo: current.wickets,
      score: current.runs,
      overDisplay: overDisplayNow,
      batterId: outIdx !== -1 ? current.batters[outIdx].id : `wkt-${current.wickets}`,
      batterName: outBatterName,
      dismissalText,
    });

    if (targetBatterId && current.strikerId === targetBatterId) {
      current.strikerId = null;
    } else if (targetBatterId && current.nonStrikerId === targetBatterId) {
      current.nonStrikerId = null;
    } else if (!targetBatterId) {
      current.strikerId = null;
    }

    commentaryNote = `${overDisplayNow} ${bowlerName ? `${bowlerName} to ${outBatterName}, ` : ""}OUT! ${dismissalText}`;
  } else {
    const desc =
      kind === "4"
        ? "FOUR!"
        : kind === "6"
        ? "SIX!"
        : kind === "0"
        ? "no run"
        : kind === "WD"
        ? `Wide (${runsAwarded})`
        : kind === "NB"
        ? `No Ball (${runsAwarded})`
        : kind === "B"
        ? `${runsAwarded} bye${runsAwarded > 1 ? "s" : ""}`
        : kind === "LB"
        ? `${runsAwarded} leg bye${runsAwarded > 1 ? "s" : ""}`
        : kind === "P"
        ? `${runsAwarded} penalty runs`
        : `${runsAwarded} run${runsAwarded > 1 ? "s" : ""}`;
    commentaryNote =
      bowlerName && strikerName
        ? `${overDisplayNow} ${bowlerName} to ${strikerName}, ${desc}`
        : `${overDisplayNow} • ${desc}`;
  }

  // Rotate strike on odd physical runs
  if (physicalRunsForRotation % 2 === 1) {
    const tmp = current.strikerId;
    current.strikerId = current.nonStrikerId;
    current.nonStrikerId = tmp;
  }

  // Rotate strike on end of over
  if (isLegal && current.legalBalls > 0 && current.legalBalls % 6 === 0) {
    const tmp = current.strikerId;
    current.strikerId = current.nonStrikerId;
    current.nonStrikerId = tmp;
  }

  const event: CricketBallEvent = {
    id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    innings: state.currentInnings,
    battingTeam: current.battingTeam,
    overNo: overNoBefore,
    overDisplay: overDisplayNow,
    label,
    runsAwarded,
    legalBall: isLegal,
    isWicket,
    isBoundary: kind === "4" || kind === "6",
    extrasType,
    strikerName,
    bowlerName,
    commentary: commentaryNote,
    timestamp: new Date().toISOString(),
  };

  current.events = [event, ...current.events].slice(0, MAX_EVENTS);

  return {
    ...state,
    [activeKey]: current,
    history: pushCricketSnapshot(state),
  };
}

export function switchCricketInnings(
  state: CricketMatchState,
  innings: 1 | 2
): CricketMatchState {
  if (state.currentInnings === innings) return state;
  const target = innings === 2 ? state.innings1.runs + 1 : state.targetRuns;
  return syncBothInningsRosters({
    ...state,
    currentInnings: innings,
    targetRuns: target,
    history: pushCricketSnapshot(state),
  });
}

export function swapCricketBattingOrder(state: CricketMatchState): CricketMatchState {
  const newFirst: "A" | "B" = state.innings1.battingTeam === "A" ? "B" : "A";
  const newSecond: "A" | "B" = newFirst === "A" ? "B" : "A";
  return syncBothInningsRosters({
    ...state,
    innings1: {
      ...cloneInnings(state.innings1),
      battingTeam: newFirst,
      batters: [],
      bowlers: [],
      strikerId: null,
      nonStrikerId: null,
      currentBowlerId: null,
    },
    innings2: {
      ...cloneInnings(state.innings2),
      battingTeam: newSecond,
      batters: [],
      bowlers: [],
      strikerId: null,
      nonStrikerId: null,
      currentBowlerId: null,
    },
    history: pushCricketSnapshot(state),
  });
}

export function undoCricketAction(state: CricketMatchState): CricketMatchState {
  if (!state.history || state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    currentInnings: prev.currentInnings,
    targetRuns: prev.targetRuns,
    teamARoster: cloneRoster(prev.teamARoster || state.teamARoster),
    teamBRoster: cloneRoster(prev.teamBRoster || state.teamBRoster),
    innings1: cloneInnings(prev.innings1),
    innings2: cloneInnings(prev.innings2),
    history: state.history.slice(0, -1),
  };
}

export function getCricketActiveInnings(state: CricketMatchState): CricketInningsState {
  return state.currentInnings === 1 ? state.innings1 : state.innings2;
}

export function getCurrentOverEvents(innings: CricketInningsState): CricketBallEvent[] {
  if (!innings.events || innings.events.length === 0) return [];
  const activeOverNo = Math.floor(innings.legalBalls / 6);
  const ongoing = innings.events.filter((e) => e.overNo === activeOverNo).reverse();
  if (ongoing.length > 0) return ongoing;
  // If just finished an over (legalBalls % 6 === 0), show the completed over
  const prevOverNo = Math.max(0, activeOverNo - 1);
  return innings.events.filter((e) => e.overNo === prevOverNo).reverse();
}

export function getCricketDisplayScores(state: CricketMatchState): {
  teamAScore: string;
  teamBScore: string;
  activeInnings: CricketInningsState;
  crr: string;
  oversDisplay: string;
  summaryText: string;
} {
  const innA = state.innings1.battingTeam === "A" ? state.innings1 : state.innings2;
  const innB = state.innings1.battingTeam === "B" ? state.innings1 : state.innings2;
  const activeInnings = getCricketActiveInnings(state);
  const oversDisplay = formatOvers(activeInnings.legalBalls);
  const crr = computeCRR(activeInnings.runs, activeInnings.legalBalls);

  const teamAScore =
    innA.runs === 0 &&
    innA.wickets === 0 &&
    innA.legalBalls === 0 &&
    state.currentInnings === 1 &&
    state.innings1.battingTeam !== "A"
      ? "Yet to bat"
      : `${innA.runs}/${innA.wickets}`;
  const teamBScore =
    innB.runs === 0 &&
    innB.wickets === 0 &&
    innB.legalBalls === 0 &&
    state.currentInnings === 1 &&
    state.innings1.battingTeam !== "B"
      ? "Yet to bat"
      : `${innB.runs}/${innB.wickets}`;

  const summaryText =
    state.currentInnings === 2 && state.targetRuns !== null
      ? `2nd Inn • ${oversDisplay}/${state.totalOvers} ov • Target ${state.targetRuns} • CRR ${crr}`
      : `1st Inn • ${oversDisplay}/${state.totalOvers} ov • CRR ${crr}`;

  return { teamAScore, teamBScore, activeInnings, crr, oversDisplay, summaryText };
}

// ==============================================================================
// KABADDI ENGINE
// ==============================================================================

export function createInitialKabaddiState(
  teamAPoints: number = 0,
  teamBPoints: number = 0
): KabaddiMatchState {
  return {
    sport: "kabaddi",
    currentHalf: 1,
    teamAPoints,
    teamBPoints,
    teamAAllOuts: 0,
    teamBAllOuts: 0,
    teamABonusPts: 0,
    teamBBonusPts: 0,
    events: [],
    history: [],
  };
}

export function parseKabaddiState(
  rawState: unknown,
  teamAScore?: string | number | null,
  teamBScore?: string | number | null
): KabaddiMatchState {
  const obj = rawState && typeof rawState === "object" ? (rawState as any) : null;
  if (obj && obj.sport === "kabaddi") {
    return {
      sport: "kabaddi",
      currentHalf: obj.currentHalf === 2 ? 2 : 1,
      teamAPoints: Number(obj.teamAPoints) || 0,
      teamBPoints: Number(obj.teamBPoints) || 0,
      teamAAllOuts: Number(obj.teamAAllOuts) || 0,
      teamBAllOuts: Number(obj.teamBAllOuts) || 0,
      teamABonusPts: Number(obj.teamABonusPts) || 0,
      teamBBonusPts: Number(obj.teamBBonusPts) || 0,
      events: Array.isArray(obj.events) ? obj.events : [],
      history: Array.isArray(obj.history) ? obj.history : [],
    };
  }
  const aPts = parseInt(String(teamAScore ?? "0"), 10) || 0;
  const bPts = parseInt(String(teamBScore ?? "0"), 10) || 0;
  return createInitialKabaddiState(aPts, bPts);
}

function pushKabaddiSnapshot(state: KabaddiMatchState): KabaddiSnapshot[] {
  const snap: KabaddiSnapshot = {
    currentHalf: state.currentHalf,
    teamAPoints: state.teamAPoints,
    teamBPoints: state.teamBPoints,
    teamAAllOuts: state.teamAAllOuts,
    teamBAllOuts: state.teamBAllOuts,
    teamABonusPts: state.teamABonusPts,
    teamBBonusPts: state.teamBBonusPts,
    events: [...state.events],
  };
  return [...state.history, snap].slice(-MAX_HISTORY);
}

export function applyKabaddiAction(
  state: KabaddiMatchState,
  team: "A" | "B",
  kind: "+1" | "+2" | "ALL_OUT" | "BONUS"
): KabaddiMatchState {
  const pts = kind === "+1" ? 1 : kind === "+2" ? 2 : kind === "ALL_OUT" ? 2 : 1;
  const label =
    kind === "+1"
      ? "+1 Raid/Tackle Pt"
      : kind === "+2"
      ? "+2 Super Raid/Tackle"
      : kind === "ALL_OUT"
      ? "All-Out (+2)"
      : "Bonus Point (+1)";

  const event: KabaddiEvent = {
    id: `kb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team,
    half: state.currentHalf,
    label,
    points: pts,
    kind,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    teamAPoints: team === "A" ? state.teamAPoints + pts : state.teamAPoints,
    teamBPoints: team === "B" ? state.teamBPoints + pts : state.teamBPoints,
    teamAAllOuts:
      team === "A" && kind === "ALL_OUT" ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts:
      team === "B" && kind === "ALL_OUT" ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    teamABonusPts:
      team === "A" && kind === "BONUS" ? state.teamABonusPts + 1 : state.teamABonusPts,
    teamBBonusPts:
      team === "B" && kind === "BONUS" ? state.teamBBonusPts + 1 : state.teamBBonusPts,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

export function setKabaddiHalf(state: KabaddiMatchState, half: 1 | 2): KabaddiMatchState {
  if (state.currentHalf === half) return state;
  const event: KabaddiEvent = {
    id: `kb-half-${Date.now()}`,
    team: "A",
    half,
    label: `Half ${half} Started`,
    points: 0,
    kind: "HALF",
    timestamp: new Date().toISOString(),
  };
  return {
    ...state,
    currentHalf: half,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

export function undoKabaddiAction(state: KabaddiMatchState): KabaddiMatchState {
  if (!state.history || state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    ...prev,
    events: [...prev.events],
    history: state.history.slice(0, -1),
  };
}

// ==============================================================================
// GENERIC SPORT EVENT STATE (Football / Volleyball / Others)
// ==============================================================================

export function parseGenericState(rawState: unknown): GenericSportState {
  const obj = rawState && typeof rawState === "object" ? (rawState as any) : null;
  if (obj && obj.sport === "other") {
    return {
      sport: "other",
      periodLabel: obj.periodLabel || "Active Period",
      events: Array.isArray(obj.events) ? obj.events : [],
    };
  }
  return {
    sport: "other",
    periodLabel: "Active Period",
    events: [],
  };
}

export function getMatchSummaryDetail(
  sportName: string,
  matchState: unknown,
  teamAScore?: string | number | null,
  teamBScore?: string | number | null,
  totalOvers?: number | null,
  status?: string
): string | undefined {
  const sportKey = normalizeSportKey(sportName);
  if (sportKey === "cricket") {
    const cState = parseCricketState(matchState, teamAScore, teamBScore, totalOvers);
    if (status === "scheduled" && cState.innings1.legalBalls === 0 && cState.innings1.runs === 0) {
      return `${cState.totalOvers} Overs Match`;
    }
    return getCricketDisplayScores(cState).summaryText;
  }
  if (sportKey === "kabaddi") {
    const kState = parseKabaddiState(matchState, teamAScore, teamBScore);
    if (status === "scheduled" && kState.teamAPoints === 0 && kState.teamBPoints === 0) {
      return "Half 1 Ready";
    }
    return `Half ${kState.currentHalf} • All-Outs: ${kState.teamAAllOuts}-${kState.teamBAllOuts}`;
  }
  return undefined;
}

export function isMissingMatchColumnError(error: any): boolean {
  if (!error) return false;
  const msg = String(error.message || "").toLowerCase();
  const code = String(error.code || "");
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("match_state") ||
    msg.includes("total_overs")
  );
}
