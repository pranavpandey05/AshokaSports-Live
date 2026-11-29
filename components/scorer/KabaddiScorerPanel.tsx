"use client";

import React from "react";
import { RotateCcw, Flame, Zap, Activity } from "lucide-react";
import {
  KabaddiMatchState,
  applyKabaddiAction,
  setKabaddiHalf,
  undoKabaddiAction,
} from "@/lib/scoring/sportState";

interface KabaddiScorerPanelProps {
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  matchStatus: "scheduled" | "live" | "completed";
  state: KabaddiMatchState;
  isLocked: boolean;
  onChangeState: (nextState: KabaddiMatchState, actionDetail: string) => void;
  onChangeStatus: (newStatus: "scheduled" | "live") => void;
}

export function KabaddiScorerPanel({
  teamACode,
  teamAName,
  teamAColor,
  teamBCode,
  teamBName,
  teamBColor,
  matchStatus,
  state,
  isLocked,
  onChangeState,
  onChangeStatus,
}: KabaddiScorerPanelProps) {
  const handleAction = (team: "A" | "B", kind: "+1" | "+2" | "ALL_OUT" | "BONUS") => {
    if (isLocked) return;
    const next = applyKabaddiAction(state, team, kind);
    const code = team === "A" ? teamACode : teamBCode;
    const ptsLabel =
      kind === "ALL_OUT" ? "ALL-OUT (+2)" : kind === "BONUS" ? "BONUS (+1)" : `${kind} Pt`;
    onChangeState(
      next,
      `Half ${next.currentHalf} • ${code} ${ptsLabel} (${next.teamAPoints} - ${next.teamBPoints})`
    );
  };

  const handleHalfChange = (half: 1 | 2) => {
    if (isLocked || state.currentHalf === half) return;
    const next = setKabaddiHalf(state, half);
    onChangeState(
      next,
      `Half ${half} underway • ${teamACode} ${next.teamAPoints} - ${next.teamBPoints} ${teamBCode}`
    );
  };

  const handleUndo = () => {
    if (isLocked || state.history.length === 0) return;
    const next = undoKabaddiAction(state);
    onChangeState(
      next,
      `Undo -> Half ${next.currentHalf} (${next.teamAPoints} - ${next.teamBPoints})`
    );
  };

  return (
    <div className="space-y-6">
      {/* Half Control, Match Status & Undo Bar */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-white border border-[#E2E8F0] rounded-lg">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleHalfChange(1)}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-all ${
                state.currentHalf === 1
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Half 1
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleHalfChange(2)}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-all ${
                state.currentHalf === 2
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Half 2
            </button>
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
          className="px-3.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed text-amber-900 border border-amber-300 text-xs font-extrabold flex items-center gap-1.5 transition-colors self-start sm:self-center shadow-2xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Undo Last Action ({state.history.length})</span>
        </button>
      </div>

      {/* Team A & Team B Kabaddi Scorer Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Team A */}
        <div className="p-6 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-4 h-4 rounded-full shrink-0 shadow-xs"
                style={{ backgroundColor: teamAColor }}
              />
              <div className="min-w-0">
                <h2 className="text-xl font-extrabold text-[#0F172A] truncate">{teamACode}</h2>
                <div className="text-xs text-[#475569] truncate">{teamAName}</div>
              </div>
            </div>
            <div className="text-4xl font-extrabold font-mono tabular-nums text-[#0F172A] bg-white px-4 py-2 rounded-xl border border-[#E2E8F0] shadow-xs">
              {state.teamAPoints}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-800 border border-rose-200">
              All-Outs Inflicted: {state.teamAAllOuts}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
              Bonus Pts: {state.teamABonusPts}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("A", "+1")}
              className="h-14 rounded-xl bg-white border-2 border-slate-300 hover:border-slate-500 text-base font-extrabold text-[#0F172A] shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              +1 Point
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("A", "+2")}
              className="h-14 rounded-xl bg-blue-50 border-2 border-blue-400 hover:bg-blue-100 text-base font-extrabold text-blue-800 shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              +2 Points
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("A", "ALL_OUT")}
              className="h-13 rounded-xl bg-rose-50 border-2 border-rose-400 hover:bg-rose-100 text-sm font-extrabold text-rose-800 shadow-xs active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Flame className="w-4 h-4" />
              <span>All-Out (+2)</span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("A", "BONUS")}
              className="h-13 rounded-xl bg-amber-50 border-2 border-amber-300 hover:bg-amber-100 text-sm font-extrabold text-amber-900 shadow-xs active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              <span>Bonus (+1)</span>
            </button>
          </div>
        </div>

        {/* Team B */}
        <div className="p-6 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-4 h-4 rounded-full shrink-0 shadow-xs"
                style={{ backgroundColor: teamBColor }}
              />
              <div className="min-w-0">
                <h2 className="text-xl font-extrabold text-[#0F172A] truncate">{teamBCode}</h2>
                <div className="text-xs text-[#475569] truncate">{teamBName}</div>
              </div>
            </div>
            <div className="text-4xl font-extrabold font-mono tabular-nums text-[#0F172A] bg-white px-4 py-2 rounded-xl border border-[#E2E8F0] shadow-xs">
              {state.teamBPoints}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-800 border border-rose-200">
              All-Outs Inflicted: {state.teamBAllOuts}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-900 border border-amber-200">
              Bonus Pts: {state.teamBBonusPts}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("B", "+1")}
              className="h-14 rounded-xl bg-white border-2 border-slate-300 hover:border-slate-500 text-base font-extrabold text-[#0F172A] shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              +1 Point
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("B", "+2")}
              className="h-14 rounded-xl bg-blue-50 border-2 border-blue-400 hover:bg-blue-100 text-base font-extrabold text-blue-800 shadow-xs active:scale-95 transition-all disabled:opacity-50"
            >
              +2 Points
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("B", "ALL_OUT")}
              className="h-13 rounded-xl bg-rose-50 border-2 border-rose-400 hover:bg-rose-100 text-sm font-extrabold text-rose-800 shadow-xs active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Flame className="w-4 h-4" />
              <span>All-Out (+2)</span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleAction("B", "BONUS")}
              className="h-13 rounded-xl bg-amber-50 border-2 border-amber-300 hover:bg-amber-100 text-sm font-extrabold text-amber-900 shadow-xs active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              <span>Bonus (+1)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Kabaddi Events Feed */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
          <Activity className="w-3.5 h-3.5 text-[#1E3A8A]" />
          <span>Recent Scoring Events (Half {state.currentHalf})</span>
        </div>
        {state.events.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No Kabaddi scoring events recorded yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {state.events.slice(0, 10).map((ev) => (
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
