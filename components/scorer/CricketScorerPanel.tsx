"use client";

import React, { useState } from "react";
import { RotateCcw, ArrowLeftRight, AlertCircle, Target, Clock } from "lucide-react";
import {
  CricketMatchState,
  CricketBallKind,
  applyCricketBall,
  switchCricketInnings,
  swapCricketBattingOrder,
  undoCricketAction,
  formatOvers,
  computeCRR,
  getCricketActiveInnings,
} from "@/lib/scoring/sportState";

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
  const [extraRunsValue, setExtraRunsValue] = useState<number>(1);
  const activeInnings = getCricketActiveInnings(state);
  const battingSide = activeInnings.battingTeam;
  const battingCode = battingSide === "A" ? teamACode : teamBCode;
  const battingColor = battingSide === "A" ? teamAColor : teamBColor;

  const innA = state.innings1.battingTeam === "A" ? state.innings1 : state.innings2;
  const innB = state.innings1.battingTeam === "B" ? state.innings1 : state.innings2;

  const oversCompleted = formatOvers(activeInnings.legalBalls);
  const crr = computeCRR(activeInnings.runs, activeInnings.legalBalls);

  const maxBalls = state.totalOvers * 6;
  const ballsRemaining = Math.max(0, maxBalls - activeInnings.legalBalls);
  const runsNeeded =
    state.currentInnings === 2 && state.targetRuns !== null
      ? Math.max(0, state.targetRuns - activeInnings.runs)
      : null;
  const requiredRunRate =
    runsNeeded !== null && ballsRemaining > 0
      ? ((runsNeeded * 6) / ballsRemaining).toFixed(2)
      : null;

  const handleBall = (kind: CricketBallKind) => {
    if (isLocked) return;
    const runsArg = kind === "WD" || kind === "NB" || kind === "B" || kind === "LB" ? extraRunsValue : 1;
    const next = applyCricketBall(state, kind, runsArg);
    const nextActive = getCricketActiveInnings(next);
    const detail = `${battingCode} ${nextActive.runs}/${nextActive.wickets} (${formatOvers(
      nextActive.legalBalls
    )}/${next.totalOvers} ov) • Last: ${kind}${
      kind === "WD" || kind === "NB" || kind === "B" || kind === "LB"
        ? runsArg > 1
          ? `+${runsArg}`
          : ""
        : ""
    }`;
    if (extraRunsValue !== 1) setExtraRunsValue(1);
    onChangeState(next, detail);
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

  const handleSwapOrder = () => {
    if (isLocked) return;
    const next = swapCricketBattingOrder(state);
    const nextBatCode = getCricketActiveInnings(next).battingTeam === "A" ? teamACode : teamBCode;
    onChangeState(next, `Batting order updated: ${nextBatCode} batting in Innings ${next.currentInnings}`);
  };

  const handleTotalOversChange = (newOvers: number) => {
    if (isLocked || !Number.isFinite(newOvers) || newOvers < 1 || newOvers > 100) return;
    const next: CricketMatchState = {
      ...state,
      totalOvers: Math.round(newOvers),
    };
    onChangeState(next, `Match overs set to ${next.totalOvers} overs`);
  };

  return (
    <div className="space-y-6">
      {/* Innings & Overs Configuration Strip */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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

          <button
            type="button"
            onClick={handleSwapOrder}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-slate-50 text-xs font-bold text-[#0F172A] flex items-center gap-1.5 shadow-2xs"
            title="Swap which team bats in 1st vs 2nd innings"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#1E3A8A]" />
            <span>Swap Batting First</span>
          </button>
        </div>

        {/* Overs Configuration + Undo */}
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

          <button
            type="button"
            onClick={handleUndo}
            disabled={isLocked || state.history.length === 0}
            className="px-3.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed text-amber-900 border border-amber-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo Last Ball ({state.history.length})</span>
          </button>
        </div>
      </div>

      {/* Dual Team Score Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Team A Card */}
        <div
          className={`p-5 rounded-2xl border-2 transition-all ${
            battingSide === "A"
              ? "bg-blue-50/40 border-[#1E3A8A] shadow-xs"
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0"
                style={{ backgroundColor: teamAColor }}
              />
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

        {/* Team B Card */}
        <div
          className={`p-5 rounded-2xl border-2 transition-all ${
            battingSide === "B"
              ? "bg-blue-50/40 border-[#1E3A8A] shadow-xs"
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0"
                style={{ backgroundColor: teamBColor }}
              />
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

      {/* Daylight Ball-by-Ball Scorer Keypad */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: battingColor }}
            />
            <span className="text-sm font-extrabold text-[#0F172A]">
              Scoring for {battingCode} • Innings {state.currentInnings}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono font-bold text-[#1E3A8A]">
            <span>
              Overs: {oversCompleted}/{state.totalOvers}
            </span>
            <span>•</span>
            <span>CRR: {crr}</span>
          </div>
        </div>

        {(activeInnings.legalBalls >= maxBalls || activeInnings.wickets >= 10) && (
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {activeInnings.wickets >= 10
                ? "All 10 wickets have fallen in this innings."
                : `Maximum ${state.totalOvers} overs completed for this innings.`}{" "}
              Switch innings or Complete &amp; Lock Match when ready.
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
                disabled={isLocked}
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
              Extras &amp; Dismissals:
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

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleBall("WD")}
              className="h-14 rounded-xl bg-amber-50 border-2 border-amber-300 hover:bg-amber-100 text-amber-900 font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              Wide (+{extraRunsValue})
              <span className="block text-[10px] font-normal text-amber-700">No ball count</span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleBall("NB")}
              className="h-14 rounded-xl bg-amber-50 border-2 border-amber-300 hover:bg-amber-100 text-amber-900 font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              No Ball (+{extraRunsValue})
              <span className="block text-[10px] font-normal text-amber-700">No ball count</span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleBall("B")}
              className="h-14 rounded-xl bg-white border-2 border-slate-300 hover:border-slate-500 text-[#0F172A] font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              Bye (+{extraRunsValue})
              <span className="block text-[10px] font-normal text-slate-500">Legal ball</span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleBall("LB")}
              className="h-14 rounded-xl bg-white border-2 border-slate-300 hover:border-slate-500 text-[#0F172A] font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              Leg Bye (+{extraRunsValue})
              <span className="block text-[10px] font-normal text-slate-500">Legal ball</span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleBall("W")}
              className="col-span-2 sm:col-span-1 h-14 rounded-xl bg-red-50 border-2 border-red-400 hover:bg-red-100 text-red-800 font-extrabold text-base shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              WICKET
              <span className="block text-[10px] font-semibold text-red-600">Out!</span>
            </button>
          </div>
        </div>

        {/* Recent Ball-by-Ball Feed & Extras Totals */}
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
                  title={`Over ${ev.overDisplay} • ${ev.label}`}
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
            Extras: WD {activeInnings.extras.wides} • NB {activeInnings.extras.noBalls} • B{" "}
            {activeInnings.extras.byes} • LB {activeInnings.extras.legByes}
          </div>
        </div>
      </div>
    </div>
  );
}
