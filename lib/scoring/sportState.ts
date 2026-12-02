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
  completedRuns?: number;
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
  lastCompletedOverBowlerId?: string | null;
  batters: CricketBatterLine[];
  bowlers: CricketBowlerLine[];
  fallOfWickets: CricketFallOfWicket[];
  events: CricketBallEvent[];
}

export type CricketBreakStatus = "none" | "innings_break" | "drinks_break";

export interface CricketSuperOverInnings {
  battingTeam: "A" | "B";
  runs: number;
  wickets: number;
  legalBalls: number;
  events: string[];
}

export interface CricketSuperOverState {
  active: boolean;
  currentInnings: 1 | 2;
  targetRuns: number | null;
  innings1: CricketSuperOverInnings;
  innings2: CricketSuperOverInnings;
}

export interface CricketSnapshot {
  currentInnings: 1 | 2;
  targetRuns: number | null;
  breakStatus?: CricketBreakStatus;
  tossWinner?: "A" | "B" | null;
  tossDecision?: "bat" | "bowl" | null;
  superOver?: CricketSuperOverState | null;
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
  breakStatus?: CricketBreakStatus;
  tossWinner?: "A" | "B" | null;
  tossDecision?: "bat" | "bowl" | null;
  superOver?: CricketSuperOverState | null;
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
  kind:
    | "RAID"
    | "SUPER_RAID"
    | "TACKLE"
    | "SUPER_TACKLE"
    | "BONUS"
    | "ALL_OUT"
    | "EMPTY_RAID"
    | "TECHNICAL_POINT"
    | "SELF_OUT"
    | "LINE_OUT"
    | "BONUS_TACKLE"
    | "BOTH_OUT"
    | "HALF"
    | "+1"
    | "+2";
  raiderName?: string | null;
  isSuperRaid?: boolean;
  isSuperTackle?: boolean;
  bonusIncluded?: boolean;
  timestamp: string;
}

export interface KabaddiSnapshot {
  currentHalf: 1 | 2;
  raidingTeam: "A" | "B";
  activeRaiderName: string | null;
  teamAPoints: number;
  teamBPoints: number;
  teamAOnMat: number;
  teamBOnMat: number;
  teamAAllOuts: number;
  teamBAllOuts: number;
  teamABonusPts: number;
  teamBBonusPts: number;
  teamARaidPts: number;
  teamBRaidPts: number;
  teamATacklePts: number;
  teamBTacklePts: number;
  teamASuperRaids: number;
  teamBSuperRaids: number;
  teamASuperTackles: number;
  teamBSuperTackles: number;
  halfDurationMinutes?: number;
  halfRemainingSeconds?: number;
  halfTimerRunning?: boolean;
  halfTimerUpdatedAt?: string | null;
  raidDurationSeconds?: number;
  raidRemainingSeconds?: number;
  raidTimerRunning?: boolean;
  raidTimerUpdatedAt?: string | null;
  events: KabaddiEvent[];
}

export interface KabaddiMatchState {
  sport: "kabaddi";
  currentHalf: 1 | 2;
  raidingTeam: "A" | "B";
  activeRaiderName: string | null;
  teamAPoints: number;
  teamBPoints: number;
  teamAOnMat: number;
  teamBOnMat: number;
  teamAAllOuts: number;
  teamBAllOuts: number;
  teamABonusPts: number;
  teamBBonusPts: number;
  teamARaidPts: number;
  teamBRaidPts: number;
  teamATacklePts: number;
  teamBTacklePts: number;
  teamASuperRaids: number;
  teamBSuperRaids: number;
  teamASuperTackles: number;
  teamBSuperTackles: number;
  halfDurationMinutes: number;
  halfRemainingSeconds: number;
  halfTimerRunning: boolean;
  halfTimerUpdatedAt: string | null;
  raidDurationSeconds: number;
  raidRemainingSeconds: number;
  raidTimerRunning: boolean;
  raidTimerUpdatedAt: string | null;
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

export interface FootballGoalEvent {
  id: string;
  team: "A" | "B";
  playerName: string;
  half: 1 | 2;
  minute?: number | null;
  timestamp: string;
}

export interface FootballPenaltyKick {
  id: string;
  team: "A" | "B";
  playerName?: string | null;
  scored: boolean;
  timestamp: string;
}

export interface FootballSnapshot {
  currentHalf: 1 | 2;
  breakActive?: boolean;
  breakLabel?: string | null;
  teamAGoals: number;
  teamBGoals: number;
  goals: FootballGoalEvent[];
  penaltyActive: boolean;
  teamAPenalties: number;
  teamBPenalties: number;
  penaltyKicks: FootballPenaltyKick[];
}

export interface FootballMatchState {
  sport: "football";
  currentHalf: 1 | 2;
  breakActive?: boolean;
  breakLabel?: string | null;
  teamAGoals: number;
  teamBGoals: number;
  goals: FootballGoalEvent[];
  penaltyActive: boolean;
  teamAPenalties: number;
  teamBPenalties: number;
  penaltyKicks: FootballPenaltyKick[];
  history: FootballSnapshot[];
}

export type AnyMatchState =
  | CricketMatchState
  | KabaddiMatchState
  | FootballMatchState
  | GenericSportState;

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
    lastCompletedOverBowlerId: null,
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
    lastCompletedOverBowlerId: inn.lastCompletedOverBowlerId ?? null,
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
    breakStatus: "none",
    tossWinner: null,
    tossDecision: null,
    teamARoster: [],
    teamBRoster: [],
    innings1: emptyInnings(firstBattingTeam),
    innings2: emptyInnings(firstBattingTeam === "A" ? "B" : "A"),
    history: [],
  };
}

function hydrateInnings(
  rawInn: any,
  defaultTeam: "A" | "B",
  maxBalls?: number
): CricketInningsState {
  const base = emptyInnings(defaultTeam);
  if (!rawInn || typeof rawInn !== "object") return base;
  const rawLegal = Math.max(0, Number(rawInn.legalBalls) || 0);
  const clampedLegal = maxBalls !== undefined ? Math.min(rawLegal, maxBalls) : rawLegal;
  return {
    battingTeam: rawInn.battingTeam === "B" ? "B" : rawInn.battingTeam === "A" ? "A" : defaultTeam,
    runs: Number(rawInn.runs) || 0,
    wickets: Math.min(10, Math.max(0, Number(rawInn.wickets) || 0)),
    legalBalls: clampedLegal,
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
    lastCompletedOverBowlerId:
      typeof rawInn.lastCompletedOverBowlerId === "string" ? rawInn.lastCompletedOverBowlerId : null,
    batters: Array.isArray(rawInn.batters) ? rawInn.batters : [],
    bowlers: Array.isArray(rawInn.bowlers)
      ? rawInn.bowlers.map((bw: any) => ({
          id: String(bw?.id || ""),
          name: String(bw?.name || "Bowler"),
          isCaptain: Boolean(bw?.isCaptain),
          isWicketkeeper: Boolean(bw?.isWicketkeeper),
          legalBalls: Math.max(0, Math.floor(Number(bw?.legalBalls) || 0)),
          maidens: Math.max(0, Math.floor(Number(bw?.maidens) || 0)),
          runsConceded: Math.max(0, Math.floor(Number(bw?.runsConceded) || 0)),
          wickets: Math.max(0, Math.floor(Number(bw?.wickets) || 0)),
          currentOverRuns: Math.max(0, Math.floor(Number(bw?.currentOverRuns) || 0)),
          currentOverLegalBalls: Math.max(
            0,
            Math.floor(Number(bw?.currentOverLegalBalls) || 0)
          ),
        }))
      : [],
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
    const maxBalls = resolvedOvers * 6;
    return {
      sport: "cricket",
      totalOvers: resolvedOvers,
      currentInnings: obj.currentInnings === 2 ? 2 : 1,
      targetRuns: typeof obj.targetRuns === "number" ? obj.targetRuns : null,
      breakStatus:
        obj.breakStatus === "innings_break" || obj.breakStatus === "drinks_break"
          ? obj.breakStatus
          : "none",
      tossWinner: obj.tossWinner === "A" || obj.tossWinner === "B" ? obj.tossWinner : null,
      tossDecision: obj.tossDecision === "bat" || obj.tossDecision === "bowl" ? obj.tossDecision : null,
      superOver:
        obj.superOver && typeof obj.superOver === "object"
          ? {
              active: Boolean(obj.superOver.active),
              currentInnings: obj.superOver.currentInnings === 2 ? 2 : 1,
              targetRuns:
                typeof obj.superOver.targetRuns === "number" ? obj.superOver.targetRuns : null,
              innings1: {
                battingTeam: obj.superOver.innings1?.battingTeam === "A" ? "A" : "B",
                runs: Math.max(0, Number(obj.superOver.innings1?.runs) || 0),
                wickets: Math.min(2, Math.max(0, Number(obj.superOver.innings1?.wickets) || 0)),
                legalBalls: Math.min(6, Math.max(0, Number(obj.superOver.innings1?.legalBalls) || 0)),
                events: Array.isArray(obj.superOver.innings1?.events) ? obj.superOver.innings1.events : [],
              },
              innings2: {
                battingTeam: obj.superOver.innings2?.battingTeam === "B" ? "B" : "A",
                runs: Math.max(0, Number(obj.superOver.innings2?.runs) || 0),
                wickets: Math.min(2, Math.max(0, Number(obj.superOver.innings2?.wickets) || 0)),
                legalBalls: Math.min(6, Math.max(0, Number(obj.superOver.innings2?.legalBalls) || 0)),
                events: Array.isArray(obj.superOver.innings2?.events) ? obj.superOver.innings2.events : [],
              },
            }
          : null,
      teamARoster: Array.isArray(obj.teamARoster) ? obj.teamARoster : [],
      teamBRoster: Array.isArray(obj.teamBRoster) ? obj.teamBRoster : [],
      innings1: hydrateInnings(obj.innings1, "A", maxBalls),
      innings2: hydrateInnings(obj.innings2, "B", maxBalls),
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

function cloneSuperOver(so?: CricketSuperOverState | null): CricketSuperOverState | null {
  if (!so) return null;
  return {
    active: so.active,
    currentInnings: so.currentInnings,
    targetRuns: so.targetRuns,
    innings1: { ...so.innings1, events: [...so.innings1.events] },
    innings2: { ...so.innings2, events: [...so.innings2.events] },
  };
}

function pushCricketSnapshot(state: CricketMatchState): CricketSnapshot[] {
  const snap: CricketSnapshot = {
    currentInnings: state.currentInnings,
    targetRuns: state.targetRuns,
    breakStatus: state.breakStatus || "none",
    tossWinner: state.tossWinner ?? null,
    tossDecision: state.tossDecision ?? null,
    superOver: cloneSuperOver(state.superOver),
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
    if (updates.strikerId) {
      const idx = inn.batters.findIndex((b) => b.id === updates.strikerId);
      if (idx !== -1 && inn.batters[idx].status !== "out") {
        inn.strikerId = updates.strikerId;
        if (inn.batters[idx].status === "yet_to_bat") {
          inn.batters[idx].status = "batting";
          inn.batters[idx].dismissalText = "not out";
        }
        if (inn.nonStrikerId === updates.strikerId) {
          inn.nonStrikerId = null;
        }
      }
    } else {
      inn.strikerId = null;
    }
  }

  if (updates.nonStrikerId !== undefined) {
    if (updates.nonStrikerId) {
      const idx = inn.batters.findIndex((b) => b.id === updates.nonStrikerId);
      if (idx !== -1 && inn.batters[idx].status !== "out") {
        inn.nonStrikerId = updates.nonStrikerId;
        if (inn.batters[idx].status === "yet_to_bat") {
          inn.batters[idx].status = "batting";
          inn.batters[idx].dismissalText = "not out";
        }
        if (inn.strikerId === updates.nonStrikerId) {
          inn.strikerId = null;
        }
      }
    } else {
      inn.nonStrikerId = null;
    }
  }

  if (updates.bowlerId !== undefined) {
    const prevBowlerId = inn.currentBowlerId;
    if (prevBowlerId && prevBowlerId !== updates.bowlerId) {
      const prevIdx = inn.bowlers.findIndex((bw) => bw.id === prevBowlerId);
      if (prevIdx !== -1 && inn.bowlers[prevIdx].currentOverLegalBalls > 0) {
        inn.bowlers[prevIdx].currentOverLegalBalls = 0;
        inn.bowlers[prevIdx].currentOverRuns = 0;
      }
    }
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
  const maxBalls = Math.max(6, state.totalOvers * 6);

  // Enforce match overs cap, 10-wicket innings limit, and 2nd innings target completion
  if (current.wickets >= 10 || current.legalBalls >= maxBalls) {
    return state;
  }
  if (state.currentInnings === 2 && state.targetRuns !== null && current.runs >= state.targetRuns) {
    return state;
  }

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
    const runOutRuns =
      dismissal?.type === "run out"
        ? Math.max(0, Math.round(Number(dismissal.completedRuns) || 0))
        : 0;
    runsAwarded = runOutRuns;
    bowlerRunsCharge = runOutRuns;
    physicalRunsForRotation = runOutRuns;
    label = runOutRuns > 0 ? `W+${runOutRuns}` : "W";
    current.wickets = Math.min(10, current.wickets + 1);
    if (strikerIdx !== -1) {
      current.batters[strikerIdx].status = "batting";
      current.batters[strikerIdx].balls += 1;
      if (runOutRuns > 0) {
        current.batters[strikerIdx].runs += runOutRuns;
        if (runOutRuns === 4) current.batters[strikerIdx].fours += 1;
        if (runOutRuns === 6) current.batters[strikerIdx].sixes += 1;
      }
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

  // Rotate strike on end of over and require mandatory bowler change for next over
  if (isLegal && current.legalBalls > 0 && current.legalBalls % 6 === 0) {
    const tmp = current.strikerId;
    current.strikerId = current.nonStrikerId;
    current.nonStrikerId = tmp;
    if (current.legalBalls < maxBalls && current.wickets < 10) {
      current.lastCompletedOverBowlerId = current.currentBowlerId;
      current.currentBowlerId = null;
    }
  } else if (isLegal && current.legalBalls % 6 === 1) {
    current.lastCompletedOverBowlerId = null;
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

  const firstInningsFinished =
    state.currentInnings === 1 && (current.wickets >= 10 || current.legalBalls >= maxBalls);

  return {
    ...state,
    breakStatus: firstInningsFinished ? "innings_break" : "none",
    targetRuns: firstInningsFinished ? current.runs + 1 : state.targetRuns,
    [activeKey]: current,
    history: pushCricketSnapshot(state),
  };
}

export function setCricketBreakStatus(
  state: CricketMatchState,
  breakStatus: CricketBreakStatus
): CricketMatchState {
  if ((state.breakStatus || "none") === breakStatus) return state;
  return {
    ...state,
    breakStatus,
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
    breakStatus: "none",
    history: pushCricketSnapshot(state),
  });
}

export function setCricketToss(
  state: CricketMatchState,
  tossWinner: "A" | "B",
  tossDecision: "bat" | "bowl"
): CricketMatchState {
  const firstBattingTeam: "A" | "B" =
    tossDecision === "bat" ? tossWinner : tossWinner === "A" ? "B" : "A";
  const secondBattingTeam: "A" | "B" = firstBattingTeam === "A" ? "B" : "A";

  const playStarted =
    state.innings1.legalBalls > 0 ||
    state.innings1.runs > 0 ||
    state.innings2.legalBalls > 0 ||
    state.innings2.runs > 0;

  if (playStarted) {
    return {
      ...state,
      tossWinner,
      tossDecision,
    };
  }

  const orderChanged = state.innings1.battingTeam !== firstBattingTeam;
  return syncBothInningsRosters({
    ...state,
    tossWinner,
    tossDecision,
    innings1: orderChanged
      ? {
          ...cloneInnings(state.innings1),
          battingTeam: firstBattingTeam,
          batters: [],
          bowlers: [],
          strikerId: null,
          nonStrikerId: null,
          currentBowlerId: null,
        }
      : state.innings1,
    innings2: orderChanged
      ? {
          ...cloneInnings(state.innings2),
          battingTeam: secondBattingTeam,
          batters: [],
          bowlers: [],
          strikerId: null,
          nonStrikerId: null,
          currentBowlerId: null,
        }
      : state.innings2,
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
    breakStatus: prev.breakStatus || "none",
    tossWinner: prev.tossWinner !== undefined ? prev.tossWinner : state.tossWinner ?? null,
    tossDecision: prev.tossDecision !== undefined ? prev.tossDecision : state.tossDecision ?? null,
    superOver: prev.superOver !== undefined ? cloneSuperOver(prev.superOver) : state.superOver ?? null,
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
  const clampedLegalBalls = Math.min(activeInnings.legalBalls, Math.max(6, state.totalOvers * 6));
  const oversDisplay = formatOvers(clampedLegalBalls);
  const crr = computeCRR(activeInnings.runs, clampedLegalBalls);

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

  const breakTag =
    state.breakStatus === "innings_break"
      ? " • Innings Break"
      : state.breakStatus === "drinks_break"
      ? " • Drinks Break"
      : "";

  const summaryText =
    state.currentInnings === 2 && state.targetRuns !== null
      ? `2nd Inn • ${oversDisplay}/${state.totalOvers} ov • Target ${state.targetRuns} • CRR ${crr}${breakTag}`
      : `1st Inn • ${oversDisplay}/${state.totalOvers} ov • CRR ${crr}${breakTag}`;

  return { teamAScore, teamBScore, activeInnings, crr, oversDisplay, summaryText };
}

export function computeCricketMatchOutcome(
  state: CricketMatchState,
  teamACode: string,
  teamBCode: string
): {
  isFinished: boolean;
  isTie: boolean;
  winner: "A" | "B" | null;
  winnerCode: string | null;
  resultText: string | null;
  superOverWinner: "A" | "B" | null;
  superOverWinnerCode: string | null;
  superOverResultText: string | null;
} {
  const maxBalls = Math.max(6, state.totalOvers * 6);
  const inn1 = state.innings1;
  const inn2 = state.innings2;
  const target = state.targetRuns ?? inn1.runs + 1;

  const inn1Code = inn1.battingTeam === "A" ? teamACode : teamBCode;
  const inn2Code = inn2.battingTeam === "A" ? teamACode : teamBCode;

  // Check Super Over outcome if active
  let superOverWinner: "A" | "B" | null = null;
  let superOverWinnerCode: string | null = null;
  let superOverResultText: string | null = null;

  if (state.superOver?.active) {
    const so = state.superOver;
    const so1Code = so.innings1.battingTeam === "A" ? teamACode : teamBCode;
    const so2Code = so.innings2.battingTeam === "A" ? teamACode : teamBCode;
    const soTarget = so.targetRuns ?? so.innings1.runs + 1;
    const so2Done =
      so.currentInnings === 2 &&
      (so.innings2.runs >= soTarget || so.innings2.wickets >= 2 || so.innings2.legalBalls >= 6);

    if (so2Done) {
      if (so.innings2.runs >= soTarget) {
        superOverWinner = so.innings2.battingTeam;
        superOverWinnerCode = so2Code;
        superOverResultText = `${so2Code} won Super Over (${so.innings2.runs}/${so.innings2.wickets} vs ${so.innings1.runs}/${so.innings1.wickets})`;
      } else if (so.innings2.runs < so.innings1.runs) {
        superOverWinner = so.innings1.battingTeam;
        superOverWinnerCode = so1Code;
        superOverResultText = `${so1Code} won Super Over (${so.innings1.runs}/${so.innings1.wickets} vs ${so.innings2.runs}/${so.innings2.wickets})`;
      } else {
        superOverResultText = `Super Over Tied (${so.innings1.runs}/${so.innings1.wickets} vs ${so.innings2.runs}/${so.innings2.wickets})`;
      }
    }
  }

  if (state.currentInnings !== 2) {
    return {
      isFinished: false,
      isTie: false,
      winner: null,
      winnerCode: null,
      resultText: null,
      superOverWinner,
      superOverWinnerCode,
      superOverResultText,
    };
  }

  const targetReached = inn2.runs >= target;
  const inn2Ended = targetReached || inn2.wickets >= 10 || inn2.legalBalls >= maxBalls;

  if (!inn2Ended) {
    return {
      isFinished: false,
      isTie: false,
      winner: null,
      winnerCode: null,
      resultText: null,
      superOverWinner,
      superOverWinnerCode,
      superOverResultText,
    };
  }

  if (targetReached) {
    const wktsRem = Math.max(1, 10 - inn2.wickets);
    return {
      isFinished: true,
      isTie: false,
      winner: inn2.battingTeam,
      winnerCode: inn2Code,
      resultText: `${inn2Code} won by ${wktsRem} wicket${wktsRem === 1 ? "" : "s"}`,
      superOverWinner,
      superOverWinnerCode,
      superOverResultText,
    };
  }

  if (inn2.runs < inn1.runs) {
    const runMargin = inn1.runs - inn2.runs;
    return {
      isFinished: true,
      isTie: false,
      winner: inn1.battingTeam,
      winnerCode: inn1Code,
      resultText: `${inn1Code} won by ${runMargin} run${runMargin === 1 ? "" : "s"}`,
      superOverWinner,
      superOverWinnerCode,
      superOverResultText,
    };
  }

  // Scores are tied
  return {
    isFinished: true,
    isTie: true,
    winner: superOverWinner,
    winnerCode: superOverWinnerCode,
    resultText: superOverResultText || `Match Tied (${inn1.runs}/${inn1.wickets} vs ${inn2.runs}/${inn2.wickets})`,
    superOverWinner,
    superOverWinnerCode,
    superOverResultText,
  };
}

export function startCricketSuperOver(state: CricketMatchState): CricketMatchState {
  if (state.superOver?.active) return state;
  const firstBat = state.innings2.battingTeam;
  const secondBat = firstBat === "A" ? "B" : "A";
  return {
    ...state,
    superOver: {
      active: true,
      currentInnings: 1,
      targetRuns: null,
      innings1: { battingTeam: firstBat, runs: 0, wickets: 0, legalBalls: 0, events: [] },
      innings2: { battingTeam: secondBat, runs: 0, wickets: 0, legalBalls: 0, events: [] },
    },
    history: pushCricketSnapshot(state),
  };
}

export function switchCricketSuperOverInnings(
  state: CricketMatchState,
  innings: 1 | 2
): CricketMatchState {
  if (!state.superOver) return state;
  if (state.superOver.currentInnings === innings) return state;
  const nextTarget =
    innings === 2 ? state.superOver.innings1.runs + 1 : state.superOver.targetRuns;
  return {
    ...state,
    superOver: {
      ...cloneSuperOver(state.superOver)!,
      currentInnings: innings,
      targetRuns: nextTarget,
    },
    history: pushCricketSnapshot(state),
  };
}

export function applyCricketSuperOverBall(
  state: CricketMatchState,
  kind: CricketBallKind,
  extraRuns: number = 1
): CricketMatchState {
  if (!state.superOver?.active) return state;
  const so = cloneSuperOver(state.superOver)!;
  const key = so.currentInnings === 1 ? "innings1" : "innings2";
  const inn = so[key];

  if (inn.wickets >= 2 || inn.legalBalls >= 6) return state;
  if (so.currentInnings === 2 && so.targetRuns !== null && inn.runs >= so.targetRuns) {
    return state;
  }

  const isLegal = kind !== "WD" && kind !== "NB" && kind !== "P";
  let runsAwarded = 0;
  let label: string = kind;

  if (kind === "0" || kind === "1" || kind === "2" || kind === "3" || kind === "4" || kind === "6") {
    runsAwarded = Number(kind);
  } else if (kind === "WD" || kind === "NB") {
    runsAwarded = Math.max(1, extraRuns);
    label = runsAwarded > 1 ? `${kind}+${runsAwarded - 1}` : kind;
  } else if (kind === "B" || kind === "LB" || kind === "P") {
    runsAwarded = Math.max(1, extraRuns);
    label = runsAwarded > 1 ? `${runsAwarded}${kind}` : kind;
  } else if (kind === "W") {
    inn.wickets = Math.min(2, inn.wickets + 1);
  }

  inn.runs += runsAwarded;
  if (isLegal) inn.legalBalls += 1;
  inn.events = [...inn.events, label];

  if (so.currentInnings === 1 && (inn.wickets >= 2 || inn.legalBalls >= 6)) {
    so.targetRuns = inn.runs + 1;
  }

  return {
    ...state,
    superOver: so,
    history: pushCricketSnapshot(state),
  };
}

export function computeCricketWinProbability(
  state: CricketMatchState,
  teamACode: string,
  teamBCode: string
): {
  teamAProb: number;
  teamBProb: number;
  favoredCode: string;
  favoredProb: number;
} | null {
  const activeInn = getCricketActiveInnings(state);
  const maxBalls = Math.max(6, state.totalOvers * 6);

  if (state.currentInnings === 1 && activeInn.legalBalls === 0 && activeInn.runs === 0) {
    return null;
  }

  const parRate =
    state.totalOvers <= 6
      ? 10.0
      : state.totalOvers <= 12
      ? 8.5
      : state.totalOvers <= 20
      ? 7.8
      : 6.2;

  let battingWinProb = 50;
  if (state.currentInnings === 1) {
    const progress = Math.min(1, activeInn.legalBalls / maxBalls);
    const crr = activeInn.legalBalls > 0 ? (activeInn.runs * 6) / activeInn.legalBalls : parRate;
    // Blend CRR with parRate early so a single boundary/dot ball doesn't cause extreme swings
    const crrWeight = Math.min(0.85, activeInn.legalBalls / Math.max(6, maxBalls * 0.45));
    const blendedRate = parRate * (1 - crrWeight) + crr * crrWeight;
    const projectedRuns = activeInn.runs + ((maxBalls - activeInn.legalBalls) * blendedRate) / 6;
    const parTotal = state.totalOvers * parRate;
    const wicketsInHand = Math.max(0, 10 - activeInn.wickets);
    const expectedWicketsLost = progress * 5.5;
    const wicketBalance = (10 - activeInn.wickets) - (10 - expectedWicketsLost);

    const runRatio = parTotal > 0 ? (projectedRuns - parTotal) / parTotal : 0;
    const rawShift = runRatio * 42 + wicketBalance * 2.2;
    const maxSwing = 10 + progress * 24;
    const clampedShift = Math.max(-maxSwing, Math.min(maxSwing, rawShift));
    battingWinProb = Math.round(50 + clampedShift);
  } else {
    const target = state.targetRuns ?? state.innings1.runs + 1;
    const runsNeeded = target - activeInn.runs;
    const ballsRemaining = Math.max(0, maxBalls - activeInn.legalBalls);
    const wicketsInHand = Math.max(0, 10 - activeInn.wickets);

    if (runsNeeded <= 0) {
      battingWinProb = 100;
    } else if (wicketsInHand === 0 || ballsRemaining === 0) {
      battingWinProb = runsNeeded === 1 ? 50 : 0;
    } else {
      const rrr = (runsNeeded * 6) / ballsRemaining;
      const crr = activeInn.legalBalls > 0 ? (activeInn.runs * 6) / activeInn.legalBalls : parRate;
      const targetRate = (target * 6) / maxBalls;
      const chaseProgress = Math.min(1, activeInn.legalBalls / maxBalls);
      const earlyBlend = Math.min(1, activeInn.legalBalls / 12);
      const effectivePace = targetRate * (1 - earlyBlend) + crr * earlyBlend;

      const rateDiff = effectivePace - rrr;
      const wicketFactor = (wicketsInHand - 5) * 3.5;
      const raw = 50 + rateDiff * 5.2 + wicketFactor;
      const maxSwing = 18 + chaseProgress * 30;
      const clamped = Math.max(50 - maxSwing, Math.min(50 + maxSwing, raw));
      battingWinProb = Math.min(98, Math.max(2, Math.round(clamped)));
    }
  }

  const teamAProb =
    activeInn.battingTeam === "A" ? battingWinProb : 100 - battingWinProb;
  const teamBProb = 100 - teamAProb;
  const favoredCode = teamAProb >= teamBProb ? teamACode : teamBCode;
  const favoredProb = Math.max(teamAProb, teamBProb);

  return { teamAProb, teamBProb, favoredCode, favoredProb };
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
    raidingTeam: "A",
    activeRaiderName: null,
    teamAPoints,
    teamBPoints,
    teamAOnMat: 7,
    teamBOnMat: 7,
    teamAAllOuts: 0,
    teamBAllOuts: 0,
    teamABonusPts: 0,
    teamBBonusPts: 0,
    teamARaidPts: 0,
    teamBRaidPts: 0,
    teamATacklePts: 0,
    teamBTacklePts: 0,
    teamASuperRaids: 0,
    teamBSuperRaids: 0,
    teamASuperTackles: 0,
    teamBSuperTackles: 0,
    halfDurationMinutes: 20,
    halfRemainingSeconds: 20 * 60,
    halfTimerRunning: false,
    halfTimerUpdatedAt: null,
    raidDurationSeconds: 30,
    raidRemainingSeconds: 30,
    raidTimerRunning: false,
    raidTimerUpdatedAt: null,
    events: [],
    history: [],
  };
}

function clampOnMat(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 7;
  return Math.max(1, Math.min(7, Math.round(n)));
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
      raidingTeam: obj.raidingTeam === "B" ? "B" : "A",
      activeRaiderName: typeof obj.activeRaiderName === "string" ? obj.activeRaiderName : null,
      teamAPoints: Number(obj.teamAPoints) || 0,
      teamBPoints: Number(obj.teamBPoints) || 0,
      teamAOnMat: obj.teamAOnMat !== undefined ? clampOnMat(obj.teamAOnMat) : 7,
      teamBOnMat: obj.teamBOnMat !== undefined ? clampOnMat(obj.teamBOnMat) : 7,
      teamAAllOuts: Number(obj.teamAAllOuts) || 0,
      teamBAllOuts: Number(obj.teamBAllOuts) || 0,
      teamABonusPts: Number(obj.teamABonusPts) || 0,
      teamBBonusPts: Number(obj.teamBBonusPts) || 0,
      teamARaidPts: Number(obj.teamARaidPts) || 0,
      teamBRaidPts: Number(obj.teamBRaidPts) || 0,
      teamATacklePts: Number(obj.teamATacklePts) || 0,
      teamBTacklePts: Number(obj.teamBTacklePts) || 0,
      teamASuperRaids: Number(obj.teamASuperRaids) || 0,
      teamBSuperRaids: Number(obj.teamBSuperRaids) || 0,
      teamASuperTackles: Number(obj.teamASuperTackles) || 0,
      teamBSuperTackles: Number(obj.teamBSuperTackles) || 0,
      halfDurationMinutes:
        Number(obj.halfDurationMinutes) > 0 ? Math.round(Number(obj.halfDurationMinutes)) : 20,
      halfRemainingSeconds:
        obj.halfRemainingSeconds !== undefined
          ? Math.max(0, Math.round(Number(obj.halfRemainingSeconds) || 0))
          : (Number(obj.halfDurationMinutes) > 0 ? Math.round(Number(obj.halfDurationMinutes)) : 20) * 60,
      halfTimerRunning: Boolean(obj.halfTimerRunning),
      halfTimerUpdatedAt:
        typeof obj.halfTimerUpdatedAt === "string" ? obj.halfTimerUpdatedAt : null,
      raidDurationSeconds:
        Number(obj.raidDurationSeconds) > 0 ? Math.round(Number(obj.raidDurationSeconds)) : 30,
      raidRemainingSeconds:
        obj.raidRemainingSeconds !== undefined
          ? Math.max(0, Math.round(Number(obj.raidRemainingSeconds) || 0))
          : 30,
      raidTimerRunning: Boolean(obj.raidTimerRunning),
      raidTimerUpdatedAt:
        typeof obj.raidTimerUpdatedAt === "string" ? obj.raidTimerUpdatedAt : null,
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
    raidingTeam: state.raidingTeam,
    activeRaiderName: state.activeRaiderName,
    teamAPoints: state.teamAPoints,
    teamBPoints: state.teamBPoints,
    teamAOnMat: state.teamAOnMat,
    teamBOnMat: state.teamBOnMat,
    teamAAllOuts: state.teamAAllOuts,
    teamBAllOuts: state.teamBAllOuts,
    teamABonusPts: state.teamABonusPts,
    teamBBonusPts: state.teamBBonusPts,
    teamARaidPts: state.teamARaidPts,
    teamBRaidPts: state.teamBRaidPts,
    teamATacklePts: state.teamATacklePts,
    teamBTacklePts: state.teamBTacklePts,
    teamASuperRaids: state.teamASuperRaids,
    teamBSuperRaids: state.teamBSuperRaids,
    teamASuperTackles: state.teamASuperTackles,
    teamBSuperTackles: state.teamBSuperTackles,
    halfDurationMinutes: state.halfDurationMinutes,
    halfRemainingSeconds: state.halfRemainingSeconds,
    halfTimerRunning: state.halfTimerRunning,
    halfTimerUpdatedAt: state.halfTimerUpdatedAt,
    raidDurationSeconds: state.raidDurationSeconds,
    raidRemainingSeconds: state.raidRemainingSeconds,
    raidTimerRunning: state.raidTimerRunning,
    raidTimerUpdatedAt: state.raidTimerUpdatedAt,
    events: [...state.events],
  };
  return [...state.history, snap].slice(-MAX_HISTORY);
}

export function formatClockMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getKabaddiLiveClock(
  state: KabaddiMatchState,
  nowMs: number = Date.now()
): {
  halfRemainingSeconds: number;
  halfClockDisplay: string;
  raidRemainingSeconds: number;
  raidClockDisplay: string;
} {
  let halfRem = state.halfRemainingSeconds;
  if (state.halfTimerRunning && state.halfTimerUpdatedAt) {
    const elapsed = Math.max(0, Math.floor((nowMs - Date.parse(state.halfTimerUpdatedAt)) / 1000));
    halfRem = Math.max(0, state.halfRemainingSeconds - elapsed);
  }

  let raidRem = state.raidRemainingSeconds;
  if (state.raidTimerRunning && state.raidTimerUpdatedAt) {
    const elapsed = Math.max(0, Math.floor((nowMs - Date.parse(state.raidTimerUpdatedAt)) / 1000));
    raidRem = Math.max(0, state.raidRemainingSeconds - elapsed);
  }

  return {
    halfRemainingSeconds: halfRem,
    halfClockDisplay: formatClockMMSS(halfRem),
    raidRemainingSeconds: raidRem,
    raidClockDisplay: `${String(raidRem).padStart(2, "0")}s`,
  };
}

export function setKabaddiHalfDuration(
  state: KabaddiMatchState,
  minutes: number
): KabaddiMatchState {
  const safeMins = Math.max(1, Math.min(45, Math.round(minutes) || 20));
  return {
    ...state,
    halfDurationMinutes: safeMins,
    halfRemainingSeconds: safeMins * 60,
    halfTimerRunning: false,
    halfTimerUpdatedAt: null,
  };
}

export function toggleKabaddiHalfTimer(
  state: KabaddiMatchState,
  running: boolean
): KabaddiMatchState {
  const clock = getKabaddiLiveClock(state);
  return {
    ...state,
    halfRemainingSeconds: clock.halfRemainingSeconds,
    halfTimerRunning: running && clock.halfRemainingSeconds > 0,
    halfTimerUpdatedAt: running && clock.halfRemainingSeconds > 0 ? new Date().toISOString() : null,
  };
}

export function resetKabaddiHalfTimer(state: KabaddiMatchState): KabaddiMatchState {
  return {
    ...state,
    halfRemainingSeconds: state.halfDurationMinutes * 60,
    halfTimerRunning: false,
    halfTimerUpdatedAt: null,
  };
}

export function toggleKabaddiRaidTimer(
  state: KabaddiMatchState,
  running: boolean
): KabaddiMatchState {
  const clock = getKabaddiLiveClock(state);
  return {
    ...state,
    raidRemainingSeconds: clock.raidRemainingSeconds,
    raidTimerRunning: running && clock.raidRemainingSeconds > 0,
    raidTimerUpdatedAt: running && clock.raidRemainingSeconds > 0 ? new Date().toISOString() : null,
  };
}

export function resetKabaddiRaidTimer(
  state: KabaddiMatchState,
  autoStart: boolean = true
): KabaddiMatchState {
  return {
    ...state,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerRunning: autoStart,
    raidTimerUpdatedAt: autoStart ? new Date().toISOString() : null,
  };
}

export function setKabaddiRaidingTeam(
  state: KabaddiMatchState,
  raidingTeam: "A" | "B",
  raiderName?: string | null
): KabaddiMatchState {
  const switched = state.raidingTeam !== raidingTeam;
  return {
    ...state,
    raidingTeam,
    activeRaiderName: raiderName !== undefined ? raiderName : null,
    raidRemainingSeconds: switched ? state.raidDurationSeconds : state.raidRemainingSeconds,
    raidTimerUpdatedAt:
      switched && state.raidTimerRunning ? new Date().toISOString() : state.raidTimerUpdatedAt,
  };
}

export function setKabaddiOnMat(
  state: KabaddiMatchState,
  team: "A" | "B",
  count: number
): KabaddiMatchState {
  const clamped = clampOnMat(count);
  return {
    ...state,
    teamAOnMat: team === "A" ? clamped : state.teamAOnMat,
    teamBOnMat: team === "B" ? clamped : state.teamBOnMat,
    history: pushKabaddiSnapshot(state),
  };
}

/**
 * PKL Raid Engine:
 * - Bonus is eligible ONLY when defending team has 6 or 7 players on mat.
 * - Super Raid is triggered whenever total raid points >= 3 (touches + bonus).
 * - Automatically revives raiding team players, reduces defending mat count,
 *   and triggers All-Out (+2 pts + full 7 revival) if defending mat count hits 0.
 */
export function applyKabaddiRaid(
  state: KabaddiMatchState,
  raidingTeam: "A" | "B",
  touchPoints: number,
  bonusApplied: boolean,
  raiderName?: string | null
): KabaddiMatchState {
  const defendingTeam: "A" | "B" = raidingTeam === "A" ? "B" : "A";
  const raidingOnMat = raidingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;
  const defendingOnMat = defendingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;

  const actualTouches = Math.max(0, Math.min(defendingOnMat, Math.round(touchPoints)));
  const bonusEligible = defendingOnMat >= 6;
  const actualBonus = bonusApplied && bonusEligible ? 1 : 0;
  const raidPoints = actualTouches + actualBonus;

  if (raidPoints === 0) {
    return applyKabaddiEmptyRaid(state, raidingTeam, raiderName);
  }

  const isSuperRaid = raidPoints >= 3;
  let nextDefendingOnMat = defendingOnMat - actualTouches;
  let nextRaidingOnMat = Math.min(7, raidingOnMat + actualTouches);
  let allOutTriggered = false;
  let totalAwarded = raidPoints;

  if (nextDefendingOnMat <= 0) {
    allOutTriggered = true;
    totalAwarded += 2;
    nextDefendingOnMat = 7;
  }

  const parts: string[] = [];
  if (actualTouches > 0) parts.push(`${actualTouches} Touch${actualTouches > 1 ? "es" : ""}`);
  if (actualBonus > 0) parts.push("Bonus");
  if (allOutTriggered) parts.push("ALL-OUT (+2)");

  const prefix = isSuperRaid ? "SUPER RAID" : actualBonus > 0 && actualTouches === 0 ? "Bonus" : "Raid";
  const label = `${prefix}: ${parts.join(" + ")} (+${totalAwarded})`;

  const event: KabaddiEvent = {
    id: `kb-raid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team: raidingTeam,
    half: state.currentHalf,
    label,
    points: totalAwarded,
    kind: isSuperRaid ? "SUPER_RAID" : actualBonus > 0 && actualTouches === 0 ? "BONUS" : "RAID",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    isSuperRaid,
    bonusIncluded: actualBonus > 0,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    raidingTeam: defendingTeam,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    teamAPoints: raidingTeam === "A" ? state.teamAPoints + totalAwarded : state.teamAPoints,
    teamBPoints: raidingTeam === "B" ? state.teamBPoints + totalAwarded : state.teamBPoints,
    teamAOnMat: raidingTeam === "A" ? nextRaidingOnMat : nextDefendingOnMat,
    teamBOnMat: raidingTeam === "B" ? nextRaidingOnMat : nextDefendingOnMat,
    teamAAllOuts: raidingTeam === "A" && allOutTriggered ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts: raidingTeam === "B" && allOutTriggered ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    teamABonusPts: raidingTeam === "A" ? state.teamABonusPts + actualBonus : state.teamABonusPts,
    teamBBonusPts: raidingTeam === "B" ? state.teamBBonusPts + actualBonus : state.teamBBonusPts,
    teamARaidPts: raidingTeam === "A" ? state.teamARaidPts + raidPoints : state.teamARaidPts,
    teamBRaidPts: raidingTeam === "B" ? state.teamBRaidPts + raidPoints : state.teamBRaidPts,
    teamASuperRaids: raidingTeam === "A" && isSuperRaid ? state.teamASuperRaids + 1 : state.teamASuperRaids,
    teamBSuperRaids: raidingTeam === "B" && isSuperRaid ? state.teamBSuperRaids + 1 : state.teamBSuperRaids,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

/**
 * PKL Tackle Engine:
 * - Super Tackle (2 pts) applies ONLY when defending team has <= 3 players on mat.
 * - Regular Tackle (1 pt) applies when defending team has 4..7 players on mat.
 * - Automatically revives 1 defender, reduces raiding mat count by 1,
 *   and triggers All-Out (+2 pts + full 7 revival) if raiding mat count hits 0.
 */
export function applyKabaddiTackle(
  state: KabaddiMatchState,
  defendingTeam: "A" | "B",
  raiderName?: string | null
): KabaddiMatchState {
  const raidingTeam: "A" | "B" = defendingTeam === "A" ? "B" : "A";
  const defendingOnMat = defendingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;
  const raidingOnMat = raidingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;

  const isSuperTackle = defendingOnMat <= 3;
  const tacklePts = isSuperTackle ? 2 : 1;
  const nextDefendingOnMat = Math.min(7, defendingOnMat + 1);
  let nextRaidingOnMat = raidingOnMat - 1;
  let allOutTriggered = false;
  let totalAwarded = tacklePts;

  if (nextRaidingOnMat <= 0) {
    allOutTriggered = true;
    totalAwarded += 2;
    nextRaidingOnMat = 7;
  }

  const label = isSuperTackle
    ? `SUPER TACKLE (+2)${allOutTriggered ? " + ALL-OUT (+2)" : ""}`
    : `Tackle (+1)${allOutTriggered ? " + ALL-OUT (+2)" : ""}`;

  const event: KabaddiEvent = {
    id: `kb-tackle-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team: defendingTeam,
    half: state.currentHalf,
    label,
    points: totalAwarded,
    kind: isSuperTackle ? "SUPER_TACKLE" : "TACKLE",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    isSuperTackle,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    raidingTeam: defendingTeam,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    teamAPoints: defendingTeam === "A" ? state.teamAPoints + totalAwarded : state.teamAPoints,
    teamBPoints: defendingTeam === "B" ? state.teamBPoints + totalAwarded : state.teamBPoints,
    teamAOnMat: defendingTeam === "A" ? nextDefendingOnMat : nextRaidingOnMat,
    teamBOnMat: defendingTeam === "B" ? nextDefendingOnMat : nextRaidingOnMat,
    teamAAllOuts: defendingTeam === "A" && allOutTriggered ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts: defendingTeam === "B" && allOutTriggered ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    teamATacklePts: defendingTeam === "A" ? state.teamATacklePts + tacklePts : state.teamATacklePts,
    teamBTacklePts: defendingTeam === "B" ? state.teamBTacklePts + tacklePts : state.teamBTacklePts,
    teamASuperTackles:
      defendingTeam === "A" && isSuperTackle ? state.teamASuperTackles + 1 : state.teamASuperTackles,
    teamBSuperTackles:
      defendingTeam === "B" && isSuperTackle ? state.teamBSuperTackles + 1 : state.teamBSuperTackles,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

export function applyKabaddiEmptyRaid(
  state: KabaddiMatchState,
  raidingTeam: "A" | "B" = state.raidingTeam,
  raiderName?: string | null
): KabaddiMatchState {
  const nextRaiding: "A" | "B" = raidingTeam === "A" ? "B" : "A";
  const event: KabaddiEvent = {
    id: `kb-empty-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team: raidingTeam,
    half: state.currentHalf,
    label: "Empty Raid",
    points: 0,
    kind: "EMPTY_RAID",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    timestamp: new Date().toISOString(),
  };
  return {
    ...state,
    raidingTeam: nextRaiding,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

/**
 * Technical Point (+1): awarded to either team without changing mat counts or raiding side.
 */
export function applyKabaddiTechnicalPoint(
  state: KabaddiMatchState,
  team: "A" | "B"
): KabaddiMatchState {
  const event: KabaddiEvent = {
    id: `kb-tech-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team,
    half: state.currentHalf,
    label: "Technical Point (+1)",
    points: 1,
    kind: "TECHNICAL_POINT",
    timestamp: new Date().toISOString(),
  };
  return {
    ...state,
    teamAPoints: team === "A" ? state.teamAPoints + 1 : state.teamAPoints,
    teamBPoints: team === "B" ? state.teamBPoints + 1 : state.teamBPoints,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

/**
 * Raider Self-Out: active raider steps out on their own.
 * - Raiding team's onMat decrements by 1; defending team revives 1 and gets +1 pt.
 * - Triggers automatic All-Out (+2) if raiding team's onMat drops to 0.
 */
export function applyKabaddiSelfOut(
  state: KabaddiMatchState,
  raidingTeam: "A" | "B" = state.raidingTeam,
  raiderName?: string | null
): KabaddiMatchState {
  const defendingTeam: "A" | "B" = raidingTeam === "A" ? "B" : "A";
  const raidingOnMat = raidingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;
  const defendingOnMat = defendingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;

  let nextRaidingOnMat = raidingOnMat - 1;
  const nextDefendingOnMat = Math.min(7, defendingOnMat + 1);
  let allOutTriggered = false;
  let totalDefAwarded = 1;

  if (nextRaidingOnMat <= 0) {
    allOutTriggered = true;
    totalDefAwarded += 2;
    nextRaidingOnMat = 7;
  }

  const event: KabaddiEvent = {
    id: `kb-selfout-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team: defendingTeam,
    half: state.currentHalf,
    label: `Raider Self-Out (+1)${allOutTriggered ? " + ALL-OUT (+2)" : ""}`,
    points: totalDefAwarded,
    kind: "SELF_OUT",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    raidingTeam: defendingTeam,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    teamAPoints: defendingTeam === "A" ? state.teamAPoints + totalDefAwarded : state.teamAPoints,
    teamBPoints: defendingTeam === "B" ? state.teamBPoints + totalDefAwarded : state.teamBPoints,
    teamAOnMat: defendingTeam === "A" ? nextDefendingOnMat : nextRaidingOnMat,
    teamBOnMat: defendingTeam === "B" ? nextDefendingOnMat : nextRaidingOnMat,
    teamAAllOuts: defendingTeam === "A" && allOutTriggered ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts: defendingTeam === "B" && allOutTriggered ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    teamATacklePts: defendingTeam === "A" ? state.teamATacklePts + 1 : state.teamATacklePts,
    teamBTacklePts: defendingTeam === "B" ? state.teamBTacklePts + 1 : state.teamBTacklePts,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

/**
 * Defender Line-Out: defender(s) step out of bounds during a raid.
 * - Awards +1 raid point per defender out (plus optional touches/bonus).
 * - Triggers Super Raid if raidPoints >= 3, and automatic All-Out (+2) if defending onMat hits 0.
 */
export function applyKabaddiDefenderLineOut(
  state: KabaddiMatchState,
  raidingTeam: "A" | "B" = state.raidingTeam,
  extraTouches: number = 0,
  bonusApplied: boolean = false,
  raiderName?: string | null
): KabaddiMatchState {
  const defendingTeam: "A" | "B" = raidingTeam === "A" ? "B" : "A";
  const raidingOnMat = raidingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;
  const defendingOnMat = defendingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;

  const actualOuts = Math.max(1, Math.min(defendingOnMat, 1 + Math.max(0, Math.round(extraTouches))));
  const actualBonus = bonusApplied && defendingOnMat >= 6 ? 1 : 0;
  const raidPoints = actualOuts + actualBonus;
  const isSuperRaid = raidPoints >= 3;

  let nextDefendingOnMat = defendingOnMat - actualOuts;
  const nextRaidingOnMat = Math.min(7, raidingOnMat + actualOuts);
  let allOutTriggered = false;
  let totalAwarded = raidPoints;

  if (nextDefendingOnMat <= 0) {
    allOutTriggered = true;
    totalAwarded += 2;
    nextDefendingOnMat = 7;
  }

  const label = `${isSuperRaid ? "SUPER RAID • " : ""}Defender Line-Out (+${raidPoints})${
    allOutTriggered ? " + ALL-OUT (+2)" : ""
  }`;

  const event: KabaddiEvent = {
    id: `kb-lineout-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team: raidingTeam,
    half: state.currentHalf,
    label,
    points: totalAwarded,
    kind: isSuperRaid ? "SUPER_RAID" : "LINE_OUT",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    isSuperRaid,
    bonusIncluded: actualBonus > 0,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    raidingTeam: defendingTeam,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    teamAPoints: raidingTeam === "A" ? state.teamAPoints + totalAwarded : state.teamAPoints,
    teamBPoints: raidingTeam === "B" ? state.teamBPoints + totalAwarded : state.teamBPoints,
    teamAOnMat: raidingTeam === "A" ? nextRaidingOnMat : nextDefendingOnMat,
    teamBOnMat: raidingTeam === "B" ? nextRaidingOnMat : nextDefendingOnMat,
    teamAAllOuts: raidingTeam === "A" && allOutTriggered ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts: raidingTeam === "B" && allOutTriggered ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    teamABonusPts: raidingTeam === "A" ? state.teamABonusPts + actualBonus : state.teamABonusPts,
    teamBBonusPts: raidingTeam === "B" ? state.teamBBonusPts + actualBonus : state.teamBBonusPts,
    teamARaidPts: raidingTeam === "A" ? state.teamARaidPts + raidPoints : state.teamARaidPts,
    teamBRaidPts: raidingTeam === "B" ? state.teamBRaidPts + raidPoints : state.teamBRaidPts,
    teamASuperRaids: raidingTeam === "A" && isSuperRaid ? state.teamASuperRaids + 1 : state.teamASuperRaids,
    teamBSuperRaids: raidingTeam === "B" && isSuperRaid ? state.teamBSuperRaids + 1 : state.teamBSuperRaids,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

/**
 * Combined Bonus + Tackle (Same Raid):
 * - Awards Bonus (+1) to raiding team (requires defendingOnMat >= 6).
 * - Awards Tackle (+1, or +2 Super Tackle if defendingOnMat <= 3) to defending team.
 * - Decrements raiding team's onMat by 1 (and triggers All-Out +2 if it hits 0).
 */
export function applyKabaddiBonusAndTackle(
  state: KabaddiMatchState,
  raidingTeam: "A" | "B" = state.raidingTeam,
  raiderName?: string | null
): KabaddiMatchState {
  const defendingTeam: "A" | "B" = raidingTeam === "A" ? "B" : "A";
  const raidingOnMat = raidingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;
  const defendingOnMat = defendingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;

  const bonusPts = defendingOnMat >= 6 ? 1 : 0;
  const isSuperTackle = defendingOnMat <= 3;
  const tacklePts = isSuperTackle ? 2 : 1;

  let nextRaidingOnMat = raidingOnMat - 1;
  const nextDefendingOnMat = Math.min(7, defendingOnMat + 1);
  let allOutTriggered = false;
  let totalDefAwarded = tacklePts;

  if (nextRaidingOnMat <= 0) {
    allOutTriggered = true;
    totalDefAwarded += 2;
    nextRaidingOnMat = 7;
  }

  const label = `${bonusPts > 0 ? "Bonus (+1) + " : ""}${
    isSuperTackle ? "Super Tackle (+2)" : "Tackle (+1)"
  }${allOutTriggered ? " + ALL-OUT (+2)" : ""}`;

  const event: KabaddiEvent = {
    id: `kb-bt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team: defendingTeam,
    half: state.currentHalf,
    label,
    points: bonusPts + totalDefAwarded,
    kind: "BONUS_TACKLE",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    isSuperTackle,
    bonusIncluded: bonusPts > 0,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    raidingTeam: defendingTeam,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    teamAPoints:
      state.teamAPoints +
      (raidingTeam === "A" ? bonusPts : totalDefAwarded),
    teamBPoints:
      state.teamBPoints +
      (raidingTeam === "B" ? bonusPts : totalDefAwarded),
    teamAOnMat: raidingTeam === "A" ? nextRaidingOnMat : nextDefendingOnMat,
    teamBOnMat: raidingTeam === "B" ? nextRaidingOnMat : nextDefendingOnMat,
    teamAAllOuts: defendingTeam === "A" && allOutTriggered ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts: defendingTeam === "B" && allOutTriggered ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    teamABonusPts: raidingTeam === "A" ? state.teamABonusPts + bonusPts : state.teamABonusPts,
    teamBBonusPts: raidingTeam === "B" ? state.teamBBonusPts + bonusPts : state.teamBBonusPts,
    teamARaidPts: raidingTeam === "A" ? state.teamARaidPts + bonusPts : state.teamARaidPts,
    teamBRaidPts: raidingTeam === "B" ? state.teamBRaidPts + bonusPts : state.teamBRaidPts,
    teamATacklePts: defendingTeam === "A" ? state.teamATacklePts + tacklePts : state.teamATacklePts,
    teamBTacklePts: defendingTeam === "B" ? state.teamBTacklePts + tacklePts : state.teamBTacklePts,
    teamASuperTackles:
      defendingTeam === "A" && isSuperTackle ? state.teamASuperTackles + 1 : state.teamASuperTackles,
    teamBSuperTackles:
      defendingTeam === "B" && isSuperTackle ? state.teamBSuperTackles + 1 : state.teamBSuperTackles,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

/**
 * Raider & Defender Both Out:
 * - Decrements both raiding team's onMat by 1 and defending team's onMat by 1.
 * - Awards +1 raid pt to raiding team and +1 tackle pt (or +2 Super Tackle if <=3) to defending team.
 * - Triggers automatic All-Out (+2) if either team's onMat drops to 0.
 */
export function applyKabaddiBothOut(
  state: KabaddiMatchState,
  raidingTeam: "A" | "B" = state.raidingTeam,
  raiderName?: string | null
): KabaddiMatchState {
  const defendingTeam: "A" | "B" = raidingTeam === "A" ? "B" : "A";
  const raidingOnMat = raidingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;
  const defendingOnMat = defendingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;

  const isSuperTackle = defendingOnMat <= 3;
  const defPts = isSuperTackle ? 2 : 1;
  const raidPts = 1;

  let nextRaidingOnMat = raidingOnMat - 1;
  let nextDefendingOnMat = defendingOnMat - 1;
  let raidingAllOut = false;
  let defendingAllOut = false;

  if (nextRaidingOnMat <= 0) {
    raidingAllOut = true;
    nextRaidingOnMat = 7;
  }
  if (nextDefendingOnMat <= 0) {
    defendingAllOut = true;
    nextDefendingOnMat = 7;
  }

  const totalRaidAwarded = raidPts + (defendingAllOut ? 2 : 0);
  const totalDefAwarded = defPts + (raidingAllOut ? 2 : 0);

  const label = `Both Out (Raid +${totalRaidAwarded} / Def +${totalDefAwarded})`;

  const event: KabaddiEvent = {
    id: `kb-both-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team: raidingTeam,
    half: state.currentHalf,
    label,
    points: totalRaidAwarded + totalDefAwarded,
    kind: "BOTH_OUT",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    isSuperTackle,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    raidingTeam: defendingTeam,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    teamAPoints:
      state.teamAPoints + (raidingTeam === "A" ? totalRaidAwarded : totalDefAwarded),
    teamBPoints:
      state.teamBPoints + (raidingTeam === "B" ? totalRaidAwarded : totalDefAwarded),
    teamAOnMat: raidingTeam === "A" ? nextRaidingOnMat : nextDefendingOnMat,
    teamBOnMat: raidingTeam === "B" ? nextRaidingOnMat : nextDefendingOnMat,
    teamAAllOuts:
      state.teamAAllOuts +
      (raidingTeam === "A" && defendingAllOut ? 1 : 0) +
      (defendingTeam === "A" && raidingAllOut ? 1 : 0),
    teamBAllOuts:
      state.teamBAllOuts +
      (raidingTeam === "B" && defendingAllOut ? 1 : 0) +
      (defendingTeam === "B" && raidingAllOut ? 1 : 0),
    teamARaidPts: raidingTeam === "A" ? state.teamARaidPts + raidPts : state.teamARaidPts,
    teamBRaidPts: raidingTeam === "B" ? state.teamBRaidPts + raidPts : state.teamBRaidPts,
    teamATacklePts: defendingTeam === "A" ? state.teamATacklePts + defPts : state.teamATacklePts,
    teamBTacklePts: defendingTeam === "B" ? state.teamBTacklePts + defPts : state.teamBTacklePts,
    teamASuperTackles:
      defendingTeam === "A" && isSuperTackle ? state.teamASuperTackles + 1 : state.teamASuperTackles,
    teamBSuperTackles:
      defendingTeam === "B" && isSuperTackle ? state.teamBSuperTackles + 1 : state.teamBSuperTackles,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

export function applyKabaddiCustomScore(
  state: KabaddiMatchState,
  options: {
    team: "A" | "B";
    points: number;
    includeBonus?: boolean;
    defendersOut?: number;
    raiderName?: string | null;
  }
): KabaddiMatchState {
  const { team, points, includeBonus = false, defendersOut = 0, raiderName } = options;
  const opponent: "A" | "B" = team === "A" ? "B" : "A";
  const teamOnMat = team === "A" ? state.teamAOnMat : state.teamBOnMat;
  const oppOnMat = opponent === "A" ? state.teamAOnMat : state.teamBOnMat;

  const basePts = Math.max(0, Math.round(Number(points) || 0));
  const bonusPts = includeBonus && oppOnMat >= 6 ? 1 : 0;
  const raidPts = basePts + bonusPts;
  if (raidPts <= 0) return state;

  const outs = Math.max(0, Math.min(oppOnMat, Math.round(Number(defendersOut) || 0)));
  let nextOppOnMat = oppOnMat - outs;
  const nextTeamOnMat = Math.min(7, teamOnMat + outs);
  let allOutTriggered = false;
  let totalAwarded = raidPts;

  if (outs > 0 && nextOppOnMat <= 0) {
    allOutTriggered = true;
    totalAwarded += 2;
    nextOppOnMat = 7;
  }

  const isSuperRaid = raidPts >= 3;
  const parts: string[] = [];
  if (bonusPts > 0 && basePts > 0) {
    parts.push(`Bonus + ${basePts} (+${raidPts})`);
  } else if (bonusPts > 0) {
    parts.push("Bonus (+1)");
  } else {
    parts.push(`Custom (+${raidPts})`);
  }

  const label = `${isSuperRaid ? "SUPER RAID • " : ""}${parts.join(" ")}${
    allOutTriggered ? " + ALL-OUT (+2)" : ""
  }`;

  const event: KabaddiEvent = {
    id: `kb-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team,
    half: state.currentHalf,
    label,
    points: totalAwarded,
    kind: isSuperRaid ? "SUPER_RAID" : bonusPts > 0 ? "BONUS" : "RAID",
    raiderName: raiderName ?? state.activeRaiderName ?? null,
    isSuperRaid,
    bonusIncluded: bonusPts > 0,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    raidingTeam: opponent,
    activeRaiderName: null,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? new Date().toISOString() : null,
    teamAPoints: team === "A" ? state.teamAPoints + totalAwarded : state.teamAPoints,
    teamBPoints: team === "B" ? state.teamBPoints + totalAwarded : state.teamBPoints,
    teamAOnMat: team === "A" ? nextTeamOnMat : nextOppOnMat,
    teamBOnMat: team === "B" ? nextTeamOnMat : nextOppOnMat,
    teamAAllOuts: team === "A" && allOutTriggered ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts: team === "B" && allOutTriggered ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    teamABonusPts: team === "A" ? state.teamABonusPts + bonusPts : state.teamABonusPts,
    teamBBonusPts: team === "B" ? state.teamBBonusPts + bonusPts : state.teamBBonusPts,
    teamARaidPts: team === "A" ? state.teamARaidPts + raidPts : state.teamARaidPts,
    teamBRaidPts: team === "B" ? state.teamBRaidPts + raidPts : state.teamBRaidPts,
    teamASuperRaids: team === "A" && isSuperRaid ? state.teamASuperRaids + 1 : state.teamASuperRaids,
    teamBSuperRaids: team === "B" && isSuperRaid ? state.teamBSuperRaids + 1 : state.teamBSuperRaids,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

export function applyKabaddiAction(
  state: KabaddiMatchState,
  team: "A" | "B",
  kind: "+1" | "+2" | "ALL_OUT" | "BONUS"
): KabaddiMatchState {
  if (kind === "BONUS") {
    return applyKabaddiRaid(state, team, 0, true);
  }
  const pts = kind === "+1" ? 1 : 2;
  const label =
    kind === "+1"
      ? "+1 Point"
      : kind === "ALL_OUT"
      ? "All-Out (+2)"
      : "+2 Points";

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
    teamAOnMat: kind === "ALL_OUT" && team === "B" ? 7 : state.teamAOnMat,
    teamBOnMat: kind === "ALL_OUT" && team === "A" ? 7 : state.teamBOnMat,
    teamAAllOuts:
      team === "A" && kind === "ALL_OUT" ? state.teamAAllOuts + 1 : state.teamAAllOuts,
    teamBAllOuts:
      team === "B" && kind === "ALL_OUT" ? state.teamBAllOuts + 1 : state.teamBAllOuts,
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    history: pushKabaddiSnapshot(state),
  };
}

export function setKabaddiHalf(state: KabaddiMatchState, half: 1 | 2): KabaddiMatchState {
  if (state.currentHalf === half) return state;
  const nowIso = new Date().toISOString();
  const event: KabaddiEvent = {
    id: `kb-half-${Date.now()}`,
    team: "A",
    half,
    label: `Half ${half} Started`,
    points: 0,
    kind: "HALF",
    timestamp: nowIso,
  };
  return {
    ...state,
    currentHalf: half,
    halfRemainingSeconds: state.halfDurationMinutes * 60,
    halfTimerRunning: true,
    halfTimerUpdatedAt: nowIso,
    raidRemainingSeconds: state.raidDurationSeconds,
    raidTimerUpdatedAt: state.raidTimerRunning ? nowIso : null,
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
// FOOTBALL ENGINE (Goals, Goal Scorers, Edit Score, Undo & Penalty Shootout)
// ==============================================================================

export function createInitialFootballState(
  teamAGoals: number = 0,
  teamBGoals: number = 0
): FootballMatchState {
  return {
    sport: "football",
    currentHalf: 1,
    breakActive: false,
    breakLabel: null,
    teamAGoals: Math.max(0, teamAGoals),
    teamBGoals: Math.max(0, teamBGoals),
    goals: [],
    penaltyActive: false,
    teamAPenalties: 0,
    teamBPenalties: 0,
    penaltyKicks: [],
    history: [],
  };
}

export function parseFootballState(
  rawState: unknown,
  teamAScore?: string | number | null,
  teamBScore?: string | number | null
): FootballMatchState {
  let parsed: unknown = rawState;
  if (typeof rawState === "string") {
    try {
      parsed = JSON.parse(rawState);
    } catch {
      parsed = null;
    }
  }

  const obj = parsed && typeof parsed === "object" ? (parsed as any) : null;
  const rawGoalsList = obj
    ? Array.isArray(obj.goals)
      ? obj.goals
      : Array.isArray(obj.goalScorers)
      ? obj.goalScorers
      : null
    : null;

  if (obj && (obj.sport === "football" || rawGoalsList !== null)) {
    const normalizedGoals: FootballGoalEvent[] = (rawGoalsList || []).map(
      (g: any, idx: number) => ({
        id: String(g?.id || `fb-goal-${idx}`),
        team: g?.team === "B" ? "B" : "A",
        playerName: String(g?.playerName || g?.name || g?.scorer || "Goal Scorer"),
        half: g?.half === 2 ? 2 : 1,
        minute:
          g?.minute !== undefined && g?.minute !== null && Number.isFinite(Number(g.minute))
            ? Number(g.minute)
            : null,
        timestamp: String(g?.timestamp || ""),
      })
    );

    const aFallback = parseInt(String(teamAScore ?? "0").split("(")[0].trim(), 10) || 0;
    const bFallback = parseInt(String(teamBScore ?? "0").split("(")[0].trim(), 10) || 0;

    return {
      sport: "football",
      currentHalf: obj.currentHalf === 2 ? 2 : 1,
      breakActive: Boolean(obj.breakActive),
      breakLabel: typeof obj.breakLabel === "string" ? obj.breakLabel : null,
      teamAGoals: Math.max(0, Number(obj.teamAGoals ?? aFallback) || 0),
      teamBGoals: Math.max(0, Number(obj.teamBGoals ?? bFallback) || 0),
      goals: normalizedGoals,
      penaltyActive: Boolean(obj.penaltyActive),
      teamAPenalties: Math.max(0, Number(obj.teamAPenalties) || 0),
      teamBPenalties: Math.max(0, Number(obj.teamBPenalties) || 0),
      penaltyKicks: Array.isArray(obj.penaltyKicks) ? obj.penaltyKicks : [],
      history: Array.isArray(obj.history) ? obj.history : [],
    };
  }
  const aGoals = parseInt(String(teamAScore ?? "0").split("(")[0].trim(), 10) || 0;
  const bGoals = parseInt(String(teamBScore ?? "0").split("(")[0].trim(), 10) || 0;
  return createInitialFootballState(aGoals, bGoals);
}

function pushFootballSnapshot(state: FootballMatchState): FootballSnapshot[] {
  const snap: FootballSnapshot = {
    currentHalf: state.currentHalf,
    breakActive: Boolean(state.breakActive),
    breakLabel: state.breakLabel ?? null,
    teamAGoals: state.teamAGoals,
    teamBGoals: state.teamBGoals,
    goals: [...state.goals],
    penaltyActive: state.penaltyActive,
    teamAPenalties: state.teamAPenalties,
    teamBPenalties: state.teamBPenalties,
    penaltyKicks: [...state.penaltyKicks],
  };
  return [...state.history, snap].slice(-MAX_HISTORY);
}

export function applyFootballGoal(
  state: FootballMatchState,
  team: "A" | "B",
  playerName: string,
  minute?: number | null
): FootballMatchState {
  const cleanName = playerName.trim() || `Team ${team} Player`;
  const cleanMin =
    minute !== undefined && minute !== null && Number.isFinite(Number(minute)) && Number(minute) > 0
      ? Math.round(Number(minute))
      : null;

  const goal: FootballGoalEvent = {
    id: `fb-goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team,
    playerName: cleanName,
    half: state.currentHalf,
    minute: cleanMin,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    breakActive: false,
    breakLabel: null,
    teamAGoals: team === "A" ? state.teamAGoals + 1 : state.teamAGoals,
    teamBGoals: team === "B" ? state.teamBGoals + 1 : state.teamBGoals,
    goals: [goal, ...state.goals].slice(0, MAX_EVENTS),
    history: pushFootballSnapshot(state),
  };
}

export function undoFootballGoal(
  state: FootballMatchState,
  team?: "A" | "B"
): FootballMatchState {
  const targetIdx = team
    ? state.goals.findIndex((g) => g.team === team)
    : state.goals.length > 0
    ? 0
    : -1;

  const targetTeam =
    team ?? (targetIdx !== -1 ? state.goals[targetIdx].team : null);
  if (!targetTeam) return state;

  const currentTeamGoals =
    targetTeam === "A" ? state.teamAGoals : state.teamBGoals;
  if (currentTeamGoals <= 0 && targetIdx === -1) return state;

  const nextGoals =
    targetIdx !== -1
      ? state.goals.filter((_, i) => i !== targetIdx)
      : state.goals;

  return {
    ...state,
    teamAGoals:
      targetTeam === "A" ? Math.max(0, state.teamAGoals - 1) : state.teamAGoals,
    teamBGoals:
      targetTeam === "B" ? Math.max(0, state.teamBGoals - 1) : state.teamBGoals,
    goals: nextGoals,
    history: pushFootballSnapshot(state),
  };
}

export function setFootballBreak(
  state: FootballMatchState,
  active: boolean,
  label: string = "Half-Time Break"
): FootballMatchState {
  if (Boolean(state.breakActive) === active && (!active || state.breakLabel === label)) {
    return state;
  }
  return {
    ...state,
    breakActive: active,
    breakLabel: active ? label : null,
    history: pushFootballSnapshot(state),
  };
}

export function setFootballScoreManual(
  state: FootballMatchState,
  team: "A" | "B",
  goals: number
): FootballMatchState {
  const safe = Math.max(0, Math.round(Number(goals) || 0));
  return {
    ...state,
    teamAGoals: team === "A" ? safe : state.teamAGoals,
    teamBGoals: team === "B" ? safe : state.teamBGoals,
    history: pushFootballSnapshot(state),
  };
}

export function setFootballHalf(
  state: FootballMatchState,
  half: 1 | 2
): FootballMatchState {
  if (state.currentHalf === half && !state.breakActive) return state;
  return {
    ...state,
    currentHalf: half,
    breakActive: false,
    breakLabel: null,
    history: pushFootballSnapshot(state),
  };
}

export function toggleFootballPenaltyShootout(
  state: FootballMatchState,
  active: boolean
): FootballMatchState {
  if (state.penaltyActive === active) return state;
  return {
    ...state,
    penaltyActive: active,
    history: pushFootballSnapshot(state),
  };
}

export function applyFootballPenaltyKick(
  state: FootballMatchState,
  team: "A" | "B",
  scored: boolean,
  playerName?: string | null
): FootballMatchState {
  const kick: FootballPenaltyKick = {
    id: `fb-pen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    team,
    playerName: playerName?.trim() || null,
    scored,
    timestamp: new Date().toISOString(),
  };

  return {
    ...state,
    penaltyActive: true,
    teamAPenalties:
      team === "A" && scored ? state.teamAPenalties + 1 : state.teamAPenalties,
    teamBPenalties:
      team === "B" && scored ? state.teamBPenalties + 1 : state.teamBPenalties,
    penaltyKicks: [...state.penaltyKicks, kick].slice(-40),
    history: pushFootballSnapshot(state),
  };
}

export function undoFootballAction(state: FootballMatchState): FootballMatchState {
  if (!state.history || state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    ...prev,
    goals: [...prev.goals],
    penaltyKicks: [...prev.penaltyKicks],
    history: state.history.slice(0, -1),
  };
}

export function getFootballDisplayScores(state: FootballMatchState): {
  teamAScore: string;
  teamBScore: string;
} {
  const hasPens = state.penaltyActive || state.penaltyKicks.length > 0;
  return {
    teamAScore: hasPens ? `${state.teamAGoals} (${state.teamAPenalties})` : String(state.teamAGoals),
    teamBScore: hasPens ? `${state.teamBGoals} (${state.teamBPenalties})` : String(state.teamBGoals),
  };
}

export function computeFootballShootoutStatus(
  state: FootballMatchState,
  teamACode: string,
  teamBCode: string
): {
  kicksA: number;
  kicksB: number;
  round: number;
  isSuddenDeath: boolean;
  winner: "A" | "B" | null;
  winnerCode: string | null;
  summaryText: string;
} {
  const kicksA = state.penaltyKicks.filter((k) => k.team === "A").length;
  const kicksB = state.penaltyKicks.filter((k) => k.team === "B").length;
  const maxKicks = Math.max(kicksA, kicksB);
  const minKicks = Math.min(kicksA, kicksB);
  const isSuddenDeath = minKicks >= 5 && state.teamAPenalties === state.teamBPenalties;
  const round = Math.max(1, minKicks + 1);

  let winner: "A" | "B" | null = null;
  if (maxKicks <= 5 && !(kicksA === 5 && kicksB === 5)) {
    const remA = 5 - kicksA;
    const remB = 5 - kicksB;
    if (state.teamAPenalties - state.teamBPenalties > remB) {
      winner = "A";
    } else if (state.teamBPenalties - state.teamAPenalties > remA) {
      winner = "B";
    }
  } else if (kicksA === kicksB && state.teamAPenalties !== state.teamBPenalties) {
    winner = state.teamAPenalties > state.teamBPenalties ? "A" : "B";
  }

  const winnerCode =
    winner === "A" ? teamACode : winner === "B" ? teamBCode : null;
  const summaryText = winnerCode
    ? `${winnerCode} won on penalties (${state.teamAPenalties}–${state.teamBPenalties})`
    : isSuddenDeath
    ? `Sudden Death • Pens ${state.teamAPenalties}–${state.teamBPenalties}`
    : `Round ${Math.min(5, round)} • Pens ${state.teamAPenalties}–${state.teamBPenalties}`;

  return {
    kicksA,
    kicksB,
    round,
    isSuddenDeath,
    winner,
    winnerCode,
    summaryText,
  };
}

// ==============================================================================
// GENERIC SPORT EVENT STATE (Volleyball / Others)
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
    const rawLast = kState.events[0]?.label || "";
    const cleanedLast = rawLast
      .replace(/\s*\+\s*ALL-OUT\s*\(\+2\)/gi, "")
      .replace(/^ALL-OUT\s*\(\+2\)$/i, "")
      .replace(/^All-Out\s*\(\+2\)$/i, "")
      .trim();
    return `Half ${kState.currentHalf} • Mat ${kState.teamAOnMat}-${kState.teamBOnMat}${
      cleanedLast ? ` • ${cleanedLast}` : ""
    }`;
  }
  if (sportKey === "football") {
    const fState = parseFootballState(matchState, teamAScore, teamBScore);
    if (fState.breakActive) {
      return fState.breakLabel || "Half-Time Break";
    }
    if (fState.penaltyActive || fState.penaltyKicks.length > 0) {
      return `Pens ${fState.teamAPenalties}-${fState.teamBPenalties}`;
    }
    if (fState.goals.length > 0) {
      const last = fState.goals[0];
      return `Half ${fState.currentHalf} • ${last.playerName}${last.minute ? ` ${last.minute}'` : ""}`;
    }
    if (status === "live") {
      return `Half ${fState.currentHalf} • Live`;
    }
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

export function computeUniversalWinProbability(
  sportName: string,
  matchState: unknown,
  teamACode: string,
  teamBCode: string,
  teamAScore?: string | number | null,
  teamBScore?: string | number | null,
  totalOvers?: number | null
): {
  teamAProb: number;
  teamBProb: number;
  favoredCode: string;
  favoredProb: number;
} | null {
  const sportKey = normalizeSportKey(sportName);

  if (sportKey === "cricket") {
    const cState = parseCricketState(matchState, teamAScore, teamBScore, totalOvers);
    return computeCricketWinProbability(cState, teamACode, teamBCode);
  }

  let teamAProb = 50;

  if (sportKey === "kabaddi") {
    const kState = parseKabaddiState(matchState, teamAScore, teamBScore);
    const diff = kState.teamAPoints - kState.teamBPoints;
    const matDiff = kState.teamAOnMat - kState.teamBOnMat;
    const clock = getKabaddiLiveClock(kState);
    const totalHalfSec = Math.max(60, kState.halfDurationMinutes * 60);
    const halfElapsed = 1 - clock.halfRemainingSeconds / totalHalfSec;
    const elapsedRatio =
      kState.currentHalf === 2 ? 0.5 + halfElapsed * 0.5 : halfElapsed * 0.5;
    const progress = Math.max(0.15, Math.min(1, elapsedRatio || (kState.events.length > 0 ? 0.25 : 0.15)));
    const scale = 12 - progress * 5.5;
    const maxSwing = 22 + progress * 24;
    const shift = maxSwing * Math.tanh(diff / scale + matDiff * 0.1);
    teamAProb = Math.min(95, Math.max(5, Math.round(50 + shift)));
  } else if (sportKey === "football") {
    const fState = parseFootballState(matchState, teamAScore, teamBScore);
    if (fState.penaltyActive || fState.penaltyKicks.length > 0) {
      const shootout = computeFootballShootoutStatus(fState, teamACode, teamBCode);
      if (shootout.winner === "A") {
        teamAProb = 99;
      } else if (shootout.winner === "B") {
        teamAProb = 1;
      } else {
        const penDiff = fState.teamAPenalties - fState.teamBPenalties;
        teamAProb = Math.min(92, Math.max(8, Math.round(50 + 36 * Math.tanh(penDiff * 0.7))));
      }
    } else {
      const diff = fState.teamAGoals - fState.teamBGoals;
      const maxSwing = fState.currentHalf === 2 ? 42 : 30;
      teamAProb = Math.min(94, Math.max(6, Math.round(50 + maxSwing * Math.tanh(diff * 0.75))));
    }
  } else {
    const a = parseInt(String(teamAScore ?? "0"), 10) || 0;
    const b = parseInt(String(teamBScore ?? "0"), 10) || 0;
    const diff = a - b;
    const scale = Math.max(6, (a + b) * 0.35);
    teamAProb = Math.min(88, Math.max(12, Math.round(50 + 35 * Math.tanh(diff / scale))));
  }

  const teamBProb = 100 - teamAProb;
  const favoredCode = teamAProb >= teamBProb ? teamACode : teamBCode;
  const favoredProb = Math.max(teamAProb, teamBProb);
  return { teamAProb, teamBProb, favoredCode, favoredProb };
}
