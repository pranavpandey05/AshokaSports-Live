"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, Flame, Shield, Zap, ArrowLeftRight, Minus, Plus, Clock, Play, Pause, Timer } from "lucide-react";
import {
  KabaddiMatchState,
  applyKabaddiAction,
  applyKabaddiBonusAndTackle,
  applyKabaddiBothOut,
  applyKabaddiCustomScore,
  applyKabaddiDefenderLineOut,
  applyKabaddiEmptyRaid,
  applyKabaddiRaid,
  applyKabaddiSelfOut,
  applyKabaddiTackle,
  applyKabaddiTechnicalPoint,
  getKabaddiLiveClock,
  resetKabaddiHalfTimer,
  resetKabaddiRaidTimer,
  setKabaddiHalf,
  setKabaddiHalfDuration,
  setKabaddiOnMat,
  setKabaddiRaidingTeam,
  toggleKabaddiHalfTimer,
  toggleKabaddiRaidTimer,
  undoKabaddiAction,
} from "@/lib/scoring/sportState";

interface KabaddiPlayerOption {
  id: string;
  full_name: string;
  roll_no?: string;
}

interface KabaddiScorerPanelProps {
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  teamAPlayers?: KabaddiPlayerOption[];
  teamBPlayers?: KabaddiPlayerOption[];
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
  teamAPlayers = [],
  teamBPlayers = [],
  matchStatus,
  state,
  isLocked,
  onChangeState,
  onChangeStatus,
}: KabaddiScorerPanelProps) {
  const raidingTeam = state.raidingTeam;
  const defendingTeam: "A" | "B" = raidingTeam === "A" ? "B" : "A";
  const raidingCode = raidingTeam === "A" ? teamACode : teamBCode;
  const defendingCode = defendingTeam === "A" ? teamACode : teamBCode;
  const raidingColor = raidingTeam === "A" ? teamAColor : teamBColor;
  const defendingColor = defendingTeam === "A" ? teamAColor : teamBColor;
  const defendingOnMat = defendingTeam === "A" ? state.teamAOnMat : state.teamBOnMat;
  const raidingPlayers = raidingTeam === "A" ? teamAPlayers : teamBPlayers;

  const bonusEligible = defendingOnMat >= 6;
  const superTackleActive = defendingOnMat <= 3;

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!state.halfTimerRunning && !state.raidTimerRunning) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [state.halfTimerRunning, state.raidTimerRunning]);

  const liveClock = getKabaddiLiveClock(state, nowMs);

  const [customTeam, setCustomTeam] = useState<"RAIDING" | "A" | "B">("RAIDING");
  const [customPoints, setCustomPoints] = useState<number>(5);
  const [customIncludeBonus, setCustomIncludeBonus] = useState<boolean>(true);
  const [customDefendersOut, setCustomDefendersOut] = useState<number>(5);

  const handleRaid = (touchPoints: number, bonusApplied: boolean) => {
    if (isLocked) return;
    if (bonusApplied && !bonusEligible) return;
    const next = applyKabaddiRaid(
      state,
      raidingTeam,
      touchPoints,
      bonusApplied,
      state.activeRaiderName
    );
    const total = touchPoints + (bonusApplied && bonusEligible ? 1 : 0);
    onChangeState(
      next,
      `Half ${next.currentHalf} • ${raidingCode} ${total >= 3 ? "SUPER RAID" : "Raid"} (+${total}) (${next.teamAPoints} - ${next.teamBPoints})`
    );
  };

  const handleTackle = () => {
    if (isLocked) return;
    const next = applyKabaddiTackle(state, defendingTeam, state.activeRaiderName);
    onChangeState(
      next,
      `Half ${next.currentHalf} • ${defendingCode} ${superTackleActive ? "SUPER TACKLE (+2)" : "Tackle (+1)"} (${next.teamAPoints} - ${next.teamBPoints})`
    );
  };

  const handleEmptyRaid = () => {
    if (isLocked) return;
    const next = applyKabaddiEmptyRaid(state, raidingTeam, state.activeRaiderName);
    onChangeState(next, `Half ${next.currentHalf} • ${raidingCode} Empty Raid`);
  };

  const handleManualAllOut = (team: "A" | "B") => {
    if (isLocked) return;
    const next = applyKabaddiAction(state, team, "ALL_OUT");
    const code = team === "A" ? teamACode : teamBCode;
    onChangeState(
      next,
      `Half ${next.currentHalf} • ${code} ALL-OUT (+2) (${next.teamAPoints} - ${next.teamBPoints})`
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
    <div className="space-y-4">
      {/* 1. Compact Unified Score Block (Both Teams Together at Top) */}
      <div className="rounded-2xl bg-white border-2 border-[#E2E8F0] overflow-hidden shadow-xs">
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-0.5 bg-white border border-[#E2E8F0] rounded-lg">
            {([1, 2] as const).map((h) => (
              <button
                key={h}
                type="button"
                disabled={isLocked}
                onClick={() => handleHalfChange(h)}
                className={`px-3 py-1 rounded-md text-xs font-extrabold transition-all ${
                  state.currentHalf === h
                    ? "bg-[#1E3A8A] text-white shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                Half {h}
              </button>
            ))}
          </div>

          <div className="inline-flex p-0.5 bg-white border border-[#E2E8F0] rounded-lg">
            <button
              type="button"
              disabled={isLocked}
              onClick={() => onChangeStatus("scheduled")}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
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
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                matchStatus === "live"
                  ? "bg-[#DC2626] text-white"
                  : "text-[#DC2626] hover:bg-red-50"
              }`}
            >
              LIVE
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {([
            {
              side: "A" as const,
              code: teamACode,
              name: teamAName,
              color: teamAColor,
              pts: state.teamAPoints,
              onMat: state.teamAOnMat,
            },
            {
              side: "B" as const,
              code: teamBCode,
              name: teamBName,
              color: teamBColor,
              pts: state.teamBPoints,
              onMat: state.teamBOnMat,
            },
          ]).map((t) => {
            const isRaiding = raidingTeam === t.side;
            return (
              <div
                key={t.side}
                className={`p-3.5 sm:p-4 space-y-2.5 transition-colors ${
                  isRaiding ? "bg-blue-50/35" : "bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <span className="text-base font-extrabold text-[#0F172A]">{t.code}</span>
                    {isRaiding ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#1E3A8A] text-white text-[9px] font-extrabold uppercase">
                        Raiding
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[9px] font-bold uppercase">
                        Defending
                      </span>
                    )}
                    <span className="text-[11px] text-[#475569] truncate hidden sm:inline">
                      {t.name}
                    </span>
                  </div>
                  <div className="text-3xl font-black font-mono tabular-nums text-[#0F172A] shrink-0">
                    {t.pts}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-[#475569]">Mat:</span>
                    <button
                      type="button"
                      disabled={isLocked || t.onMat <= 1}
                      onClick={() =>
                        onChangeState(
                          setKabaddiOnMat(state, t.side, t.onMat - 1),
                          `${t.code} On Mat -> ${t.onMat - 1}`
                        )
                      }
                      className="w-6 h-6 rounded bg-slate-50 border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      aria-label={`Decrease ${t.code} players on mat`}
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono font-extrabold text-[#0F172A] px-1">
                      {t.onMat}/7
                    </span>
                    <button
                      type="button"
                      disabled={isLocked || t.onMat >= 7}
                      onClick={() =>
                        onChangeState(
                          setKabaddiOnMat(state, t.side, t.onMat + 1),
                          `${t.code} On Mat -> ${t.onMat + 1}`
                        )
                      }
                      className="w-6 h-6 rounded bg-slate-50 border border-slate-300 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      aria-label={`Increase ${t.code} players on mat`}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isRaiding && (
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          onChangeState(
                            setKabaddiRaidingTeam(state, t.side, null),
                            `Switched raiding side to ${t.code}`
                          )
                        }
                        className="px-2 py-1 rounded bg-white border border-[#E2E8F0] hover:border-[#1E3A8A] text-[10px] font-bold text-[#1E3A8A] inline-flex items-center gap-1"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>Set Raiding</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => handleManualAllOut(t.side)}
                      className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 border border-red-200 text-[10px] font-bold text-red-700 inline-flex items-center gap-1"
                    >
                      <Zap className="w-3 h-3" />
                      <span>All-Out (+2)</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Both Timers Together Alongside Point Input */}
      <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Half Timer */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[#1E3A8A]" />
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Half {state.currentHalf} Clock
              </div>
              <div
                className={`text-2xl font-black font-mono tabular-nums ${
                  liveClock.halfRemainingSeconds <= 30 && state.halfTimerRunning
                    ? "text-[#DC2626]"
                    : "text-[#0F172A]"
                }`}
              >
                {liveClock.halfClockDisplay}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              disabled={isLocked || state.halfTimerRunning}
              value={state.halfDurationMinutes}
              onChange={(e) =>
                onChangeState(
                  setKabaddiHalfDuration(state, Number(e.target.value)),
                  `Half duration set to ${e.target.value} min`
                )
              }
              aria-label="Minutes per half"
              className="h-8 px-2 rounded bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A] disabled:opacity-60"
            >
              {[5, 10, 15, 20].map((m) => (
                <option key={m} value={m}>
                  {m}m / half
                </option>
              ))}
            </select>

            {state.halfTimerRunning ? (
              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  onChangeState(
                    toggleKabaddiHalfTimer(state, false),
                    `Half ${state.currentHalf} clock paused (${liveClock.halfClockDisplay})`
                  )
                }
                className="h-8 px-3 rounded bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center gap-1"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  onChangeState(
                    toggleKabaddiHalfTimer(state, true),
                    `Half ${state.currentHalf} clock running`
                  )
                }
                className="h-8 px-3 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Continue</span>
              </button>
            )}

            <button
              type="button"
              disabled={isLocked}
              onClick={() =>
                onChangeState(
                  resetKabaddiHalfTimer(state),
                  `Half ${state.currentHalf} clock reset`
                )
              }
              className="h-8 px-2.5 rounded bg-white border border-[#E2E8F0] hover:bg-slate-100 text-xs font-bold text-slate-700"
            >
              Reset
            </button>
          </div>
        </div>

        {/* 30s Raid Timer */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <Timer className="w-4 h-4 text-[#DC2626]" />
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                Raid Timer ({raidingCode})
              </div>
              <div
                className={`text-2xl font-black font-mono tabular-nums ${
                  liveClock.raidRemainingSeconds <= 5
                    ? "text-[#DC2626]"
                    : "text-[#0F172A]"
                }`}
              >
                {liveClock.raidClockDisplay}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {state.raidTimerRunning ? (
              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  onChangeState(
                    toggleKabaddiRaidTimer(state, false),
                    `Raid timer paused (${liveClock.raidClockDisplay})`
                  )
                }
                className="h-8 px-3 rounded bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center gap-1"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isLocked}
                onClick={() =>
                  onChangeState(
                    toggleKabaddiRaidTimer(state, true),
                    `Raid timer started (${raidingCode})`
                  )
                }
                className="h-8 px-3 rounded bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white text-xs font-extrabold inline-flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Raid</span>
              </button>
            )}

            <button
              type="button"
              disabled={isLocked}
              onClick={() =>
                onChangeState(
                  resetKabaddiRaidTimer(state, true),
                  `Raid timer reset to 30s (${raidingCode})`
                )
              }
              className="h-8 px-2.5 rounded bg-white border border-[#E2E8F0] hover:bg-slate-100 text-xs font-bold text-slate-700"
            >
              Reset 30s
            </button>
          </div>
        </div>
      </div>

      {/* Live PKL Raid & Tackle Keypad (Undo right next to point input) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: raidingColor }}
            />
            <span className="text-sm font-extrabold text-[#0F172A]">
              {raidingCode} Raiding vs {defendingCode} ({defendingOnMat} On Mat)
            </span>

            {bonusEligible ? (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold uppercase">
                Bonus Eligible (6–7 Def)
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold uppercase">
                Bonus Locked (&lt;6 Def)
              </span>
            )}

            {superTackleActive && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold uppercase">
                Super Tackle On (≤3 Def)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {raidingPlayers.length > 0 && (
              <select
                value={state.activeRaiderName || ""}
                disabled={isLocked}
                onChange={(e) =>
                  onChangeState(
                    setKabaddiRaidingTeam(state, raidingTeam, e.target.value || null),
                    `Active raider: ${e.target.value || "Unselected"}`
                  )
                }
                className="h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
                aria-label="Select active raider"
              >
                <option value="">Active Raider (Optional)</option>
                {raidingPlayers.map((p) => (
                  <option key={p.id} value={p.full_name}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleUndo}
              disabled={isLocked || state.history.length === 0}
              className="h-8 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed text-amber-900 border border-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo ({state.history.length})</span>
            </button>
          </div>
        </div>

        {/* Raiding Actions */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {raidingCode} Raid Points
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={isLocked || defendingOnMat < 1}
              onClick={() => handleRaid(1, false)}
              className="h-12 rounded-xl bg-white border-2 border-slate-300 hover:border-[#1E3A8A] text-[#0F172A] font-extrabold text-xs shadow-2xs disabled:opacity-45"
            >
              1 Touch (+1)
            </button>
            <button
              type="button"
              disabled={isLocked || defendingOnMat < 2}
              onClick={() => handleRaid(2, false)}
              className="h-12 rounded-xl bg-white border-2 border-slate-300 hover:border-[#1E3A8A] text-[#0F172A] font-extrabold text-xs shadow-2xs disabled:opacity-45"
            >
              2 Touch (+2)
            </button>
            <button
              type="button"
              disabled={isLocked || defendingOnMat < 3}
              onClick={() => handleRaid(3, false)}
              className="h-12 rounded-xl bg-purple-50 border-2 border-purple-300 hover:bg-purple-100 text-purple-900 font-extrabold text-xs shadow-2xs disabled:opacity-45 flex flex-col items-center justify-center"
            >
              <span>3 Touch (+3)</span>
              <span className="text-[9px] uppercase tracking-wider text-purple-700 inline-flex items-center gap-0.5">
                <Flame className="w-2.5 h-2.5" /> Super Raid
              </span>
            </button>
            <button
              type="button"
              disabled={isLocked || defendingOnMat < 4}
              onClick={() => handleRaid(4, false)}
              className="h-12 rounded-xl bg-purple-50 border-2 border-purple-300 hover:bg-purple-100 text-purple-900 font-extrabold text-xs shadow-2xs disabled:opacity-45 flex flex-col items-center justify-center"
            >
              <span>4 Touch (+4)</span>
              <span className="text-[9px] uppercase tracking-wider text-purple-700 inline-flex items-center gap-0.5">
                <Flame className="w-2.5 h-2.5" /> Super Raid
              </span>
            </button>

            <button
              type="button"
              disabled={isLocked || !bonusEligible}
              onClick={() => handleRaid(0, true)}
              className="h-12 rounded-xl bg-emerald-50 border-2 border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-extrabold text-xs shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Bonus Only (+1)
            </button>
            <button
              type="button"
              disabled={isLocked || !bonusEligible || defendingOnMat < 1}
              onClick={() => handleRaid(1, true)}
              className="h-12 rounded-xl bg-emerald-50 border-2 border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-extrabold text-xs shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Bonus + 1 Touch (+2)
            </button>
            <button
              type="button"
              disabled={isLocked || !bonusEligible || defendingOnMat < 2}
              onClick={() => handleRaid(2, true)}
              className="h-12 rounded-xl bg-purple-50 border-2 border-purple-300 hover:bg-purple-100 text-purple-900 font-extrabold text-xs shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed flex flex-col items-center justify-center"
            >
              <span>Bonus + 2 Touch (+3)</span>
              <span className="text-[9px] uppercase tracking-wider text-purple-700 inline-flex items-center gap-0.5">
                <Flame className="w-2.5 h-2.5" /> Super Raid
              </span>
            </button>
            <button
              type="button"
              disabled={isLocked}
              onClick={handleEmptyRaid}
              className="h-12 rounded-xl bg-slate-100 border-2 border-slate-300 hover:bg-slate-200 text-slate-700 font-bold text-xs"
            >
              Empty Raid (Switch)
            </button>
          </div>
        </div>

        {/* Defending Tackle Action */}
        <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: defendingColor }}
            />
            <span>{defendingCode} Defense:</span>
          </div>

          <button
            type="button"
            disabled={isLocked}
            onClick={handleTackle}
            className={`sm:w-72 h-12 rounded-xl border-2 font-extrabold text-xs shadow-xs inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
              superTackleActive
                ? "bg-amber-100 border-amber-400 hover:bg-amber-200 text-amber-950"
                : "bg-white border-slate-300 hover:border-[#1E3A8A] text-[#0F172A]"
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>
              {superTackleActive
                ? `${defendingCode} SUPER TACKLE (+2)`
                : `${defendingCode} Tackle (+1)`}
            </span>
          </button>
        </div>

        {/* Pro Edge-Case & Split-Point Events */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Special &amp; Split-Point Events
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
            <button
              type="button"
              disabled={isLocked || defendingOnMat < 1}
              onClick={() => {
                const next = applyKabaddiDefenderLineOut(
                  state,
                  raidingTeam,
                  0,
                  false,
                  state.activeRaiderName
                );
                onChangeState(
                  next,
                  `Half ${next.currentHalf} • ${raidingCode} Defender Line-Out (+1)`
                );
              }}
              className="h-11 px-2 rounded-xl bg-white border border-slate-300 hover:border-[#1E3A8A] font-bold text-[11px] text-[#0F172A] disabled:opacity-45"
            >
              Defender Line-Out (+1)
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => {
                const next = applyKabaddiSelfOut(
                  state,
                  raidingTeam,
                  state.activeRaiderName
                );
                onChangeState(
                  next,
                  `Half ${next.currentHalf} • ${raidingCode} Raider Self-Out (+1 ${defendingCode})`
                );
              }}
              className="h-11 px-2 rounded-xl bg-white border border-slate-300 hover:border-rose-400 font-bold text-[11px] text-rose-800 disabled:opacity-45"
            >
              Raider Self-Out (+1 Def)
            </button>

            <button
              type="button"
              disabled={isLocked || !bonusEligible}
              onClick={() => {
                const next = applyKabaddiBonusAndTackle(
                  state,
                  raidingTeam,
                  state.activeRaiderName
                );
                onChangeState(
                  next,
                  `Half ${next.currentHalf} • Bonus (+1 ${raidingCode}) + Tackle (${defendingCode})`
                );
              }}
              className="h-11 px-2 rounded-xl bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 font-bold text-[11px] text-indigo-900 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Bonus + Tackle
            </button>

            <button
              type="button"
              disabled={isLocked || defendingOnMat < 1}
              onClick={() => {
                const next = applyKabaddiBothOut(
                  state,
                  raidingTeam,
                  state.activeRaiderName
                );
                onChangeState(
                  next,
                  `Half ${next.currentHalf} • Raider & Defender Both Out`
                );
              }}
              className="h-11 px-2 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 font-bold text-[11px] text-amber-900 disabled:opacity-45"
            >
              Both Out (Split)
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => {
                const next = applyKabaddiTechnicalPoint(state, "A");
                onChangeState(next, `Half ${next.currentHalf} • ${teamACode} Technical Point (+1)`);
              }}
              className="h-11 px-2 rounded-xl bg-slate-100 border border-slate-300 hover:bg-slate-200 font-bold text-[11px] text-[#0F172A] disabled:opacity-45"
            >
              Tech Pt (+1) {teamACode}
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => {
                const next = applyKabaddiTechnicalPoint(state, "B");
                onChangeState(next, `Half ${next.currentHalf} • ${teamBCode} Technical Point (+1)`);
              }}
              className="h-11 px-2 rounded-xl bg-slate-100 border border-slate-300 hover:bg-slate-200 font-bold text-[11px] text-[#0F172A] disabled:opacity-45"
            >
              Tech Pt (+1) {teamBCode}
            </button>
          </div>

          {/* Custom Score Entry (e.g. Bonus + 5, Bonus + 6+, Custom Points) */}
          {(() => {
            const targetTeam: "A" | "B" = customTeam === "RAIDING" ? raidingTeam : customTeam;
            const targetCode = targetTeam === "A" ? teamACode : teamBCode;
            const oppOnMatForTarget = targetTeam === "A" ? state.teamBOnMat : state.teamAOnMat;
            const canBonus = oppOnMatForTarget >= 6;
            const effectiveBonus = customIncludeBonus && canBonus ? 1 : 0;
            const totalPreview = Math.max(0, customPoints) + effectiveBonus;
            return (
              <div className="mt-2 p-3 rounded-xl bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-[#0F172A]">Custom Score Entry:</span>
                  <select
                    disabled={isLocked}
                    value={customTeam}
                    onChange={(e) => setCustomTeam(e.target.value as "RAIDING" | "A" | "B")}
                    aria-label="Custom score team"
                    className="h-8 px-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                  >
                    <option value="RAIDING">Raiding ({raidingCode})</option>
                    <option value="A">{teamACode}</option>
                    <option value="B">{teamBCode}</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-semibold text-slate-500">Pts:</span>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      disabled={isLocked}
                      value={customPoints}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(15, Number(e.target.value) || 0));
                        setCustomPoints(val);
                        setCustomDefendersOut(Math.min(oppOnMatForTarget, val));
                      }}
                      className="w-14 h-8 px-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono font-bold text-center"
                      aria-label="Custom raid points"
                    />
                  </div>

                  <label className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isLocked || !canBonus}
                      checked={customIncludeBonus && canBonus}
                      onChange={(e) => setCustomIncludeBonus(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span className={!canBonus ? "text-slate-400" : "text-emerald-800"}>
                      +1 Bonus
                    </span>
                  </label>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-semibold text-slate-500">Def Out:</span>
                    <input
                      type="number"
                      min={0}
                      max={oppOnMatForTarget}
                      disabled={isLocked}
                      value={customDefendersOut}
                      onChange={(e) =>
                        setCustomDefendersOut(
                          Math.max(0, Math.min(oppOnMatForTarget, Number(e.target.value) || 0))
                        )
                      }
                      className="w-12 h-8 px-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono font-bold text-center"
                      aria-label="Defenders out"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isLocked || totalPreview <= 0}
                  onClick={() => {
                    const next = applyKabaddiCustomScore(state, {
                      team: targetTeam,
                      points: customPoints,
                      includeBonus: customIncludeBonus,
                      defendersOut: customDefendersOut,
                      raiderName: state.activeRaiderName,
                    });
                    onChangeState(
                      next,
                      `Half ${next.currentHalf} • ${targetCode} ${totalPreview >= 3 ? "SUPER RAID " : ""}(+${totalPreview}) (${next.teamAPoints} - ${next.teamBPoints})`
                    );
                  }}
                  className="h-8 px-3.5 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 disabled:opacity-45 text-white font-extrabold text-xs inline-flex items-center gap-1.5"
                >
                  {totalPreview >= 3 && <Flame className="w-3.5 h-3.5 text-amber-300" />}
                  <span>
                    Apply {effectiveBonus > 0 ? `Bonus + ${customPoints}` : `+${customPoints}`} (+{totalPreview})
                  </span>
                </button>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
