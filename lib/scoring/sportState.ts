/**
 * AshokaSports Live — Shared Sport-Specific Scoring Engine & State Helpers
 * Handles structured live state for Cricket, Kabaddi, and general team/court sports.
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
  | "W";

export interface CricketBallEvent {
  id: string;
  innings: 1 | 2;
  battingTeam: "A" | "B";
  overDisplay: string;
  label: string;
  runsAwarded: number;
  legalBall: boolean;
  isWicket: boolean;
  isBoundary: boolean;
  extrasType?: "WD" | "NB" | "B" | "LB";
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
  };
  events: CricketBallEvent[];
}

export interface CricketSnapshot {
  currentInnings: 1 | 2;
  targetRuns: number | null;
  innings1: CricketInningsState;
  innings2: CricketInningsState;
}

export interface CricketMatchState {
  sport: "cricket";
  totalOvers: number;
  currentInnings: 1 | 2;
  targetRuns: number | null;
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
const MAX_HISTORY = 80;

export function normalizeSportKey(sportName: string): "cricket" | "kabaddi" | "football" | "volleyball" | "other" {
  const s = (sportName || "").trim().toLowerCase();
  if (s.includes("cricket")) return "cricket";
  if (s.includes("kabaddi")) return "kabaddi";
  if (s.includes("football")) return "football";
  if (s.includes("volleyball")) return "volleyball";
  return "other";
}

// ==============================================================================
// CRICKET ENGINE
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
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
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
    events: [...inn.events],
  };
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
    innings1: emptyInnings(firstBattingTeam),
    innings2: emptyInnings(firstBattingTeam === "A" ? "B" : "A"),
    history: [],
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
      innings1: {
        ...emptyInnings(obj.innings1.battingTeam === "B" ? "B" : "A"),
        ...obj.innings1,
        extras: {
          wides: Number(obj.innings1?.extras?.wides) || 0,
          noBalls: Number(obj.innings1?.extras?.noBalls) || 0,
          byes: Number(obj.innings1?.extras?.byes) || 0,
          legByes: Number(obj.innings1?.extras?.legByes) || 0,
        },
        events: Array.isArray(obj.innings1?.events) ? obj.innings1.events : [],
      },
      innings2: {
        ...emptyInnings(obj.innings2.battingTeam === "A" ? "A" : "B"),
        ...obj.innings2,
        extras: {
          wides: Number(obj.innings2?.extras?.wides) || 0,
          noBalls: Number(obj.innings2?.extras?.noBalls) || 0,
          byes: Number(obj.innings2?.extras?.byes) || 0,
          legByes: Number(obj.innings2?.extras?.legByes) || 0,
        },
        events: Array.isArray(obj.innings2?.events) ? obj.innings2.events : [],
      },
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
    innings1: cloneInnings(state.innings1),
    innings2: cloneInnings(state.innings2),
  };
  return [...state.history, snap].slice(-MAX_HISTORY);
}

export function applyCricketBall(
  state: CricketMatchState,
  kind: CricketBallKind,
  extraRuns: number = 1
): CricketMatchState {
  const activeKey = state.currentInnings === 1 ? "innings1" : "innings2";
  const current = cloneInnings(state[activeKey]);

  const isLegal = kind !== "WD" && kind !== "NB";
  const isWicket = kind === "W";

  let runsAwarded = 0;
  let label: string = kind;
  let extrasType: CricketBallEvent["extrasType"];

  if (kind === "0" || kind === "1" || kind === "2" || kind === "3" || kind === "4" || kind === "6") {
    runsAwarded = Number(kind);
  } else if (kind === "WD") {
    runsAwarded = Math.max(1, extraRuns);
    current.extras.wides += runsAwarded;
    extrasType = "WD";
    label = runsAwarded > 1 ? `WD+${runsAwarded - 1}` : "WD";
  } else if (kind === "NB") {
    runsAwarded = Math.max(1, extraRuns);
    current.extras.noBalls += runsAwarded;
    extrasType = "NB";
    label = runsAwarded > 1 ? `NB+${runsAwarded - 1}` : "NB";
  } else if (kind === "B") {
    runsAwarded = Math.max(1, extraRuns);
    current.extras.byes += runsAwarded;
    extrasType = "B";
    label = runsAwarded > 1 ? `${runsAwarded}B` : "B";
  } else if (kind === "LB") {
    runsAwarded = Math.max(1, extraRuns);
    current.extras.legByes += runsAwarded;
    extrasType = "LB";
    label = runsAwarded > 1 ? `${runsAwarded}LB` : "LB";
  } else if (kind === "W") {
    runsAwarded = 0;
    current.wickets = Math.min(10, current.wickets + 1);
  }

  current.runs += runsAwarded;
  if (isLegal) {
    current.legalBalls += 1;
  }

  const event: CricketBallEvent = {
    id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    innings: state.currentInnings,
    battingTeam: current.battingTeam,
    overDisplay: formatOvers(current.legalBalls),
    label,
    runsAwarded,
    legalBall: isLegal,
    isWicket,
    isBoundary: kind === "4" || kind === "6",
    extrasType,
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
  return {
    ...state,
    currentInnings: innings,
    targetRuns: target,
    history: pushCricketSnapshot(state),
  };
}

export function swapCricketBattingOrder(state: CricketMatchState): CricketMatchState {
  const newFirst: "A" | "B" = state.innings1.battingTeam === "A" ? "B" : "A";
  const newSecond: "A" | "B" = newFirst === "A" ? "B" : "A";
  return {
    ...state,
    innings1: { ...cloneInnings(state.innings1), battingTeam: newFirst },
    innings2: { ...cloneInnings(state.innings2), battingTeam: newSecond },
    history: pushCricketSnapshot(state),
  };
}

export function undoCricketAction(state: CricketMatchState): CricketMatchState {
  if (!state.history || state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    ...state,
    currentInnings: prev.currentInnings,
    targetRuns: prev.targetRuns,
    innings1: cloneInnings(prev.innings1),
    innings2: cloneInnings(prev.innings2),
    history: state.history.slice(0, -1),
  };
}

export function getCricketActiveInnings(state: CricketMatchState): CricketInningsState {
  return state.currentInnings === 1 ? state.innings1 : state.innings2;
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
    innA.runs === 0 && innA.wickets === 0 && innA.legalBalls === 0 && state.currentInnings === 1 && state.innings1.battingTeam !== "A"
      ? "Yet to bat"
      : `${innA.runs}/${innA.wickets}`;
  const teamBScore =
    innB.runs === 0 && innB.wickets === 0 && innB.legalBalls === 0 && state.currentInnings === 1 && state.innings1.battingTeam !== "B"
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
