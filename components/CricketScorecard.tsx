"use client";

import React, { useState, useEffect } from "react";
import { Clock, Target, MessageSquare, Trophy } from "lucide-react";
import {
  parseCricketState,
  computeCricketMatchOutcome,
  formatOvers,
  computeCRR,
  computeStrikeRate,
  computeEconomy,
  formatPlayerTagName,
  getCurrentOverEvents,
} from "@/lib/scoring/sportState";

interface CricketScorecardProps {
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
  teamASquad?: { id: string; name: string; isCaptain?: boolean; isWicketkeeper?: boolean }[];
  teamBSquad?: { id: string; name: string; isCaptain?: boolean; isWicketkeeper?: boolean }[];
}

export function CricketScorecard({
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
  teamASquad = [],
  teamBSquad = [],
}: CricketScorecardProps) {
  const cState = parseCricketState(matchState, teamAScore, teamBScore, totalOvers);
  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(cState.currentInnings);

  useEffect(() => {
    setSelectedInnings(cState.currentInnings);
  }, [cState.currentInnings]);

  const isLive = status === "live";
  const inn1Code = cState.innings1.battingTeam === "A" ? teamACode : teamBCode;
  const inn2Code = cState.innings2.battingTeam === "A" ? teamACode : teamBCode;

  const displayedInn = selectedInnings === 1 ? cState.innings1 : cState.innings2;
  const displayedCode = displayedInn.battingTeam === "A" ? teamACode : teamBCode;
  const displayedName = displayedInn.battingTeam === "A" ? teamAName : teamBName;
  const displayedColor = displayedInn.battingTeam === "A" ? teamAColor : teamBColor;

  const activeInn = cState.currentInnings === 1 ? cState.innings1 : cState.innings2;
  const activeBatCode = activeInn.battingTeam === "A" ? teamACode : teamBCode;

  const maxBalls = cState.totalOvers * 6;
  const ballsRemaining = Math.max(0, maxBalls - activeInn.legalBalls);
  const runsNeeded =
    cState.currentInnings === 2 && cState.targetRuns !== null
      ? Math.max(0, cState.targetRuns - activeInn.runs)
      : null;
  const requiredRunRate =
    runsNeeded !== null && ballsRemaining > 0
      ? ((runsNeeded * 6) / ballsRemaining).toFixed(2)
      : null;

  const battedOrBatting = displayedInn.batters.filter(
    (b) => b.status === "batting" || b.status === "out" || b.balls > 0 || b.runs > 0
  );
  const yetToBat = displayedInn.batters.filter((b) => b.status === "yet_to_bat");
  const totalExtras =
    displayedInn.extras.wides +
    displayedInn.extras.noBalls +
    displayedInn.extras.byes +
    displayedInn.extras.legByes +
    displayedInn.extras.penalty;

  const currentOverBalls = getCurrentOverEvents(displayedInn);

  const activeStriker = activeInn.batters.find((b) => b.id === activeInn.strikerId);
  const activeNonStriker = activeInn.batters.find((b) => b.id === activeInn.nonStrikerId);
  const activeBowler = activeInn.bowlers.find((bw) => bw.id === activeInn.currentBowlerId);

  const innA = cState.innings1.battingTeam === "A" ? cState.innings1 : cState.innings2;
  const innB = cState.innings1.battingTeam === "B" ? cState.innings1 : cState.innings2;
  const isInn2YetToBat =
    cState.innings2.legalBalls === 0 &&
    cState.innings2.runs === 0 &&
    cState.innings2.wickets === 0;
  const isAYetToBat = cState.innings2.battingTeam === "A" && isInn2YetToBat;
  const isBYetToBat = cState.innings2.battingTeam === "B" && isInn2YetToBat;
  const outcome = computeCricketMatchOutcome(cState, teamACode, teamBCode);

  return (
    <div className="space-y-5">
      {/* 1. Google-Style Compact Match Header Bar */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#1E3A8A]">
            <Clock className="w-3.5 h-3.5" />
            <span>
              Innings {cState.currentInnings} of 2 • {cState.totalOvers} Overs Match
            </span>
            {cState.tossWinner && cState.tossDecision && (
              <span className="text-[11px] font-semibold text-slate-600">
                • Toss: {cState.tossWinner === "A" ? teamACode : teamBCode} elected to {cState.tossDecision} first
              </span>
            )}
            {cState.breakStatus && cState.breakStatus !== "none" && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                {cState.breakStatus === "innings_break" ? "Innings Break" : "Drinks Break"}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono font-bold text-[#0F172A]">
            <span>CRR: {computeCRR(activeInn.runs, activeInn.legalBalls)}</span>
            {requiredRunRate && (
              <>
                <span>•</span>
                <span className="text-amber-800">RRR: {requiredRunRate}</span>
              </>
            )}
          </div>
        </div>

        {/* Team A & Team B Score Lines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            className={`p-4 rounded-xl border bg-white flex items-center justify-between gap-3 ${
              activeInn.battingTeam === "A" && isLive
                ? "border-[#1E3A8A] ring-1 ring-[#1E3A8A]/20"
                : "border-[#E2E8F0]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-extrabold text-sm shrink-0"
                style={{ backgroundColor: teamAColor }}
              >
                {teamACode}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base text-[#0F172A]">{teamACode}</span>
                  {activeInn.battingTeam === "A" && isLive && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-[#DC2626] text-white">
                      Batting
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#475569] truncate">{teamAName}</div>
              </div>
            </div>
            <div className="text-right shrink-0">
              {isAYetToBat ? (
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Yet to bat
                </div>
              ) : (
                <>
                  <div className="font-mono text-2xl font-extrabold tabular-nums text-[#0F172A]">
                    {innA.runs}/{innA.wickets}
                  </div>
                  <div className="text-[11px] font-mono text-[#475569]">
                    ({formatOvers(innA.legalBalls)}/{cState.totalOvers} ov)
                  </div>
                </>
              )}
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border bg-white flex items-center justify-between gap-3 ${
              activeInn.battingTeam === "B" && isLive
                ? "border-[#1E3A8A] ring-1 ring-[#1E3A8A]/20"
                : "border-[#E2E8F0]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-extrabold text-sm shrink-0"
                style={{ backgroundColor: teamBColor }}
              >
                {teamBCode}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-base text-[#0F172A]">{teamBCode}</span>
                  {activeInn.battingTeam === "B" && isLive && (
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold uppercase bg-[#DC2626] text-white">
                      Batting
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#475569] truncate">{teamBName}</div>
              </div>
            </div>
            <div className="text-right shrink-0">
              {isBYetToBat ? (
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Yet to bat
                </div>
              ) : (
                <>
                  <div className="font-mono text-2xl font-extrabold tabular-nums text-[#0F172A]">
                    {innB.runs}/{innB.wickets}
                  </div>
                  <div className="text-[11px] font-mono text-[#475569]">
                    ({formatOvers(innB.legalBalls)}/{cState.totalOvers} ov)
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Target / Chasing Strip */}
        {cState.currentInnings === 2 && cState.targetRuns !== null && !outcome.isFinished && (
          <div className="p-2.5 px-3.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
              <Target className="w-3.5 h-3.5 text-amber-700" />
              Target: {cState.targetRuns} runs
            </span>
            <span className="font-semibold text-amber-900">
              {runsNeeded === 0
                ? `${activeBatCode} reached the target!`
                : `${activeBatCode} need ${runsNeeded} run${runsNeeded === 1 ? "" : "s"} in ${ballsRemaining} ball${ballsRemaining === 1 ? "" : "s"} (${formatOvers(ballsRemaining)} ov rem) • RRR ${requiredRunRate ?? "—"}`}
            </span>
          </div>
        )}

        {/* Automatic Match Result & Super Over Banner */}
        {outcome.isFinished && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-emerald-950">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{outcome.resultText}</span>
            </span>
            {cState.superOver?.active && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-emerald-200 text-[#0F172A]">
                SO: {cState.superOver.innings1.battingTeam === "A" ? teamACode : teamBCode}{" "}
                {cState.superOver.innings1.runs}/{cState.superOver.innings1.wickets} vs{" "}
                {cState.superOver.innings2.battingTeam === "A" ? teamACode : teamBCode}{" "}
                {cState.superOver.innings2.runs}/{cState.superOver.innings2.wickets}
              </span>
            )}
          </div>
        )}

        {/* Active Batters & Bowler Live Summary */}
        {(activeStriker || activeNonStriker || activeBowler) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
            <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F0] space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                At the Crease
              </div>
              {activeStriker && (
                <div className="flex items-center justify-between font-semibold text-[#0F172A]">
                  <span>{formatPlayerTagName(activeStriker.name, activeStriker.isCaptain, activeStriker.isWicketkeeper)} *</span>
                  <span className="font-mono">
                    <strong>{activeStriker.runs}</strong> ({activeStriker.balls})
                  </span>
                </div>
              )}
              {activeNonStriker && (
                <div className="flex items-center justify-between text-[#475569]">
                  <span>{formatPlayerTagName(activeNonStriker.name, activeNonStriker.isCaptain, activeNonStriker.isWicketkeeper)}</span>
                  <span className="font-mono">
                    <strong>{activeNonStriker.runs}</strong> ({activeNonStriker.balls})
                  </span>
                </div>
              )}
            </div>

            {activeBowler && (
              <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F0] space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Current Bowler
                </div>
                <div className="flex items-center justify-between font-semibold text-[#0F172A]">
                  <span>{activeBowler.name}</span>
                  <span className="font-mono">
                    {activeBowler.wickets}-{activeBowler.runsConceded} ({formatOvers(activeBowler.legalBalls)} ov)
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[#475569]">
                  M: {activeBowler.maidens} • Econ:{" "}
                  {computeEconomy(activeBowler.runsConceded, activeBowler.legalBalls)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Innings Selector Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2">
        <button
          type="button"
          onClick={() => setSelectedInnings(1)}
          className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all ${
            selectedInnings === 1
              ? "bg-[#1E3A8A] text-white shadow-xs"
              : "bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]"
          }`}
        >
          1st Innings • {inn1Code} ({cState.innings1.runs}/{cState.innings1.wickets})
        </button>
        <button
          type="button"
          onClick={() => setSelectedInnings(2)}
          className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all ${
            selectedInnings === 2
              ? "bg-[#1E3A8A] text-white shadow-xs"
              : "bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]"
          }`}
        >
          2nd Innings • {inn2Code} (
          {isInn2YetToBat ? "Yet to bat" : `${cState.innings2.runs}/${cState.innings2.wickets}`})
        </button>
      </div>

      {/* 3. Full Batting Table */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden shadow-2xs">
        <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: displayedColor }} />
            <h3 className="font-extrabold text-xs sm:text-sm text-[#0F172A]">
              {displayedName} ({displayedCode}) Batting
            </h3>
          </div>
          <span className="font-mono text-xs font-bold text-[#1E3A8A]">
            {selectedInnings === 2 && isInn2YetToBat
              ? "Yet to bat"
              : `${displayedInn.runs}/${displayedInn.wickets} (${formatOvers(displayedInn.legalBalls)} Ov)`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <th className="py-2.5 px-4">Batter</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Dismissal</th>
                <th className="py-2.5 px-2.5 text-right font-mono">R</th>
                <th className="py-2.5 px-2.5 text-right font-mono">B</th>
                <th className="py-2.5 px-2.5 text-right font-mono">4s</th>
                <th className="py-2.5 px-2.5 text-right font-mono">6s</th>
                <th className="py-2.5 px-4 text-right font-mono">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {battedOrBatting.length === 0 ? (
                (() => {
                  const fallbackRoster =
                    displayedInn.battingTeam === "A" ? cState.teamARoster : cState.teamBRoster;
                  const propSquad =
                    displayedInn.battingTeam === "A" ? teamASquad : teamBSquad;
                  const preStartPlayers =
                    yetToBat.length > 0
                      ? yetToBat
                      : fallbackRoster.length > 0
                      ? fallbackRoster
                      : propSquad;
                  if (preStartPlayers.length === 0) {
                    return (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-400">
                          Batting card will populate once batters take guard at the crease.
                        </td>
                      </tr>
                    );
                  }
                  return preStartPlayers.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-[#0F172A]">
                          {formatPlayerTagName(p.name, p.isCaptain, p.isWicketkeeper)}
                        </div>
                        <div className="text-[11px] text-slate-400 sm:hidden mt-0.5">
                          yet to bat
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-400 hidden sm:table-cell">
                        yet to bat
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-400">
                        —
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-400">
                        —
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-400">
                        —
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-400">
                        —
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400">
                        —
                      </td>
                    </tr>
                  ));
                })()
              ) : (
                battedOrBatting.map((batter) => {
                  const isStriker = batter.id === displayedInn.strikerId && batter.status === "batting";
                  const isAtCrease = batter.status === "batting";
                  return (
                    <tr
                      key={batter.id}
                      className={isAtCrease ? "bg-blue-50/25" : "hover:bg-slate-50/60"}
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-[#0F172A] flex items-center gap-1">
                          <span>
                            {formatPlayerTagName(
                              batter.name,
                              batter.isCaptain,
                              batter.isWicketkeeper
                            )}
                          </span>
                          {isStriker && (
                            <span className="text-[#DC2626] font-extrabold" title="On Strike">
                              *
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#475569] sm:hidden mt-0.5">
                          {batter.status === "out" ? batter.dismissalText : "not out"}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-[#475569] hidden sm:table-cell">
                        {batter.status === "out" ? (
                          <span>{batter.dismissalText}</span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">not out</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-extrabold text-[#0F172A]">
                        {batter.runs}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {batter.balls}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {batter.fours}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {batter.sixes}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {computeStrikeRate(batter.runs, batter.balls)}
                      </td>
                    </tr>
                  );
                })
              )}

              {/* Extras Row */}
              <tr className="bg-slate-50/60 border-t border-[#E2E8F0]">
                <td className="py-2.5 px-4 font-bold text-[#475569]">Extras</td>
                <td colSpan={6} className="py-2.5 px-4 text-right font-mono text-xs text-[#0F172A]">
                  <strong>{totalExtras}</strong>{" "}
                  <span className="text-slate-500">
                    (b {displayedInn.extras.byes}, lb {displayedInn.extras.legByes}, wd{" "}
                    {displayedInn.extras.wides}, nb {displayedInn.extras.noBalls}, p{" "}
                    {displayedInn.extras.penalty})
                  </span>
                </td>
              </tr>

              {/* Total Row */}
              <tr className="bg-[#F8FAFC] border-t border-[#E2E8F0]">
                <td className="py-3 px-4 font-extrabold text-sm text-[#0F172A]">Total</td>
                <td colSpan={6} className="py-3 px-4 text-right font-mono text-sm font-extrabold text-[#1E3A8A]">
                  {displayedInn.runs}/{displayedInn.wickets}{" "}
                  <span className="text-xs font-semibold text-[#475569]">
                    ({formatOvers(displayedInn.legalBalls)} Ov, RR{" "}
                    {computeCRR(displayedInn.runs, displayedInn.legalBalls)})
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Yet to Bat & Fall of Wickets */}
        {(yetToBat.length > 0 || displayedInn.fallOfWickets.length > 0) && (
          <div className="p-4 border-t border-[#E2E8F0] space-y-3 text-xs bg-white">
            {yetToBat.length > 0 && (
              <div>
                <span className="font-bold text-[#0F172A] mr-2">Yet to bat:</span>
                <span className="text-[#475569]">
                  {yetToBat
                    .map((b) => formatPlayerTagName(b.name, b.isCaptain, b.isWicketkeeper))
                    .join(", ")}
                </span>
              </div>
            )}

            {displayedInn.fallOfWickets.length > 0 && (
              <div>
                <div className="font-bold text-[#0F172A] mb-1.5">Fall of wickets:</div>
                <div className="flex flex-wrap gap-1.5">
                  {displayedInn.fallOfWickets.map((fow) => (
                    <span
                      key={`${fow.wicketNo}-${fow.batterId}`}
                      className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-[#0F172A]"
                      title={fow.dismissalText}
                    >
                      <strong>
                        {fow.wicketNo}-{fow.score}
                      </strong>{" "}
                      ({fow.overDisplay}, {fow.batterName})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Full Bowling Table */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden shadow-2xs">
        <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <h3 className="font-extrabold text-xs sm:text-sm text-[#0F172A]">Bowling</h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <th className="py-2.5 px-4">Bowler</th>
                <th className="py-2.5 px-2.5 text-right font-mono">O</th>
                <th className="py-2.5 px-2.5 text-right font-mono">M</th>
                <th className="py-2.5 px-2.5 text-right font-mono">R</th>
                <th className="py-2.5 px-2.5 text-right font-mono">W</th>
                <th className="py-2.5 px-4 text-right font-mono">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedInn.bowlers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Bowling figures will appear once the first over starts.
                  </td>
                </tr>
              ) : (
                displayedInn.bowlers.map((bw) => {
                  const isBowlingNow = bw.id === displayedInn.currentBowlerId && isLive;
                  return (
                    <tr
                      key={bw.id}
                      className={isBowlingNow ? "bg-amber-50/30" : "hover:bg-slate-50/60"}
                    >
                      <td className="py-2.5 px-4 font-bold text-[#0F172A]">
                        {bw.name}
                        {isBowlingNow && (
                          <span className="ml-1.5 text-[10px] font-extrabold text-[#DC2626]">
                            *
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                        {formatOvers(bw.legalBalls)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {bw.maidens}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                        {bw.runsConceded}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-extrabold text-[#1E3A8A]">
                        {bw.wickets}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {computeEconomy(bw.runsConceded, bw.legalBalls)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Current Over Ball-by-Ball Strip & Live Commentary Log */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
        {/* Current Over Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mr-1">
            This Over:
          </span>
          {currentOverBalls.length === 0 ? (
            <span className="text-xs text-slate-400 italic">No deliveries in current over yet</span>
          ) : (
            currentOverBalls.map((ev) => (
              <span
                key={ev.id}
                title={ev.commentary || ev.label}
                className={`inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-full font-mono text-[11px] font-extrabold border ${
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
                {ev.label === "0" ? "•" : ev.label}
              </span>
            ))
          )}
        </div>

        {/* Recent Commentary / Event Log */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
            <MessageSquare className="w-3.5 h-3.5 text-[#1E3A8A]" />
            <span>Ball-by-Ball Commentary &amp; Event Log</span>
          </div>

          {displayedInn.events.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Waiting for first delivery...</p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {displayedInn.events.slice(0, 18).map((ev) => (
                <div
                  key={ev.id}
                  className="px-3 py-2 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-[#1E3A8A] shrink-0">
                      {ev.overDisplay}
                    </span>
                    <span className="text-[#0F172A] truncate">
                      {ev.commentary || `${ev.overDisplay} • ${ev.label}`}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded font-mono text-[10px] font-extrabold ${
                      ev.isWicket
                        ? "bg-red-100 text-red-800"
                        : ev.label === "4"
                        ? "bg-blue-100 text-blue-800"
                        : ev.label === "6"
                        ? "bg-purple-100 text-purple-800"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {ev.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
