"use client";

import React from "react";
import { Activity, Clock, Flame, Target, Zap } from "lucide-react";
import {
  normalizeSportKey,
  parseCricketState,
  parseKabaddiState,
  formatOvers,
  computeCRR,
  getCricketActiveInnings,
} from "@/lib/scoring/sportState";

export interface SportScorecardProps {
  sportName: string;
  status: "scheduled" | "live" | "completed";
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamAScore: string | number | null;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  teamBScore: string | number | null;
  totalOvers?: number | null;
  matchState?: unknown;
  winnerCode?: string | null;
  currentDetail?: string | null;
}

export function SportScorecard({
  sportName,
  status,
  teamACode,
  teamAName,
  teamAColor,
  teamAScore,
  teamBCode,
  teamBName,
  teamBColor,
  teamBScore,
  totalOvers,
  matchState,
  winnerCode,
  currentDetail,
}: SportScorecardProps) {
  const sportKey = normalizeSportKey(sportName);
  const isCompleted = status === "completed";
  const isLive = status === "live";

  if (sportKey === "cricket") {
    const cState = parseCricketState(matchState, teamAScore, teamBScore, totalOvers);
    const activeInn = getCricketActiveInnings(cState);
    const innA = cState.innings1.battingTeam === "A" ? cState.innings1 : cState.innings2;
    const innB = cState.innings1.battingTeam === "B" ? cState.innings1 : cState.innings2;
    const battingCode = activeInn.battingTeam === "A" ? teamACode : teamBCode;

    const maxBalls = cState.totalOvers * 6;
    const ballsRemaining = Math.max(0, maxBalls - activeInn.legalBalls);
    const runsNeeded =
      cState.currentInnings === 2 && cState.targetRuns !== null
        ? Math.max(0, cState.targetRuns - activeInn.runs)
        : null;

    return (
      <div className="space-y-5">
        {/* Top Cricket Live Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-blue-50/70 border border-blue-200 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-[#1E3A8A]">
            <Clock className="w-3.5 h-3.5" />
            <span>
              Innings {cState.currentInnings} • {battingCode} Batting
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono font-bold text-[#0F172A]">
            <span>
              Overs: {formatOvers(activeInn.legalBalls)} / {cState.totalOvers}
            </span>
            <span>•</span>
            <span>CRR: {computeCRR(activeInn.runs, activeInn.legalBalls)}</span>
          </div>
        </div>

        {/* Cricket Score Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Team A */}
          <div
            className={`p-5 rounded-xl border-2 flex items-center justify-between gap-4 ${
              activeInn.battingTeam === "A" && isLive
                ? "bg-blue-50/40 border-[#1E3A8A]"
                : "bg-[#F8FAFC] border-[#E2E8F0]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shrink-0 shadow-xs"
                style={{ backgroundColor: teamAColor }}
              >
                {teamACode}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base sm:text-lg text-[#0F172A] truncate">
                    {teamACode}
                  </span>
                  {activeInn.battingTeam === "A" && isLive && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-[#DC2626] text-white">
                      Batting
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#475569] truncate">{teamAName}</div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[#0F172A]">
                {innA.runs}/{innA.wickets}
              </div>
              <div className="text-[11px] font-mono text-[#475569]">
                {formatOvers(innA.legalBalls)} / {cState.totalOvers} ov • CRR{" "}
                {computeCRR(innA.runs, innA.legalBalls)}
              </div>
            </div>
          </div>

          {/* Team B */}
          <div
            className={`p-5 rounded-xl border-2 flex items-center justify-between gap-4 ${
              activeInn.battingTeam === "B" && isLive
                ? "bg-blue-50/40 border-[#1E3A8A]"
                : "bg-[#F8FAFC] border-[#E2E8F0]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shrink-0 shadow-xs"
                style={{ backgroundColor: teamBColor }}
              >
                {teamBCode}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base sm:text-lg text-[#0F172A] truncate">
                    {teamBCode}
                  </span>
                  {activeInn.battingTeam === "B" && isLive && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-[#DC2626] text-white">
                      Batting
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#475569] truncate">{teamBName}</div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[#0F172A]">
                {innB.runs}/{innB.wickets}
              </div>
              <div className="text-[11px] font-mono text-[#475569]">
                {formatOvers(innB.legalBalls)} / {cState.totalOvers} ov • CRR{" "}
                {computeCRR(innB.runs, innB.legalBalls)}
              </div>
            </div>
          </div>
        </div>

        {/* 2nd Innings Target Banner */}
        {cState.currentInnings === 2 && cState.targetRuns !== null && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
              <Target className="w-4 h-4 text-amber-700" />
              Target: {cState.targetRuns} runs
            </span>
            <span className="font-semibold text-amber-900">
              {runsNeeded === 0
                ? `${battingCode} reached target!`
                : `${battingCode} needs ${runsNeeded} runs from ${ballsRemaining} balls`}
            </span>
          </div>
        )}

        {/* Recent Ball-by-Ball Timeline & Extras */}
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Recent Balls (Inn {cState.currentInnings}):
            </span>
            {activeInn.events.length === 0 ? (
              <span className="text-xs text-slate-400 italic">Waiting for first delivery</span>
            ) : (
              activeInn.events.slice(0, 12).map((ev) => (
                <span
                  key={ev.id}
                  title={`Over ${ev.overDisplay} • ${ev.label}`}
                  className={`inline-flex items-center justify-center min-w-[28px] h-6 px-1.5 rounded font-mono text-[11px] font-extrabold border ${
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
            Extras: WD {activeInn.extras.wides} • NB {activeInn.extras.noBalls} • B{" "}
            {activeInn.extras.byes} • LB {activeInn.extras.legByes}
          </div>
        </div>
      </div>
    );
  }

  if (sportKey === "kabaddi") {
    const kState = parseKabaddiState(matchState, teamAScore, teamBScore);
    return (
      <div className="space-y-5">
        {/* Kabaddi Half & Live Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-amber-950">
            <Activity className="w-3.5 h-3.5 text-amber-700" />
            <span>
              Kabaddi Live • Half {kState.currentHalf}
            </span>
          </div>
          <div className="font-mono font-bold text-[#0F172A]">
            {isCompleted ? "FULL TIME" : isLive ? "MATCH UNDERWAY" : "UPCOMING"}
            {winnerCode ? ` • Winner: ${winnerCode}` : ""}
          </div>
        </div>

        {/* Dual Kabaddi Score Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shrink-0 shadow-xs"
                  style={{ backgroundColor: teamAColor }}
                >
                  {teamACode}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-base sm:text-lg text-[#0F172A] truncate">
                    {teamACode}
                  </div>
                  <div className="text-xs text-[#475569] truncate">{teamAName}</div>
                </div>
              </div>
              <div className="font-mono text-3xl sm:text-4xl font-extrabold tabular-nums text-[#0F172A]">
                {kState.teamAPoints}
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
                <Flame className="w-3 h-3" /> All-Outs: {kState.teamAAllOuts}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                <Zap className="w-3 h-3" /> Bonus: {kState.teamABonusPts}
              </span>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shrink-0 shadow-xs"
                  style={{ backgroundColor: teamBColor }}
                >
                  {teamBCode}
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-base sm:text-lg text-[#0F172A] truncate">
                    {teamBCode}
                  </div>
                  <div className="text-xs text-[#475569] truncate">{teamBName}</div>
                </div>
              </div>
              <div className="font-mono text-3xl sm:text-4xl font-extrabold tabular-nums text-[#0F172A]">
                {kState.teamBPoints}
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
                <Flame className="w-3 h-3" /> All-Outs: {kState.teamBAllOuts}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                <Zap className="w-3 h-3" /> Bonus: {kState.teamBBonusPts}
              </span>
            </div>
          </div>
        </div>

        {/* Recent Kabaddi Events Feed */}
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Recent Raid &amp; Tackle Events
          </div>
          {kState.events.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No raid or tackle events logged yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {kState.events.slice(0, 10).map((ev) => (
                <span
                  key={ev.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                    ev.kind === "ALL_OUT"
                      ? "bg-rose-50 text-rose-800 border-rose-200"
                      : ev.kind === "BONUS"
                      ? "bg-amber-50 text-amber-900 border-amber-200"
                      : ev.kind === "HALF"
                      ? "bg-slate-200 text-slate-800 border-slate-300"
                      : "bg-white text-[#0F172A] border-[#E2E8F0]"
                  }`}
                >
                  <span className="text-[10px] font-mono text-slate-500">H{ev.half}</span>
                  {ev.kind !== "HALF" && (
                    <span>{ev.team === "A" ? teamACode : teamBCode}:</span>
                  )}
                  <span>{ev.label}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Standard Scorecard for Football, Volleyball, Badminton, Table Tennis, etc.
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center py-4">
      <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center sm:text-left flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shrink-0 shadow-xs"
            style={{ backgroundColor: teamAColor }}
          >
            {teamACode}
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-base sm:text-lg text-[#0F172A] truncate">
              {teamACode}
            </div>
            <div className="text-xs text-[#475569] truncate max-w-[140px]">{teamAName}</div>
          </div>
        </div>
        <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A] shrink-0">
          {teamAScore ?? "-"}
        </div>
      </div>

      <div className="text-center space-y-1">
        <span className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">
          {isCompleted ? "FULL TIME" : "VS"}
        </span>
        <div className="text-xs font-mono font-bold text-[#1E3A8A] px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 inline-block">
          {currentDetail || (isLive ? "Match Underway" : "Session 2026–27")}
        </div>
        {winnerCode && (
          <div className="text-xs font-extrabold text-emerald-700 mt-1">
            Winner: {winnerCode}
          </div>
        )}
      </div>

      <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center sm:text-right flex items-center justify-between sm:flex-row-reverse">
        <div className="flex items-center gap-3 min-w-0 sm:flex-row-reverse">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold text-base shrink-0 shadow-xs"
            style={{ backgroundColor: teamBColor }}
          >
            {teamBCode}
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-base sm:text-lg text-[#0F172A] truncate">
              {teamBCode}
            </div>
            <div className="text-xs text-[#475569] truncate max-w-[140px]">{teamBName}</div>
          </div>
        </div>
        <div className="font-mono text-2xl font-bold tabular-nums text-[#0F172A] shrink-0">
          {teamBScore ?? "-"}
        </div>
      </div>
    </div>
  );
}
