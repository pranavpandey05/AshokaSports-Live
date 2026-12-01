"use client";

import React, { useEffect, useState } from "react";
import { Flame, Shield, Zap, Users, Clock, Timer } from "lucide-react";
import { KabaddiMatchState, getKabaddiLiveClock } from "@/lib/scoring/sportState";

interface KabaddiScorecardProps {
  status: string;
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  matchState: KabaddiMatchState;
}

function MatDots({ count, color }: { count: number; color: string }) {
  return (
    <div className="flex items-center gap-1" aria-label={`${count} of 7 players on mat`}>
      {Array.from({ length: 7 }).map((_, i) => {
        const active = i < count;
        return (
          <span
            key={i}
            className={`w-2 h-2 rounded-full transition-all ${
              active ? "scale-100" : "bg-slate-200 scale-90"
            }`}
            style={active ? { backgroundColor: color } : undefined}
          />
        );
      })}
    </div>
  );
}

export function KabaddiScorecard({
  status,
  teamACode,
  teamAName,
  teamAColor,
  teamBCode,
  teamBName,
  teamBColor,
  matchState,
}: KabaddiScorecardProps) {
  const isLive = status === "live";
  const isCompleted = status === "completed";
  const raidingCode = matchState.raidingTeam === "A" ? teamACode : teamBCode;
  const raidingColor = matchState.raidingTeam === "A" ? teamAColor : teamBColor;

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!matchState.halfTimerRunning && !matchState.raidTimerRunning) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [matchState.halfTimerRunning, matchState.raidTimerRunning]);

  const liveClock = getKabaddiLiveClock(matchState, nowMs);

  const statRows = [
    { label: "Raid Points", a: matchState.teamARaidPts, b: matchState.teamBRaidPts },
    { label: "Tackle Points", a: matchState.teamATacklePts, b: matchState.teamBTacklePts },
    { label: "Bonus Points", a: matchState.teamABonusPts, b: matchState.teamBBonusPts },
    { label: "All-Out Points", a: matchState.teamAAllOuts * 2, b: matchState.teamBAllOuts * 2 },
    { label: "Super Raids", a: matchState.teamASuperRaids, b: matchState.teamBSuperRaids },
    { label: "Super Tackles", a: matchState.teamASuperTackles, b: matchState.teamBSuperTackles },
  ];

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Broadcast Top Strip */}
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
            Kabaddi • Half {matchState.currentHalf}
          </span>
          {!isCompleted && (
            <div className="inline-flex items-center gap-2 ml-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 font-mono text-[11px] font-bold text-white">
                <Clock className="w-3 h-3 text-slate-300" />
                {liveClock.halfClockDisplay}
                {!matchState.halfTimerRunning && (
                  <span className="text-[9px] text-amber-300 ml-0.5">PAUSED</span>
                )}
              </span>
              {(matchState.raidTimerRunning || liveClock.raidRemainingSeconds < matchState.raidDurationSeconds) && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[11px] font-bold ${
                    liveClock.raidRemainingSeconds <= 5
                      ? "bg-red-600 text-white"
                      : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                  }`}
                >
                  <Timer className="w-3 h-3" />
                  {liveClock.raidClockDisplay}
                </span>
              )}
            </div>
          )}
        </div>

        {!isCompleted && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: raidingColor }}
            />
            <span>
              Raiding: {raidingCode}
              {matchState.activeRaiderName ? ` (${matchState.activeRaiderName})` : ""}
            </span>
          </div>
        )}
      </div>

      {/* Main Google / PKL Scoreboard */}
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

          <div className="flex flex-col items-end sm:items-start gap-1">
            <div className="flex items-center gap-2">
              <MatDots count={matchState.teamAOnMat} color={teamAColor} />
              <span className="text-[11px] font-mono font-bold text-slate-600">
                {matchState.teamAOnMat}/7 On Mat
              </span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {matchState.teamAOnMat >= 6 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold uppercase">
                  Bonus Eligible
                </span>
              )}
              {matchState.teamAOnMat <= 3 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold uppercase">
                  Super Tackle On
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center Score */}
        <div className="flex items-center justify-center gap-4 py-2 sm:py-0">
          <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-[#0F172A]">
            {matchState.teamAPoints}
          </span>
          <span className="text-xl font-bold text-slate-300">:</span>
          <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums text-[#0F172A]">
            {matchState.teamBPoints}
          </span>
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

          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-bold text-slate-600">
                {matchState.teamBOnMat}/7 On Mat
              </span>
              <MatDots count={matchState.teamBOnMat} color={teamBColor} />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {matchState.teamBOnMat >= 6 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold uppercase">
                  Bonus Eligible
                </span>
              )}
              {matchState.teamBOnMat <= 3 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold uppercase">
                  Super Tackle On
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* PKL Match Stats Breakdown */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
            Team Points Breakdown
          </div>
          <div className="divide-y divide-slate-100 border border-[#E2E8F0] rounded-xl overflow-hidden text-xs">
            {statRows.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-3 items-center px-3.5 py-2 bg-white"
              >
                <span className="font-mono font-extrabold text-[#0F172A] tabular-nums">
                  {row.a}
                </span>
                <span className="text-center font-semibold text-[#475569]">
                  {row.label}
                </span>
                <span className="text-right font-mono font-extrabold text-[#0F172A] tabular-nums">
                  {row.b}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Raid & Tackle Feed */}
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
            Recent Raid &amp; Tackle Events
          </div>
          {matchState.events.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
              No raids or tackles recorded yet.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {matchState.events.slice(0, 10).map((ev) => {
                const evCode = ev.team === "A" ? teamACode : teamBCode;
                const isSR = ev.isSuperRaid || ev.kind === "SUPER_RAID";
                const isST = ev.isSuperTackle || ev.kind === "SUPER_TACKLE";
                return (
                  <div
                    key={ev.id}
                    className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                      isSR
                        ? "bg-purple-50/70 border-purple-200"
                        : isST
                        ? "bg-amber-50/80 border-amber-300"
                        : "bg-[#F8FAFC] border-[#E2E8F0]"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] font-bold text-slate-700 shrink-0">
                        H{ev.half}
                      </span>
                      <span className="font-extrabold text-[#0F172A] shrink-0">
                        {ev.kind === "HALF" ? "MATCH" : evCode}
                      </span>
                      <span className="text-slate-700 truncate">
                        {ev.label}
                        {ev.raiderName ? ` • ${ev.raiderName}` : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSR && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-purple-600 text-white text-[9px] font-extrabold uppercase">
                          <Flame className="w-2.5 h-2.5" />
                          Super Raid
                        </span>
                      )}
                      {isST && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-extrabold uppercase">
                          <Shield className="w-2.5 h-2.5" />
                          Super Tackle
                        </span>
                      )}
                      {ev.kind === "ALL_OUT" && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-extrabold uppercase">
                          <Zap className="w-2.5 h-2.5" />
                          All-Out
                        </span>
                      )}
                      {ev.kind === "TECHNICAL_POINT" && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-700 text-white text-[9px] font-extrabold uppercase">
                          Technical Pt
                        </span>
                      )}
                      {ev.kind === "SELF_OUT" && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold uppercase">
                          Self-Out
                        </span>
                      )}
                      {ev.kind === "LINE_OUT" && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-extrabold uppercase">
                          Line-Out
                        </span>
                      )}
                      {(ev.kind === "BONUS_TACKLE" || ev.kind === "BOTH_OUT") && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-extrabold uppercase">
                          Split Pt
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
