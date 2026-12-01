"use client";

import React from "react";
import { Activity } from "lucide-react";
import { normalizeSportKey, parseFootballState, parseKabaddiState } from "@/lib/scoring/sportState";
import { CricketScorecard } from "@/components/CricketScorecard";
import { KabaddiScorecard } from "@/components/KabaddiScorecard";
import { FootballScorecard } from "@/components/FootballScorecard";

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
  teamASquad?: { id: string; name: string; isCaptain?: boolean; isWicketkeeper?: boolean }[];
  teamBSquad?: { id: string; name: string; isCaptain?: boolean; isWicketkeeper?: boolean }[];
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
  teamASquad,
  teamBSquad,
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
        teamASquad={teamASquad}
        teamBSquad={teamBSquad}
      />
    );
  }

  if (sportKey === "kabaddi") {
    const kState = parseKabaddiState(matchState, teamAScore, teamBScore);
    return (
      <KabaddiScorecard
        status={status}
        teamACode={teamACode}
        teamAName={teamAName}
        teamAColor={teamAColor}
        teamBCode={teamBCode}
        teamBName={teamBName}
        teamBColor={teamBColor}
        matchState={kState}
      />
    );
  }

  if (sportKey === "football") {
    const fState = parseFootballState(matchState, teamAScore, teamBScore);
    return (
      <FootballScorecard
        status={status}
        teamACode={teamACode}
        teamAName={teamAName}
        teamAColor={teamAColor}
        teamBCode={teamBCode}
        teamBName={teamBName}
        teamBColor={teamBColor}
        matchState={fState}
        winnerCode={winnerCode}
      />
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
