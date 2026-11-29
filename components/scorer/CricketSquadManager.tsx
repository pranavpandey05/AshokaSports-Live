"use client";

import React, { useState } from "react";
import { UserPlus, Trash2, ArrowUp, ArrowDown, Users } from "lucide-react";
import {
  CricketMatchState,
  addCricketRosterPlayer,
  removeCricketRosterPlayer,
  toggleCricketPlayerTag,
  moveYetToBatBatter,
  setActiveCricketPlayers,
  getCricketActiveInnings,
} from "@/lib/scoring/sportState";

interface CricketSquadManagerProps {
  teamACode: string;
  teamAName: string;
  teamAColor: string;
  teamBCode: string;
  teamBName: string;
  teamBColor: string;
  state: CricketMatchState;
  isLocked?: boolean;
  onChangeState: (nextState: CricketMatchState, actionDetail: string) => void;
}

export function CricketSquadManager({
  teamACode,
  teamAName,
  teamAColor,
  teamBCode,
  teamBName,
  teamBColor,
  state,
  isLocked = false,
  onChangeState,
}: CricketSquadManagerProps) {
  const [newPlayerA, setNewPlayerA] = useState("");
  const [newPlayerB, setNewPlayerB] = useState("");
  const [bulkModeTeam, setBulkModeTeam] = useState<"A" | "B" | null>(null);
  const [bulkInput, setBulkInput] = useState("");

  const activeInn = getCricketActiveInnings(state);
  const yetToBat = activeInn.batters.filter((b) => b.status === "yet_to_bat");
  const battingTeamCode = activeInn.battingTeam === "A" ? teamACode : teamBCode;

  const handleAddSingle = (team: "A" | "B", e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    const raw = team === "A" ? newPlayerA : newPlayerB;
    if (!raw.trim()) return;
    const next = addCricketRosterPlayer(state, team, raw.trim());
    if (team === "A") setNewPlayerA("");
    else setNewPlayerB("");
    onChangeState(next, `Added ${raw.trim()} to ${team === "A" ? teamACode : teamBCode} Playing XI`);
  };

  const handleBulkImport = (team: "A" | "B") => {
    if (isLocked || !bulkInput.trim()) return;
    const names = bulkInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    let next = state;
    for (const n of names) {
      next = addCricketRosterPlayer(next, team, n);
    }
    setBulkInput("");
    setBulkModeTeam(null);
    onChangeState(
      next,
      `Added ${names.length} players to ${team === "A" ? teamACode : teamBCode} squad`
    );
  };

  const renderTeamRosterCard = (
    team: "A" | "B",
    code: string,
    name: string,
    color: string,
    inputValue: string,
    setInputValue: (val: string) => void
  ) => {
    const roster = team === "A" ? state.teamARoster : state.teamBRoster;
    return (
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: color }} />
            <div className="min-w-0">
              <div className="font-extrabold text-sm text-[#0F172A] truncate">
                {code} Squad ({roster.length}/11)
              </div>
              <div className="text-[11px] text-[#475569] truncate">{name}</div>
            </div>
          </div>

          <button
            type="button"
            disabled={isLocked}
            onClick={() => setBulkModeTeam(bulkModeTeam === team ? null : team)}
            className="px-2 py-1 rounded bg-white border border-[#E2E8F0] hover:bg-slate-100 text-[11px] font-bold text-[#1E3A8A] shrink-0"
          >
            {bulkModeTeam === team ? "Close Bulk" : "+ Bulk XI"}
          </button>
        </div>

        {bulkModeTeam === team && (
          <div className="p-2.5 rounded-lg bg-white border border-blue-200 space-y-2">
            <textarea
              rows={3}
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              placeholder="Paste player names separated by commas or new lines..."
              className="w-full p-2 rounded border border-[#E2E8F0] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleBulkImport(team)}
                className="px-3 py-1 rounded bg-[#1E3A8A] text-white text-xs font-bold"
              >
                Import Players
              </button>
            </div>
          </div>
        )}

        <form onSubmit={(e) => handleAddSingle(team, e)} className="flex items-center gap-2">
          <input
            type="text"
            disabled={isLocked}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={`Add ${code} player name...`}
            className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs"
          />
          <button
            type="submit"
            disabled={isLocked || !inputValue.trim()}
            className="h-8 px-3 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>

        <div className="divide-y divide-slate-200/70 max-h-64 overflow-y-auto bg-white rounded-lg border border-[#E2E8F0]">
          {roster.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              No players added yet. Add players to track Batting, Bowling &amp; (c)/(wk) tags.
            </div>
          ) : (
            roster.map((player, index) => (
              <div
                key={player.id}
                className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[11px] text-slate-400 w-4">{index + 1}.</span>
                  <span className="font-bold text-[#0F172A] truncate">{player.name}</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      onChangeState(
                        toggleCricketPlayerTag(state, team, player.id, "c"),
                        `${player.name} Captain tag updated`
                      )
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border transition-colors ${
                      player.isCaptain
                        ? "bg-amber-500 text-white border-amber-600"
                        : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-amber-50"
                    }`}
                    title="Toggle Captain (c)"
                  >
                    (c)
                  </button>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      onChangeState(
                        toggleCricketPlayerTag(state, team, player.id, "wk"),
                        `${player.name} Wicketkeeper tag updated`
                      )
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border transition-colors ${
                      player.isWicketkeeper
                        ? "bg-blue-600 text-white border-blue-700"
                        : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-blue-50"
                    }`}
                    title="Toggle Wicketkeeper (wk)"
                  >
                    (wk)
                  </button>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      onChangeState(
                        removeCricketRosterPlayer(state, team, player.id),
                        `Removed ${player.name} from ${code} squad`
                      )
                    }
                    className="p-1 rounded text-rose-500 hover:bg-rose-50"
                    title="Remove player"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderTeamRosterCard("A", teamACode, teamAName, teamAColor, newPlayerA, setNewPlayerA)}
        {renderTeamRosterCard("B", teamBCode, teamBName, teamBColor, newPlayerB, setNewPlayerB)}
      </div>

      {/* Batting Order & Yet To Bat Queue for Active Innings */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1E3A8A]" />
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
              Yet to Bat / Next to Bat Order — {battingTeamCode} (Innings {state.currentInnings})
            </h4>
          </div>
          <span className="text-[11px] font-mono text-[#475569]">
            {yetToBat.length} waiting
          </span>
        </div>

        {yetToBat.length === 0 ? (
          <p className="text-xs text-slate-400 italic">
            Add players to {battingTeamCode}&apos;s squad above to manage their batting lineup order.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/70 bg-white rounded-lg border border-[#E2E8F0]">
            {yetToBat.map((batter, idx) => (
              <div
                key={batter.id}
                className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-400">Next #{idx + 1}</span>
                  <span className="font-bold text-[#0F172A]">{batter.name}</span>
                  {batter.isCaptain && (
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                      (c)
                    </span>
                  )}
                  {batter.isWicketkeeper && (
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-100 text-blue-900">
                      (wk)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isLocked || idx === 0}
                    onClick={() =>
                      onChangeState(
                        moveYetToBatBatter(state, state.currentInnings, batter.id, "up"),
                        `Moved ${batter.name} up in batting order`
                      )
                    }
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-slate-700"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isLocked || idx === yetToBat.length - 1}
                    onClick={() =>
                      onChangeState(
                        moveYetToBatBatter(state, state.currentInnings, batter.id, "down"),
                        `Moved ${batter.name} down in batting order`
                      )
                    }
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-slate-700"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      onChangeState(
                        setActiveCricketPlayers(state, { strikerId: batter.id }),
                        `${batter.name} is now on strike`
                      )
                    }
                    className="px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] border border-blue-200 text-[10px] font-extrabold"
                  >
                    Set Striker*
                  </button>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      onChangeState(
                        setActiveCricketPlayers(state, { nonStrikerId: batter.id }),
                        `${batter.name} set as Non-Striker`
                      )
                    }
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[10px] font-bold"
                  >
                    Non-Striker
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
