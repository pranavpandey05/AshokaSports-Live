"use client";

import React from "react";
import { Trophy, Target, CheckCircle2, XCircle } from "lucide-react";
import { FootballMatchState, computeFootballShootoutStatus } from "@/lib/scoring/sportState";

interface FootballScorecardProps {
  status: string;
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  matchState: FootballMatchState;
  winnerCode?: string | null;
}

export function FootballScorecard({
  status,
  teamACode,
  teamAName,
  teamAColor,
  teamBCode,
  teamBName,
  teamBColor,
  matchState,
  winnerCode,
}: FootballScorecardProps) {
  const isLive = status === "live";
  const isCompleted = status === "completed";
  const hasPens = matchState.penaltyActive || matchState.penaltyKicks.length > 0;
  const shootout = hasPens
    ? computeFootballShootoutStatus(matchState, teamACode, teamBCode)
    : null;

  const teamAGoals = matchState.goals.filter((g) => g.team === "A");
  const teamBGoals = matchState.goals.filter((g) => g.team === "B");
  const teamAPenKicks = matchState.penaltyKicks.filter((k) => k.team === "A");
  const teamBPenKicks = matchState.penaltyKicks.filter((k) => k.team === "B");

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Top Broadcast Strip */}
      <div className="px-4 sm:px-6 py-3 bg-[#0F172A] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#DC2626] text-[10px] font-extrabold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              LIVE
            </span>
          ) : isCompleted ? (
            <span className="px-2 py-0.5 rounded bg-emerald-600 text-[10px] font-extrabold uppercase tracking-wider">
              FT
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-slate-700 text-[10px] font-bold uppercase tracking-wider">
              UPCOMING
            </span>
          )}
          <span className="text-xs font-extrabold tracking-wide uppercase text-slate-200">
            Football • Half {matchState.currentHalf}
          </span>
          {matchState.breakActive && (
            <span className="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold uppercase tracking-wider">
              {matchState.breakLabel || "Half-Time Break"}
            </span>
          )}
        </div>

        {hasPens && (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[11px] font-extrabold">
            Penalties: {teamACode} {matchState.teamAPenalties} - {matchState.teamBPenalties} {teamBCode}
          </span>
        )}
      </div>

      {/* Main Scoreboard */}
      <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 items-center gap-5 border-b border-[#E2E8F0] bg-[#F8FAFC]/60">
        {/* Team A */}
        <div className="flex sm:flex-col items-center sm:items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="w-3.5 h-8 rounded-full shrink-0"
              style={{ backgroundColor: teamAColor }}
            />
            <div>
              <div className="text-lg sm:text-xl font-extrabold text-[#0F172A] leading-tight">
                {teamACode}
              </div>
              <div className="text-[11px] text-[#475569] font-medium truncate max-w-[160px]">
                {teamAName}
              </div>
            </div>
          </div>
        </div>

        {/* Center Score */}
        <div className="flex flex-col items-center justify-center gap-1 py-1 sm:py-0">
          <div className="flex items-center gap-4">
            <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-[#0F172A]">
              {matchState.teamAGoals}
            </span>
            <span className="text-xl font-bold text-slate-300">:</span>
            <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-[#0F172A]">
              {matchState.teamBGoals}
            </span>
          </div>
          {hasPens && (
            <div className="text-xs font-mono font-extrabold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
              Pens: {matchState.teamAPenalties} – {matchState.teamBPenalties}
            </div>
          )}
          {winnerCode && (
            <div className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 mt-0.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Winner: {winnerCode}</span>
            </div>
          )}
        </div>

        {/* Team B */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:flex-row-reverse text-left sm:text-right">
            <span
              className="w-3.5 h-8 rounded-full shrink-0"
              style={{ backgroundColor: teamBColor }}
            />
            <div>
              <div className="text-lg sm:text-xl font-extrabold text-[#0F172A] leading-tight">
                {teamBCode}
              </div>
              <div className="text-[11px] text-[#475569] font-medium truncate max-w-[160px]">
                {teamBName}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Goal Scorers & Penalty Shootout Details */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Team A Scorers */}
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569] flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[#1E3A8A]" />
              <span>{teamACode} Goal Scorers ({teamAGoals.length || matchState.teamAGoals})</span>
            </div>
            {teamAGoals.length === 0 ? (
              matchState.teamAGoals > 0 ? (
                <div className="text-xs font-semibold text-slate-600">
                  {matchState.teamAGoals} goal{matchState.teamAGoals > 1 ? "s" : ""} recorded
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic">No goals scored yet</div>
              )
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {teamAGoals.map((g) => (
                  <span
                    key={g.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-xs font-bold text-[#0F172A]"
                  >
                    <span>{g.playerName}</span>
                    <span className="font-mono text-[10px] text-[#1E3A8A]">
                      {g.minute ? `${g.minute}'` : `H${g.half}`}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Team B Scorers */}
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569] flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[#DC2626]" />
              <span>{teamBCode} Goal Scorers ({teamBGoals.length || matchState.teamBGoals})</span>
            </div>
            {teamBGoals.length === 0 ? (
              matchState.teamBGoals > 0 ? (
                <div className="text-xs font-semibold text-slate-600">
                  {matchState.teamBGoals} goal{matchState.teamBGoals > 1 ? "s" : ""} recorded
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic">No goals scored yet</div>
              )
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {teamBGoals.map((g) => (
                  <span
                    key={g.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-xs font-bold text-[#0F172A]"
                  >
                    <span>{g.playerName}</span>
                    <span className="font-mono text-[10px] text-[#DC2626]">
                      {g.minute ? `${g.minute}'` : `H${g.half}`}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Penalty Shootout Kick Summary */}
        {hasPens && (
          <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
              <span>
                Penalty Shootout ({teamACode} {matchState.teamAPenalties} – {matchState.teamBPenalties} {teamBCode})
              </span>
              {shootout?.winnerCode && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                  🏆 {shootout.winnerCode} won on penalties
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-[#0F172A] mr-1">{teamACode}:</span>
                {teamAPenKicks.length === 0 ? (
                  <span className="text-slate-400 italic">No kicks yet</span>
                ) : (
                  teamAPenKicks.map((k, idx) => (
                    <span
                      key={k.id}
                      title={k.playerName || `Kick ${idx + 1}`}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold text-[10px] ${
                        k.scored
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-rose-100 text-rose-800 border border-rose-200"
                      }`}
                    >
                      {k.scored ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      R{idx + 1} {k.playerName ? k.playerName : ""}
                    </span>
                  ))
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-[#0F172A] mr-1">{teamBCode}:</span>
                {teamBPenKicks.length === 0 ? (
                  <span className="text-slate-400 italic">No kicks yet</span>
                ) : (
                  teamBPenKicks.map((k, idx) => (
                    <span
                      key={k.id}
                      title={k.playerName || `Kick ${idx + 1}`}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold text-[10px] ${
                        k.scored
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          : "bg-rose-100 text-rose-800 border border-rose-200"
                      }`}
                    >
                      {k.scored ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      R{idx + 1} {k.playerName ? k.playerName : ""}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
