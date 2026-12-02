"use client";

import React, { useState } from "react";
import {
  RotateCcw,
  ArrowLeftRight,
  AlertCircle,
  Target,
  Clock,
  Users,
  ShieldAlert,
  UserPlus,
  Trophy,
} from "lucide-react";
import {
  CricketMatchState,
  CricketBallKind,
  CricketDismissalType,
  CricketBreakStatus,
  applyCricketBall,
  applyCricketSuperOverBall,
  computeCricketMatchOutcome,
  startCricketSuperOver,
  switchCricketInnings,
  switchCricketSuperOverInnings,
  setCricketToss,
  swapStrikerAndNonStriker,
  undoCricketAction,
  formatOvers,
  computeCRR,
  computeStrikeRate,
  computeEconomy,
  formatPlayerTagName,
  getCricketActiveInnings,
  setActiveCricketPlayers,
  setCricketBreakStatus,
  addCricketRosterPlayer,
} from "@/lib/scoring/sportState";
import { CricketSquadManager } from "@/components/scorer/CricketSquadManager";

interface CricketScorerPanelProps {
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  state: CricketMatchState;
  isLocked: boolean;
  onChangeState: (nextState: CricketMatchState, actionDetail: string) => void;
}

export function CricketScorerPanel({
  teamACode,
  teamAName,
  teamAColor,
  teamBCode,
  teamBName,
  teamBColor,
  state,
  isLocked,
  onChangeState,
}: CricketScorerPanelProps) {
  const [scorerSubTab, setScorerSubTab] = useState<"keypad" | "squad">("keypad");
  const [extraRunsValue, setExtraRunsValue] = useState<number>(1);
  const [quickBowlerInput, setQuickBowlerInput] = useState<string>("");

  // Wicket dismissal modal state
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [dismissalType, setDismissalType] = useState<CricketDismissalType>("caught");
  const [dismissedBatterId, setDismissedBatterId] = useState<string>("");
  const [fielderName, setFielderName] = useState<string>("");
  const [incomingBatterId, setIncomingBatterId] = useState<string>("");
  const [runOutRuns, setRunOutRuns] = useState<number>(0);

  const activeInnings = getCricketActiveInnings(state);
  const battingSide = activeInnings.battingTeam;
  const bowlingSide = battingSide === "A" ? "B" : "A";
  const battingCode = battingSide === "A" ? teamACode : teamBCode;
  const bowlingCode = bowlingSide === "A" ? teamACode : teamBCode;
  const battingColor = battingSide === "A" ? teamAColor : teamBColor;

  const innA = state.innings1.battingTeam === "A" ? state.innings1 : state.innings2;
  const innB = state.innings1.battingTeam === "B" ? state.innings1 : state.innings2;

  const bowlingRoster = bowlingSide === "A" ? state.teamARoster : state.teamBRoster;
  const availableBatters = activeInnings.batters.filter((b) => b.status !== "out");
  const yetToBatBatters = activeInnings.batters.filter((b) => b.status === "yet_to_bat");

  const activeStriker = activeInnings.batters.find((b) => b.id === activeInnings.strikerId) || null;
  const activeNonStriker =
    activeInnings.batters.find((b) => b.id === activeInnings.nonStrikerId) || null;
  const activeBowler =
    activeInnings.bowlers.find((bw) => bw.id === activeInnings.currentBowlerId) || null;

  const maxBalls = state.totalOvers * 6;
  const clampedLegalBalls = Math.min(activeInnings.legalBalls, maxBalls);
  const oversCompleted = formatOvers(clampedLegalBalls);
  const crr = computeCRR(activeInnings.runs, clampedLegalBalls);
  const isInningsOver =
    activeInnings.legalBalls >= maxBalls ||
    activeInnings.wickets >= 10 ||
    (state.currentInnings === 2 &&
      state.targetRuns !== null &&
      activeInnings.runs >= state.targetRuns);
  const outcome = computeCricketMatchOutcome(state, teamACode, teamBCode);
  const needsNewBowler =
    !isInningsOver &&
    activeInnings.legalBalls > 0 &&
    activeInnings.legalBalls % 6 === 0 &&
    !activeInnings.currentBowlerId;
  const needsNewBatter =
    !isInningsOver &&
    activeInnings.wickets > 0 &&
    yetToBatBatters.length > 0 &&
    (!activeInnings.strikerId || !activeInnings.nonStrikerId);
  const vacatedSlotLabel = !activeInnings.strikerId
    ? "Striker"
    : !activeInnings.nonStrikerId
    ? "Non-Striker"
    : null;
  const activeCreaseBatters = [activeStriker, activeNonStriker].filter(
    (b): b is NonNullable<typeof b> => Boolean(b)
  );

  const ballsRemaining = Math.max(0, maxBalls - clampedLegalBalls);
  const runsNeeded =
    state.currentInnings === 2 && state.targetRuns !== null
      ? Math.max(0, state.targetRuns - activeInnings.runs)
      : null;
  const requiredRunRate =
    runsNeeded !== null && ballsRemaining > 0
      ? ((runsNeeded * 6) / ballsRemaining).toFixed(2)
      : null;

  const handleBall = (kind: CricketBallKind) => {
    if (isLocked || isInningsOver || needsNewBowler || needsNewBatter) return;
    if (kind === "W") {
      // Open detailed dismissal dialog so bowler wickets, fielder, and next batter are cleanly recorded
      setDismissedBatterId(activeInnings.strikerId || activeInnings.nonStrikerId || "");
      setDismissalType("caught");
      setFielderName("");
      setRunOutRuns(0);
      const firstWaiting = yetToBatBatters[0]?.id || "";
      setIncomingBatterId(firstWaiting);
      setShowWicketModal(true);
      return;
    }

    const runsArg =
      kind === "WD" || kind === "NB" || kind === "B" || kind === "LB" || kind === "P"
        ? extraRunsValue
        : 1;
    const next = applyCricketBall(state, kind, runsArg);
    const nextActive = getCricketActiveInnings(next);
    const detail = `${battingCode} ${nextActive.runs}/${nextActive.wickets} (${formatOvers(
      nextActive.legalBalls
    )}/${next.totalOvers} ov) • Last: ${kind}${
      kind === "WD" || kind === "NB" || kind === "B" || kind === "LB" || kind === "P"
        ? runsArg > 1
          ? `+${runsArg}`
          : ""
        : ""
    }`;
    if (extraRunsValue !== 1) setExtraRunsValue(1);
    onChangeState(next, detail);
  };

  const handleConfirmWicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    let next = applyCricketBall(state, "W", 0, {
      type: dismissalType,
      fielderName: fielderName.trim() || undefined,
      dismissedBatterId: dismissedBatterId || undefined,
      completedRuns: dismissalType === "run out" ? runOutRuns : 0,
    });
    if (incomingBatterId) {
      const nextInn = getCricketActiveInnings(next);
      if (!nextInn.strikerId) {
        next = setActiveCricketPlayers(next, { strikerId: incomingBatterId });
      } else if (!nextInn.nonStrikerId) {
        next = setActiveCricketPlayers(next, { nonStrikerId: incomingBatterId });
      }
    }
    const nextActive = getCricketActiveInnings(next);
    setShowWicketModal(false);
    onChangeState(
      next,
      `WICKET! ${battingCode} ${nextActive.runs}/${nextActive.wickets} (${formatOvers(
        nextActive.legalBalls
      )}/${next.totalOvers} ov)`
    );
  };

  const handleUndo = () => {
    if (isLocked || state.history.length === 0) return;
    const next = undoCricketAction(state);
    const nextActive = getCricketActiveInnings(next);
    const nextBatCode = nextActive.battingTeam === "A" ? teamACode : teamBCode;
    onChangeState(
      next,
      `Undo -> ${nextBatCode} ${nextActive.runs}/${nextActive.wickets} (${formatOvers(
        nextActive.legalBalls
      )}/${next.totalOvers} ov)`
    );
  };

  const handleSwitchInnings = (inn: 1 | 2) => {
    if (isLocked || state.currentInnings === inn) return;
    const next = switchCricketInnings(state, inn);
    const nextActive = getCricketActiveInnings(next);
    const nextBatCode = nextActive.battingTeam === "A" ? teamACode : teamBCode;
    onChangeState(
      next,
      inn === 2
        ? `2nd Innings started: ${nextBatCode} chasing Target ${next.targetRuns}`
        : `Switched to 1st Innings (${nextBatCode} batting)`
    );
  };

  const playStarted =
    state.innings1.legalBalls > 0 ||
    state.innings1.runs > 0 ||
    state.innings2.legalBalls > 0 ||
    state.innings2.runs > 0;

  const activeTossWinner: "A" | "B" =
    state.tossWinner ?? state.innings1.battingTeam;
  const activeTossDecision: "bat" | "bowl" = state.tossDecision ?? "bat";

  const handleTossChange = (winner: "A" | "B", decision: "bat" | "bowl") => {
    if (isLocked || playStarted) return;
    const next = setCricketToss(state, winner, decision);
    const winCode = winner === "A" ? teamACode : teamBCode;
    const batCode = next.innings1.battingTeam === "A" ? teamACode : teamBCode;
    onChangeState(
      next,
      `Toss: ${winCode} elected to ${decision} first (${batCode} batting first)`
    );
  };

  const handleTotalOversChange = (newOvers: number) => {
    if (isLocked || !Number.isFinite(newOvers) || newOvers < 1 || newOvers > 100) return;
    const next: CricketMatchState = {
      ...state,
      totalOvers: Math.round(newOvers),
    };
    onChangeState(next, `Match overs set to ${next.totalOvers} overs`);
  };

  const handleQuickAddBowler = () => {
    if (isLocked || !quickBowlerInput.trim()) return;
    const name = quickBowlerInput.trim();
    const withPlayer = addCricketRosterPlayer(state, bowlingSide, name);
    const updatedRoster =
      bowlingSide === "A" ? withPlayer.teamARoster : withPlayer.teamBRoster;
    const created = updatedRoster[updatedRoster.length - 1];
    const finalState = created
      ? setActiveCricketPlayers(withPlayer, { bowlerId: created.id })
      : withPlayer;
    setQuickBowlerInput("");
    onChangeState(finalState, `Added & selected ${name} (${bowlingCode}) as active bowler`);
  };

  return (
    <div className="space-y-6">
      {/* Innings, Overs & View Switcher Strip */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-white border border-[#E2E8F0] rounded-lg">
            <button
              type="button"
              onClick={() => handleSwitchInnings(1)}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-all ${
                state.currentInnings === 1
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              1st Innings ({state.innings1.battingTeam === "A" ? teamACode : teamBCode})
            </button>
            <button
              type="button"
              onClick={() => handleSwitchInnings(2)}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-all ${
                state.currentInnings === 2
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              2nd Innings ({state.innings2.battingTeam === "A" ? teamACode : teamBCode})
            </button>
          </div>

          {/* Toss Win + Bat First / Bowl First */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white border border-[#E2E8F0] rounded-lg px-2 py-1">
            <span className="text-[11px] font-bold text-[#475569]">Toss:</span>
            <select
              disabled={isLocked || playStarted}
              value={activeTossWinner}
              onChange={(e) =>
                handleTossChange(e.target.value as "A" | "B", activeTossDecision)
              }
              aria-label="Toss Winner"
              className="h-6 px-1.5 rounded bg-slate-50 border border-[#E2E8F0] text-[11px] font-extrabold text-[#0F172A] disabled:opacity-60"
            >
              <option value="A">{teamACode}</option>
              <option value="B">{teamBCode}</option>
            </select>
            <div className="inline-flex rounded bg-slate-100 p-0.5">
              {(["bat", "bowl"] as const).map((dec) => (
                <button
                  key={dec}
                  type="button"
                  disabled={isLocked || playStarted}
                  onClick={() => handleTossChange(activeTossWinner, dec)}
                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition-colors disabled:opacity-60 ${
                    activeTossDecision === dec
                      ? "bg-[#1E3A8A] text-white"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  {dec === "bat" ? "Bat First" : "Bowl First"}
                </button>
              ))}
            </div>
          </div>

          <div className="inline-flex p-1 bg-white border border-[#E2E8F0] rounded-lg">
            <button
              type="button"
              onClick={() => setScorerSubTab("keypad")}
              className={`px-3 py-1 rounded text-xs font-bold ${
                scorerSubTab === "keypad"
                  ? "bg-[#1E3A8A] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Live Ball Keypad
            </button>
            <button
              type="button"
              onClick={() => setScorerSubTab("squad")}
              className={`px-3 py-1 rounded text-xs font-bold flex items-center gap-1 ${
                scorerSubTab === "squad"
                  ? "bg-[#1E3A8A] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                Playing XI &amp; (c)/(wk) ({state.teamARoster.length + state.teamBRoster.length})
              </span>
            </button>
          </div>
        </div>

        {/* Overs Configuration */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1">
            <Clock className="w-3.5 h-3.5 text-[#1E3A8A]" />
            <span className="text-[11px] font-bold text-[#475569]">Overs:</span>
            {[5, 10, 12, 20].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleTotalOversChange(preset)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition-colors ${
                  state.totalOvers === preset
                    ? "bg-[#1E3A8A] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {preset}
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={100}
              value={state.totalOvers}
              onChange={(e) => handleTotalOversChange(Number(e.target.value))}
              className="w-12 h-6 px-1.5 text-center rounded border border-[#E2E8F0] text-xs font-mono font-bold text-[#0F172A]"
              aria-label="Custom total overs"
            />
          </div>

          {/* Break Status Controls */}
          <div className="flex items-center gap-1.5 bg-white border border-[#E2E8F0] rounded-lg px-2 py-1">
            <span className="text-[11px] font-bold text-[#475569]">Break:</span>
            {(
              [
                { key: "innings_break", label: "Innings Break" },
                { key: "drinks_break", label: "Drinks Break" },
              ] as const
            ).map((brk) => {
              const active = state.breakStatus === brk.key;
              return (
                <button
                  key={brk.key}
                  type="button"
                  disabled={isLocked}
                  onClick={() => {
                    const nextStatus: CricketBreakStatus = active ? "none" : brk.key;
                    const next = setCricketBreakStatus(state, nextStatus);
                    onChangeState(
                      next,
                      nextStatus === "none"
                        ? `${brk.label} ended • Play resumed`
                        : `${brk.label} underway`
                    );
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                    active
                      ? "bg-amber-500 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-900"
                  }`}
                >
                  {brk.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dual Team Score Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          className={`p-5 rounded-2xl border-2 transition-all ${
            battingSide === "A"
              ? "bg-blue-50/40 border-[#1E3A8A] shadow-xs"
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: teamAColor }} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg text-[#0F172A]">{teamACode}</span>
                  {battingSide === "A" && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#DC2626] text-white">
                      Batting
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#475569] truncate">{teamAName}</div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-3xl font-extrabold font-mono tabular-nums text-[#0F172A]">
                {innA.runs}/{innA.wickets}
              </div>
              <div className="text-xs font-mono text-[#475569]">
                {formatOvers(innA.legalBalls)} / {state.totalOvers} ov • CRR{" "}
                {computeCRR(innA.runs, innA.legalBalls)}
              </div>
            </div>
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl border-2 transition-all ${
            battingSide === "B"
              ? "bg-blue-50/40 border-[#1E3A8A] shadow-xs"
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: teamBColor }} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg text-[#0F172A]">{teamBCode}</span>
                  {battingSide === "B" && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#DC2626] text-white">
                      Batting
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#475569] truncate">{teamBName}</div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-3xl font-extrabold font-mono tabular-nums text-[#0F172A]">
                {innB.runs}/{innB.wickets}
              </div>
              <div className="text-xs font-mono text-[#475569]">
                {formatOvers(innB.legalBalls)} / {state.totalOvers} ov • CRR{" "}
                {computeCRR(innB.runs, innB.legalBalls)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2nd Innings Target Banner */}
      {state.currentInnings === 2 && state.targetRuns !== null && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-950">
            <Target className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Target: <span className="font-mono">{state.targetRuns}</span> runs
            </span>
          </div>
          <div className="font-semibold text-amber-900">
            {runsNeeded === 0 ? (
              <span className="text-emerald-700 font-extrabold">Target Achieved!</span>
            ) : (
              <span>
                {battingCode} needs <strong className="font-mono">{runsNeeded}</strong> runs in{" "}
                <strong className="font-mono">{ballsRemaining}</strong> balls
                {requiredRunRate ? ` (RRR: ${requiredRunRate})` : ""}
              </span>
            )}
          </div>
        </div>
      )}

      {scorerSubTab === "squad" ? (
        <CricketSquadManager
          teamACode={teamACode}
          teamAName={teamAName}
          teamAColor={teamAColor}
          teamBCode={teamBCode}
          teamBName={teamBName}
          teamBColor={teamBColor}
          state={state}
          isLocked={isLocked}
          onChangeState={onChangeState}
        />
      ) : (
        <div className="space-y-5">
          {/* Active Striker, Non-Striker & Bowler Control Strip */}
          <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
                On-Field Batters ({battingCode}) &amp; Bowler ({bowlingCode})
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLocked || (!activeInnings.strikerId && !activeInnings.nonStrikerId)}
                  onClick={() =>
                    onChangeState(swapStrikerAndNonStriker(state), "Rotated strike manually")
                  }
                  className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-45 text-[11px] font-bold text-[#0F172A] flex items-center gap-1"
                >
                  <ArrowLeftRight className="w-3 h-3 text-[#1E3A8A]" />
                  <span>Swap Strike</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScorerSubTab("squad")}
                  className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[11px] font-bold text-[#1E3A8A] border border-blue-200"
                >
                  Manage XI / (c) / (wk)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {/* Striker Select */}
              <div
                className={`p-3 rounded-lg border space-y-1.5 ${
                  needsNewBatter && !activeInnings.strikerId
                    ? "bg-red-50 border-red-400 ring-1 ring-red-300"
                    : "bg-blue-50/40 border-blue-200"
                }`}
              >
                <label
                  className={`block font-extrabold ${
                    needsNewBatter && !activeInnings.strikerId
                      ? "text-red-800"
                      : "text-[#1E3A8A]"
                  }`}
                >
                  {needsNewBatter && !activeInnings.strikerId
                    ? "Select New Batsman (Striker *)"
                    : "Striker *"}
                </label>
                <select
                  disabled={isLocked || isInningsOver}
                  value={activeInnings.strikerId || ""}
                  onChange={(e) =>
                    onChangeState(
                      setActiveCricketPlayers(state, { strikerId: e.target.value || null }),
                      "Updated active striker"
                    )
                  }
                  className="w-full h-8 px-2 rounded bg-white border border-blue-300 font-bold"
                >
                  <option value="">
                    {needsNewBatter && !activeInnings.strikerId
                      ? "-- Select New Batsman --"
                      : "-- Select Striker --"}
                  </option>
                  {(needsNewBatter && !activeInnings.strikerId
                    ? yetToBatBatters
                    : availableBatters.filter((b) => b.id !== activeInnings.nonStrikerId)
                  ).map((b) => (
                    <option key={b.id} value={b.id}>
                      {formatPlayerTagName(b.name, b.isCaptain, b.isWicketkeeper)} ({b.runs}*{b.balls > 0 ? ` in ${b.balls}b` : ""})
                    </option>
                  ))}
                </select>
                {activeStriker && (
                  <div className="font-mono text-[11px] text-[#0F172A]">
                    <strong>{activeStriker.runs}</strong>({activeStriker.balls}) • 4s:{" "}
                    {activeStriker.fours} • 6s: {activeStriker.sixes} • SR{" "}
                    {computeStrikeRate(activeStriker.runs, activeStriker.balls)}
                  </div>
                )}
              </div>

              {/* Non-Striker Select */}
              <div
                className={`p-3 rounded-lg border space-y-1.5 ${
                  needsNewBatter && !activeInnings.nonStrikerId
                    ? "bg-red-50 border-red-400 ring-1 ring-red-300"
                    : "bg-[#F8FAFC] border-[#E2E8F0]"
                }`}
              >
                <label
                  className={`block font-extrabold ${
                    needsNewBatter && !activeInnings.nonStrikerId
                      ? "text-red-800"
                      : "text-[#475569]"
                  }`}
                >
                  {needsNewBatter && !activeInnings.nonStrikerId
                    ? "Select New Batsman (Non-Striker)"
                    : "Non-Striker"}
                </label>
                <select
                  disabled={isLocked || isInningsOver}
                  value={activeInnings.nonStrikerId || ""}
                  onChange={(e) =>
                    onChangeState(
                      setActiveCricketPlayers(state, { nonStrikerId: e.target.value || null }),
                      "Updated non-striker"
                    )
                  }
                  className="w-full h-8 px-2 rounded bg-white border border-[#E2E8F0] font-bold"
                >
                  <option value="">
                    {needsNewBatter && !activeInnings.nonStrikerId
                      ? "-- Select New Batsman --"
                      : "-- Select Non-Striker --"}
                  </option>
                  {(needsNewBatter && !activeInnings.nonStrikerId
                    ? yetToBatBatters
                    : availableBatters.filter((b) => b.id !== activeInnings.strikerId)
                  ).map((b) => (
                    <option key={b.id} value={b.id}>
                      {formatPlayerTagName(b.name, b.isCaptain, b.isWicketkeeper)} ({b.runs}{b.balls > 0 ? ` in ${b.balls}b` : ""})
                    </option>
                  ))}
                </select>
                {activeNonStriker && (
                  <div className="font-mono text-[11px] text-[#475569]">
                    <strong>{activeNonStriker.runs}</strong>({activeNonStriker.balls}) • 4s:{" "}
                    {activeNonStriker.fours} • 6s: {activeNonStriker.sixes} • SR{" "}
                    {computeStrikeRate(activeNonStriker.runs, activeNonStriker.balls)}
                  </div>
                )}
              </div>

              {/* Bowler Select + Quick Add */}
              <div
                className={`p-3 rounded-lg border space-y-1.5 ${
                  needsNewBowler
                    ? "bg-amber-50 border-amber-400 ring-1 ring-amber-300"
                    : "bg-[#F8FAFC] border-[#E2E8F0]"
                }`}
              >
                <label className="block font-extrabold text-[#0F172A]">
                  Current Bowler ({bowlingCode}) {needsNewBowler ? "• Change Required" : ""}
                </label>
                <select
                  disabled={isLocked || isInningsOver}
                  value={activeInnings.currentBowlerId || ""}
                  onChange={(e) =>
                    onChangeState(
                      setActiveCricketPlayers(state, { bowlerId: e.target.value || null }),
                      "Updated current bowler"
                    )
                  }
                  className="w-full h-8 px-2 rounded bg-white border border-[#E2E8F0] font-bold"
                >
                  <option value="">-- Select Bowler --</option>
                  {bowlingRoster.map((p) => {
                    const isPrevOverBowler =
                      activeInnings.legalBalls > 0 &&
                      activeInnings.legalBalls % 6 === 0 &&
                      activeInnings.lastCompletedOverBowlerId === p.id &&
                      bowlingRoster.length > 1;
                    return (
                      <option key={p.id} value={p.id} disabled={isPrevOverBowler}>
                        {formatPlayerTagName(p.name, p.isCaptain, p.isWicketkeeper)}
                        {isPrevOverBowler ? " (Bowled prev over)" : ""}
                      </option>
                    );
                  })}
                </select>
                {activeBowler ? (
                  <div className="font-mono text-[11px] text-[#0F172A]">
                    O: {formatOvers(activeBowler.legalBalls)} • M: {activeBowler.maidens} • R:{" "}
                    {activeBowler.runsConceded} • W: {activeBowler.wickets} • Econ{" "}
                    {computeEconomy(activeBowler.runsConceded, activeBowler.legalBalls)}
                  </div>
                ) : (
                  <div className="flex items-center gap-1 pt-0.5">
                    <input
                      type="text"
                      value={quickBowlerInput}
                      onChange={(e) => setQuickBowlerInput(e.target.value)}
                      placeholder={`Quick add ${bowlingCode} bowler`}
                      className="flex-1 h-7 px-2 rounded bg-white border border-[#E2E8F0] text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={handleQuickAddBowler}
                      className="h-7 px-2 rounded bg-[#1E3A8A] text-white text-[10px] font-bold flex items-center gap-0.5"
                    >
                      <UserPlus className="w-3 h-3" />
                      Add
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Daylight Ball-by-Ball Scorer Keypad */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: battingColor }} />
                <span className="text-sm font-extrabold text-[#0F172A]">
                  Scoring for {battingCode} • Innings {state.currentInnings}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-mono font-bold text-[#1E3A8A]">
                <span>
                  Overs: {oversCompleted}/{state.totalOvers}
                </span>
                <span>•</span>
                <span>CRR: {crr}</span>
                {state.currentInnings === 2 && (
                  <>
                    <span>•</span>
                    <span className="text-amber-800">RRR: {requiredRunRate ?? "—"}</span>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={isLocked || state.history.length === 0}
                  className="ml-1 px-3 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed text-amber-900 border border-amber-300 font-sans text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
                  title="Undo last ball / action"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Undo ({state.history.length})</span>
                </button>
              </div>
            </div>

            {state.currentInnings === 2 && state.targetRuns !== null && !outcome.isFinished && (
              <div className="p-2.5 px-3.5 rounded-lg bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-[#1E3A8A]">
                  Target: {state.targetRuns} • Need {runsNeeded} run{runsNeeded === 1 ? "" : "s"} in{" "}
                  {ballsRemaining} ball{ballsRemaining === 1 ? "" : "s"} ({formatOvers(ballsRemaining)} ov rem)
                </span>
                <span className="font-mono font-bold text-[#0F172A]">
                  CRR {crr} • RRR {requiredRunRate ?? "—"}
                </span>
              </div>
            )}

            {state.currentInnings === 1 && isInningsOver && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-950 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    <strong>Innings Break:</strong>{" "}
                    {activeInnings.wickets >= 10
                      ? `All 10 wickets down (${battingCode} ${activeInnings.runs}/${activeInnings.wickets}).`
                      : `All ${state.totalOvers} overs completed (${battingCode} ${activeInnings.runs}/${activeInnings.wickets}).`}{" "}
                    Target for {bowlingCode}: <strong>{activeInnings.runs + 1}</strong>.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => handleSwitchInnings(2)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white font-extrabold text-xs shrink-0"
                >
                  Start 2nd Innings
                </button>
              </div>
            )}

            {outcome.isFinished && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-extrabold text-emerald-950 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{outcome.resultText}</span>
                </div>
                {outcome.isTie && !state.superOver?.active && (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      onChangeState(
                        startCricketSuperOver(state),
                        `Super Over started (${teamACode} vs ${teamBCode})`
                      )
                    }
                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shrink-0"
                  >
                    Start Super Over
                  </button>
                )}
              </div>
            )}

            {/* Super Over Scorer Panel (When Match Tied & Super Over Active) */}
            {state.superOver?.active && (() => {
              const so = state.superOver;
              const soInn = so.currentInnings === 1 ? so.innings1 : so.innings2;
              const soBatCode = soInn.battingTeam === "A" ? teamACode : teamBCode;
              const so1Code = so.innings1.battingTeam === "A" ? teamACode : teamBCode;
              const so2Code = so.innings2.battingTeam === "A" ? teamACode : teamBCode;
              const soInnDone =
                soInn.wickets >= 2 ||
                soInn.legalBalls >= 6 ||
                (so.currentInnings === 2 && so.targetRuns !== null && soInn.runs >= so.targetRuns);

              return (
                <div className="p-4 rounded-xl bg-amber-50/70 border-2 border-amber-300 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200">
                    <div className="flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-700" />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-950">
                        Super Over (1 Over • Max 2 Wickets)
                      </span>
                    </div>
                    <div className="inline-flex p-0.5 bg-white border border-amber-200 rounded-lg text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeState(switchCricketSuperOverInnings(state, 1), "Super Over 1st Inn")
                        }
                        className={`px-2.5 py-1 rounded font-bold ${
                          so.currentInnings === 1 ? "bg-[#1E3A8A] text-white" : "text-slate-700"
                        }`}
                      >
                        {so1Code}: {so.innings1.runs}/{so.innings1.wickets} ({formatOvers(so.innings1.legalBalls)})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeState(switchCricketSuperOverInnings(state, 2), "Super Over 2nd Inn")
                        }
                        className={`px-2.5 py-1 rounded font-bold ${
                          so.currentInnings === 2 ? "bg-[#1E3A8A] text-white" : "text-slate-700"
                        }`}
                      >
                        {so2Code}: {so.innings2.runs}/{so.innings2.wickets} ({formatOvers(so.innings2.legalBalls)})
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#0F172A]">
                      {soBatCode} Batting: {soInn.runs}/{soInn.wickets} ({formatOvers(soInn.legalBalls)}/1.0 ov)
                      {so.currentInnings === 2 && so.targetRuns !== null ? ` • Target ${so.targetRuns}` : ""}
                    </span>
                    <div className="flex items-center gap-1 flex-wrap">
                      {soInn.events.map((ev, i) => (
                        <span
                          key={i}
                          className="px-1.5 py-0.5 rounded bg-white border border-amber-200 font-mono text-[10px] font-bold"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
                    {(["0", "1", "2", "3", "4", "6", "WD", "NB", "W"] as CricketBallKind[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        disabled={isLocked || soInnDone}
                        onClick={() => {
                          const next = applyCricketSuperOverBall(state, k, 1);
                          const nextOutcome = computeCricketMatchOutcome(next, teamACode, teamBCode);
                          onChangeState(
                            next,
                            nextOutcome.superOverResultText ||
                              `Super Over (${soBatCode}): ${k}`
                          );
                        }}
                        className={`h-9 rounded-lg border font-extrabold text-xs disabled:opacity-45 ${
                          k === "W"
                            ? "bg-red-50 border-red-300 text-red-800"
                            : k === "4" || k === "6"
                            ? "bg-blue-50 border-blue-300 text-blue-900"
                            : "bg-white border-slate-300 text-[#0F172A]"
                        }`}
                      >
                        {k === "0" ? "•" : k}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {needsNewBowler && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Over complete! Select a new bowler above (same bowler cannot bowl consecutive overs) before the next delivery.
                </span>
              </div>
            )}

            {needsNewBatter && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-xs font-bold text-red-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                <span>
                  Wicket fallen! Select the new {vacatedSlotLabel || "batter"} in the{" "}
                  <strong>Select New Batsman</strong> slot above before bowling the next delivery.
                </span>
              </div>
            )}

            {/* Legal Scoring Runs Row */}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Runs Scored (Counts as Legal Ball):
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {(["0", "1", "2", "3", "4", "6"] as CricketBallKind[]).map((runBtn) => (
                  <button
                    key={runBtn}
                    type="button"
                    disabled={isLocked || isInningsOver || needsNewBowler || needsNewBatter}
                    onClick={() => handleBall(runBtn)}
                    className={`h-14 rounded-xl border-2 font-extrabold text-lg shadow-xs active:scale-95 transition-all disabled:opacity-50 ${
                      runBtn === "4"
                        ? "bg-blue-50 border-blue-400 text-blue-800 hover:bg-blue-100"
                        : runBtn === "6"
                        ? "bg-purple-50 border-purple-400 text-purple-800 hover:bg-purple-100"
                        : runBtn === "0"
                        ? "bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200"
                        : "bg-white border-slate-300 text-[#0F172A] hover:border-slate-500"
                    }`}
                  >
                    {runBtn === "0" ? "Dot (0)" : `+${runBtn}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Extras & Wicket Row */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Extras, Penalty &amp; Dismissals:
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-[11px] font-semibold text-[#475569]">Runs on Extra:</span>
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setExtraRunsValue(val)}
                      className={`w-7 h-7 rounded-md font-mono font-bold text-xs border transition-colors ${
                        extraRunsValue === val
                          ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                          : "bg-white text-slate-700 border-[#E2E8F0] hover:bg-slate-100"
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                <button
                  type="button"
                  disabled={isLocked || isInningsOver || needsNewBowler || needsNewBatter}
                  onClick={() => handleBall("WD")}
                  className="h-14 rounded-xl bg-amber-50 border-2 border-amber-300 hover:bg-amber-100 text-amber-900 font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
                >
                  Wide (+{extraRunsValue})
                  <span className="block text-[10px] font-normal text-amber-700">No ball count</span>
                </button>
                <button
                  type="button"
                  disabled={isLocked || isInningsOver || needsNewBowler || needsNewBatter}
                  onClick={() => handleBall("NB")}
                  className="h-14 rounded-xl bg-amber-50 border-2 border-amber-300 hover:bg-amber-100 text-amber-900 font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
                >
                  No Ball (+{extraRunsValue})
                  <span className="block text-[10px] font-normal text-amber-700">Batter ball+1</span>
                </button>
                <button
                  type="button"
                  disabled={isLocked || isInningsOver || needsNewBowler || needsNewBatter}
                  onClick={() => handleBall("B")}
                  className="h-14 rounded-xl bg-white border-2 border-slate-300 hover:border-slate-500 text-[#0F172A] font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
                >
                  Bye (+{extraRunsValue})
                  <span className="block text-[10px] font-normal text-slate-500">Legal ball</span>
                </button>
                <button
                  type="button"
                  disabled={isLocked || isInningsOver || needsNewBowler || needsNewBatter}
                  onClick={() => handleBall("LB")}
                  className="h-14 rounded-xl bg-white border-2 border-slate-300 hover:border-slate-500 text-[#0F172A] font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
                >
                  Leg Bye (+{extraRunsValue})
                  <span className="block text-[10px] font-normal text-slate-500">Legal ball</span>
                </button>
                <button
                  type="button"
                  disabled={isLocked || isInningsOver || needsNewBowler || needsNewBatter}
                  onClick={() => handleBall("P")}
                  className="h-14 rounded-xl bg-white border-2 border-slate-300 hover:border-slate-500 text-[#0F172A] font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
                >
                  Penalty (+{extraRunsValue})
                  <span className="block text-[10px] font-normal text-slate-500">Team extra</span>
                </button>
                <button
                  type="button"
                  disabled={isLocked || isInningsOver || needsNewBowler || needsNewBatter}
                  onClick={() => handleBall("W")}
                  className="h-14 rounded-xl bg-red-50 border-2 border-red-400 hover:bg-red-100 text-red-800 font-extrabold text-base shadow-xs active:scale-95 transition-all disabled:opacity-50"
                >
                  WICKET
                  <span className="block text-[10px] font-semibold text-red-600">Dismissal</span>
                </button>
              </div>
            </div>

            {/* Recent Balls & Extras Strip */}
            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold uppercase text-slate-500 mr-1">
                  Recent Balls:
                </span>
                {activeInnings.events.length === 0 ? (
                  <span className="text-xs text-slate-400 italic">No balls bowled yet</span>
                ) : (
                  activeInnings.events.slice(0, 12).map((ev) => (
                    <span
                      key={ev.id}
                      title={ev.commentary || `Over ${ev.overDisplay} • ${ev.label}`}
                      className={`inline-flex items-center justify-center min-w-[30px] h-7 px-1.5 rounded-md font-mono text-xs font-extrabold border ${
                        ev.isWicket
                          ? "bg-red-600 text-white border-red-700"
                          : ev.label === "4"
                          ? "bg-blue-600 text-white border-blue-700"
                          : ev.label === "6"
                          ? "bg-purple-600 text-white border-purple-700"
                          : ev.extrasType === "WD" || ev.extrasType === "NB"
                          ? "bg-amber-100 text-amber-900 border-amber-300"
                          : ev.label === "0"
                          ? "bg-slate-200 text-slate-700 border-slate-300"
                          : "bg-white text-[#0F172A] border-slate-300"
                      }`}
                    >
                      {ev.label}
                    </span>
                  ))
                )}
              </div>

              <div className="text-[11px] font-mono text-[#475569] shrink-0">
                Extras: b {activeInnings.extras.byes} • lb {activeInnings.extras.legByes} • wd{" "}
                {activeInnings.extras.wides} • nb {activeInnings.extras.noBalls} • p{" "}
                {activeInnings.extras.penalty}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WICKET DISMISSAL MODAL */}
      {showWicketModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-red-700 font-extrabold text-base pb-3 border-b border-slate-100">
              <ShieldAlert className="w-5 h-5" />
              <span>Record Wicket Dismissal</span>
            </div>

            <form onSubmit={handleConfirmWicket} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Dismissal Type:</label>
                <select
                  value={dismissalType}
                  onChange={(e) => setDismissalType(e.target.value as CricketDismissalType)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                >
                  <option value="caught">Caught (c Fielder b Bowler)</option>
                  <option value="bowled">Bowled (b Bowler)</option>
                  <option value="lbw">LBW (lbw b Bowler)</option>
                  <option value="run out">Run Out (No wicket credited to bowler)</option>
                  <option value="stumped">Stumped (st WK b Bowler)</option>
                  <option value="hit wicket">Hit Wicket (hit wicket b Bowler)</option>
                </select>
              </div>

              {activeCreaseBatters.length > 0 && (
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">
                    Dismissed Batter (Crease Only):
                  </label>
                  <select
                    value={dismissedBatterId}
                    onChange={(e) => setDismissedBatterId(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                  >
                    {activeCreaseBatters.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id === activeInnings.strikerId ? "Striker: " : "Non-Striker: "}
                        {formatPlayerTagName(b.name, b.isCaptain, b.isWicketkeeper)} ({b.runs} runs)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {dismissalType === "run out" && (
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">
                    Runs Completed Before Run Out:
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[0, 1, 2, 3].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRunOutRuns(r)}
                        className={`px-3 py-1.5 rounded-lg font-mono font-bold text-xs border transition-colors ${
                          runOutRuns === r
                            ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                            : "bg-[#F8FAFC] text-slate-700 border-[#E2E8F0]"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={0}
                      max={6}
                      value={runOutRuns}
                      onChange={(e) => setRunOutRuns(Math.max(0, Number(e.target.value) || 0))}
                      className="w-16 h-8 px-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono font-bold text-center"
                      aria-label="Custom run out runs"
                    />
                  </div>
                </div>
              )}

              {(dismissalType === "caught" ||
                dismissalType === "run out" ||
                dismissalType === "stumped") && (
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">
                    {dismissalType === "stumped" ? "Wicketkeeper:" : "Fielder:"}
                  </label>
                  <input
                    type="text"
                    value={fielderName}
                    onChange={(e) => setFielderName(e.target.value)}
                    list="bowling-fielders-list"
                    placeholder="Enter or pick fielder name..."
                    className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                  />
                  <datalist id="bowling-fielders-list">
                    {bowlingRoster.map((p) => (
                      <option key={p.id} value={p.name} />
                    ))}
                  </datalist>
                </div>
              )}

              {yetToBatBatters.length > 0 && (
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">
                    Next Batter to Crease:
                  </label>
                  <select
                    value={incomingBatterId}
                    onChange={(e) => setIncomingBatterId(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                  >
                    <option value="">-- Select Later --</option>
                    {yetToBatBatters.map((b) => (
                      <option key={b.id} value={b.id}>
                        {formatPlayerTagName(b.name, b.isCaptain, b.isWicketkeeper)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowWicketModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E2E8F0] font-semibold text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#DC2626]/90 text-white font-bold"
                >
                  Confirm Wicket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
