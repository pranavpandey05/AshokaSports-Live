"use client";

import React from "react";
import { Activity, Flame, Zap } from "lucide-react";
import { normalizeSportKey, parseKabaddiState } from "@/lib/scoring/sportState";
import { CricketScorecard } from "@/components/CricketScorecard";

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
    return (
      <CricketScorecard
        status={status}
        teamACode={teamACode}
        teamAName={teamAName}
        teamAColor={teamAColor}
        teamAScore={teamAScore}
        teamBCode={teamBCode}
        teamBName={teamBName}
        teamBColor={teamBColor}
        teamBScore={teamBScore}
        totalOvers={totalOvers}
        matchState={matchState}
      />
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
