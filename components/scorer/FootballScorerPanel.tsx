"use client";

import React, { useState } from "react";
import { RotateCcw, Edit, CheckCircle2, XCircle, Trophy, Target } from "lucide-react";
import {
  FootballMatchState,
  applyFootballGoal,
  applyFootballPenaltyKick,
  setFootballHalf,
  setFootballScoreManual,
  toggleFootballPenaltyShootout,
  undoFootballAction,
} from "@/lib/scoring/sportState";

interface FootballPlayerOption {
  id: string;
  full_name: string;
  roll_no?: string;
}

interface FootballScorerPanelProps {
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  teamAPlayers?: FootballPlayerOption[];
  teamBPlayers?: FootballPlayerOption[];
  matchStatus: "scheduled" | "live" | "completed";
  state: FootballMatchState;
  isLocked: boolean;
  onChangeState: (nextState: FootballMatchState, actionDetail: string) => void;
  onChangeStatus: (newStatus: "scheduled" | "live") => void;
}

export function FootballScorerPanel({
  teamACode,
  teamAName,
  teamAColor,
  teamBCode,
  teamBName,
  teamBColor,
  teamAPlayers = [],
  teamBPlayers = [],
  matchStatus,
  state,
  isLocked,
  onChangeState,
  onChangeStatus,
}: FootballScorerPanelProps) {
  const [scorerNameA, setScorerNameA] = useState("");
  const [scorerNameB, setScorerNameB] = useState("");
  const [minuteA, setMinuteA] = useState("");
  const [minuteB, setMinuteB] = useState("");

  // Edit Score toggle per team (replaces inline Edit Score input + Yellow Card button)
  const [editingTeam, setEditingTeam] = useState<"A" | "B" | null>(null);
  const [editScoreValue, setEditScoreValue] = useState<string>("0");

  // Penalty Shootout kicker selector
  const [penKickerA, setPenKickerA] = useState("");
  const [penKickerB, setPenKickerB] = useState("");

  const isTied = state.teamAGoals === state.teamBGoals;
  const showPenaltySection =
    isTied || state.penaltyActive || state.penaltyKicks.length > 0;

  const handleGoal = (team: "A" | "B") => {
    if (isLocked) return;
    const rawName = team === "A" ? scorerNameA : scorerNameB;
    const rawMin = team === "A" ? minuteA : minuteB;
    const code = team === "A" ? teamACode : teamBCode;
    const playerName = rawName.trim() || `${code} Player`;
    const parsedMin = rawMin ? Number(rawMin) : null;

    const next = applyFootballGoal(state, team, playerName, parsedMin);
    if (team === "A") {
      setScorerNameA("");
      setMinuteA("");
    } else {
      setScorerNameB("");
      setMinuteB("");
    }
    onChangeState(
      next,
      `GOAL! ${code} (${playerName}${parsedMin ? ` ${parsedMin}'` : ""}) • ${teamACode} ${next.teamAGoals} - ${next.teamBGoals} ${teamBCode}`
    );
  };

  const handleSaveManualScore = (team: "A" | "B") => {
    if (isLocked) return;
    const nextGoals = Math.max(0, parseInt(editScoreValue, 10) || 0);
    const next = setFootballScoreManual(state, team, nextGoals);
    setEditingTeam(null);
    onChangeState(
      next,
      `Score adjusted: ${teamACode} ${next.teamAGoals} - ${next.teamBGoals} ${teamBCode}`
    );
  };

  const handleUndo = () => {
    if (isLocked || state.history.length === 0) return;
    const next = undoFootballAction(state);
    onChangeState(
      next,
      `Undo -> ${teamACode} ${next.teamAGoals} - ${next.teamBGoals} ${teamBCode}`
    );
  };

  const renderTeamCard = (
    team: "A" | "B",
    code: string,
    name: string,
    color: string,
    goals: number,
    players: FootballPlayerOption[],
    selectedScorer: string,
    setSelectedScorer: (val: string) => void,
    minuteVal: string,
    setMinuteVal: (val: string) => void
  ) => {
    const teamGoalsList = state.goals.filter((g) => g.team === team);
    const isEditingThis = editingTeam === team;

    return (
      <div className="p-6 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] space-y-4">
        {/* Team Header & Score Box (No inline Edit Score input) */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-4 h-4 rounded-full shrink-0 shadow-xs"
              style={{ backgroundColor: color }}
            />
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-[#0F172A] truncate">{code}</h2>
              <div className="text-xs text-[#475569] truncate">{name}</div>
            </div>
          </div>

          <div className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-[#0F172A] bg-white px-4 py-2 rounded-xl border border-[#E2E8F0] shadow-xs shrink-0">
            {goals}
          </div>
        </div>

        {/* Inline Edit Score Modal/Row (only visible when Edit Score button is clicked) */}
        {isEditingThis && (
          <div className="p-3 rounded-xl bg-white border border-blue-300 flex items-center gap-2 text-xs">
            <label className="font-bold text-[#0F172A] shrink-0">Set {code} Goals:</label>
            <input
              type="number"
              min={0}
              value={editScoreValue}
              onChange={(e) => setEditScoreValue(e.target.value)}
              className="w-20 h-8 px-2 rounded border border-[#CBD5E1] font-mono font-bold text-[#0F172A]"
            />
            <button
              type="button"
              onClick={() => handleSaveManualScore(team)}
              className="px-3 h-8 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingTeam(null)}
              className="px-2.5 h-8 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Goal Scorer Selection & Minute */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Goal Scorer &amp; Minute
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            {players.length > 0 ? (
              <select
                value={selectedScorer}
                disabled={isLocked}
                onChange={(e) => setSelectedScorer(e.target.value)}
                className="sm:col-span-3 h-9 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
              >
                <option value="">Select {code} Goal Scorer</option>
                {players.map((p) => (
                  <option key={p.id} value={p.full_name}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                disabled={isLocked}
                value={selectedScorer}
                onChange={(e) => setSelectedScorer(e.target.value)}
                placeholder={`Type ${code} scorer name`}
                className="sm:col-span-3 h-9 px-3 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
              />
            )}
            <input
              type="number"
              min={1}
              max={120}
              disabled={isLocked}
              value={minuteVal}
              onChange={(e) => setMinuteVal(e.target.value)}
              placeholder="Min'"
              className="h-9 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-mono text-[#0F172A]"
            />
          </div>
        </div>

        {/* Action Buttons: +1 Goal & Edit Score (Replaces Yellow Card) */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => handleGoal(team)}
            className="h-12 rounded-xl bg-emerald-50 border-2 border-emerald-400 hover:bg-emerald-100 text-emerald-900 font-extrabold text-sm shadow-xs active:scale-95 transition-all disabled:opacity-50"
          >
            +1 Goal
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => {
              setEditingTeam(isEditingThis ? null : team);
              setEditScoreValue(String(goals));
            }}
            className="h-12 rounded-xl bg-white border-2 border-slate-300 hover:border-[#1E3A8A] text-[#0F172A] font-extrabold text-sm shadow-xs inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
          >
            <Edit className="w-4 h-4 text-[#1E3A8A]" />
            <span>Edit Score</span>
          </button>
        </div>

        {/* Recorded Goal Scorers for this Team */}
        {teamGoalsList.length > 0 && (
          <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-1.5">
            {teamGoalsList.map((g) => (
              <span
                key={g.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-[#0F172A]"
              >
                <Target className="w-3 h-3 text-emerald-600" />
                <span>{g.playerName}</span>
                <span className="font-mono text-[10px] text-slate-500">
                  {g.minute ? `${g.minute}'` : `H${g.half}`}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Control Strip: Half 1/2, Status, Undo */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-white border border-[#E2E8F0] rounded-lg">
            {([1, 2] as const).map((h) => (
              <button
                key={h}
                type="button"
                disabled={isLocked}
                onClick={() =>
                  onChangeState(
                    setFootballHalf(state, h),
                    `Half ${h} underway • ${teamACode} ${state.teamAGoals} - ${state.teamBGoals} ${teamBCode}`
                  )
                }
                className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-all ${
                  state.currentHalf === h
                    ? "bg-[#1E3A8A] text-white shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                Half {h}
              </button>
            ))}
          </div>

          <div className="inline-flex p-1 bg-white border border-[#E2E8F0] rounded-lg">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => onChangeStatus("scheduled")}
              className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                matchStatus === "scheduled"
                  ? "bg-slate-700 text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Scheduled
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => onChangeStatus("live")}
              className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-all ${
                matchStatus === "live"
                  ? "bg-[#DC2626] text-white"
                  : "text-[#DC2626] hover:bg-red-50"
              }`}
            >
              LIVE
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleUndo}
          disabled={isLocked || state.history.length === 0}
          className="px-3.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed text-amber-900 border border-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Undo ({state.history.length})</span>
        </button>
      </div>

      {/* Team A & Team B Score Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {renderTeamCard(
          "A",
          teamACode,
          teamAName,
          teamAColor,
          state.teamAGoals,
          teamAPlayers,
          scorerNameA,
          setScorerNameA,
          minuteA,
          setMinuteA
        )}
        {renderTeamCard(
          "B",
          teamBCode,
          teamBName,
          teamBColor,
          state.teamBGoals,
          teamBPlayers,
          scorerNameB,
          setScorerNameB,
          minuteB,
          setMinuteB
        )}
      </div>

      {/* Penalty Shootout Section (When Tied or Active) */}
      {showPenaltySection && (
        <div className="p-5 rounded-2xl bg-amber-50/50 border-2 border-amber-300 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-amber-200">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-extrabold text-amber-950">
                Penalty Shootout {isTied ? "(Match Tied)" : ""}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 font-mono text-xs font-extrabold text-[#0F172A]">
                {teamACode} {state.teamAPenalties} – {state.teamBPenalties} {teamBCode}
              </span>
            </div>

            {!state.penaltyActive && (
              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  onChangeState(
                    toggleFootballPenaltyShootout(state, true),
                    `Penalty Shootout started (${teamACode} vs ${teamBCode})`
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                Start Penalty Shootout
              </button>
            )}
          </div>

          {state.penaltyActive && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {([
                {
                  team: "A" as const,
                  code: teamACode,
                  players: teamAPlayers,
                  kicker: penKickerA,
                  setKicker: setPenKickerA,
                  kicks: state.penaltyKicks.filter((k) => k.team === "A"),
                },
                {
                  team: "B" as const,
                  code: teamBCode,
                  players: teamBPlayers,
                  kicker: penKickerB,
                  setKicker: setPenKickerB,
                  kicks: state.penaltyKicks.filter((k) => k.team === "B"),
                },
              ]).map((side) => (
                <div
                  key={side.team}
                  className="p-4 rounded-xl bg-white border border-amber-200 space-y-3"
                >
                  <div className="flex items-center justify-between font-extrabold text-[#0F172A]">
                    <span>{side.code} Penalty Kick</span>
                    <span className="font-mono text-amber-900">
                      Scored: {side.team === "A" ? state.teamAPenalties : state.teamBPenalties}
                    </span>
                  </div>

                  {side.players.length > 0 && (
                    <select
                      value={side.kicker}
                      disabled={isLocked}
                      onChange={(e) => side.setKicker(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                    >
                      <option value="">Select Kicker (Optional)</option>
                      {side.players.map((p) => (
                        <option key={p.id} value={p.full_name}>
                          {p.full_name}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        const next = applyFootballPenaltyKick(
                          state,
                          side.team,
                          true,
                          side.kicker || null
                        );
                        side.setKicker("");
                        onChangeState(
                          next,
                          `Penalty GOAL (${side.code}) • Pens: ${teamACode} ${next.teamAPenalties} - ${next.teamBPenalties} ${teamBCode}`
                        );
                      }}
                      className="h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Goal ✓</span>
                    </button>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        const next = applyFootballPenaltyKick(
                          state,
                          side.team,
                          false,
                          side.kicker || null
                        );
                        side.setKicker("");
                        onChangeState(
                          next,
                          `Penalty MISS (${side.code}) • Pens: ${teamACode} ${next.teamAPenalties} - ${next.teamBPenalties} ${teamBCode}`
                        );
                      }}
                      className="h-10 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold inline-flex items-center justify-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Miss ✗</span>
                    </button>
                  </div>

                  {side.kicks.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {side.kicks.map((k, idx) => (
                        <span
                          key={k.id}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            k.scored
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {k.scored ? "✓" : "✗"} {k.playerName || `#${idx + 1}`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
