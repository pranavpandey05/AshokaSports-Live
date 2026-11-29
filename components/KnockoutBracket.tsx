"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Trophy,
  Medal,
  Loader2,
  Swords,
  Clock,
  CheckCircle2,
  Zap,
  ChevronRight,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { KNOCKOUT_STAGES, KnockoutStage, isThirdPositionStage, isFinalStage } from "@/lib/constants/sports";

// ─── Types ───────────────────────────────────────────────────────────────────

interface BracketMatch {
  id: string;
  stage_label: string;
  status: "scheduled" | "live" | "completed";
  team_a_id?: string | null;
  team_b_id?: string | null;
  team_a_score: string | number | null;
  team_b_score: string | number | null;
  winner_id: string | null;
  scheduled_at: string | null;
  result_note: string | null;
  match_state?: any;
  team_a: {
    short_code: string;
    name: string;
    badge_color: string;
  } | null;
  team_b: {
    short_code: string;
    name: string;
    badge_color: string;
  } | null;
  winner: {
    short_code: string;
  } | null;
}

interface PodiumEntry {
  position: 1 | 2 | 3;
  medal: "Gold" | "Silver" | "Bronze";
  pts: number;
  department_code: string;
  department_name: string;
  badge_color: string;
}

interface KnockoutBracketProps {
  sportId: string;
  sportName: string;
  bracketGender: "boys" | "girls";
}

// ─── Stage ordering (canonical order) ────────────────────────────────────────

const STAGE_ORDER: KnockoutStage[] = [
  "Round 1 (Knockout)",
  "Pre-Quarterfinal",
  "Quarterfinal",
  "Semifinal",
  "3rd Position Match",
  "Final",
];

function stageIndex(label: string): number {
  const idx = STAGE_ORDER.findIndex(
    (s) => s.trim().toLowerCase() === label.trim().toLowerCase()
  );
  return idx === -1 ? 999 : idx;
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({
  status,
  isBye,
  isWalkover,
}: {
  status: BracketMatch["status"];
  isBye?: boolean;
  isWalkover?: boolean;
}) {
  if (isBye) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
        BYE
      </span>
    );
  }
  if (isWalkover) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
        W/O
      </span>
    );
  }
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500 text-white">
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
        </span>
        LIVE
      </span>
    );
  }
  if (status === "completed") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-2.5 h-2.5" />
        FT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
      <Clock className="w-2.5 h-2.5" />
      TBD
    </span>
  );
}

// ─── Single Match Card ────────────────────────────────────────────────────────

function MatchCard({ match }: { match: BracketMatch }) {
  const isLive = match.status === "live";
  const isDone = match.status === "completed";
  const isFinal = isFinalStage(match.stage_label);
  const is3rd = isThirdPositionStage(match.stage_label);

  const isBye =
    Boolean(match.match_state?.bracket?.isBye) ||
    match.team_a_score === "BYE" ||
    match.team_b_score === "BYE" ||
    (match.result_note || "").toUpperCase().includes("BYE");

  const isWalkover =
    Boolean(match.match_state?.bracket?.isWalkover) ||
    match.team_a_score === "W/O" ||
    match.team_b_score === "W/O" ||
    (match.result_note || "").toUpperCase().includes("WALKOVER") ||
    (match.result_note || "").includes("W/O");

  const teamA = match.team_a;
  const teamB = match.team_b;
  const winnerCode = match.winner?.short_code;

  const teamAWon = isDone && winnerCode && winnerCode === teamA?.short_code;
  const teamBWon = isDone && winnerCode && winnerCode === teamB?.short_code;

  const teamALabel = teamA?.short_code ?? (isBye ? "BYE" : "TBD");
  const teamBLabel = teamB?.short_code ?? (isBye ? "BYE" : "TBD");

  const stageBadgeClass = isFinal
    ? "bg-blue-600 text-white"
    : is3rd
    ? "bg-amber-600 text-white"
    : "bg-slate-700 text-white";

  return (
    <Link
      href={`/match/${match.id}`}
      className={`block rounded-xl border shadow-xs transition-all hover:shadow-md hover:-translate-y-0.5 group ${
        isLive
          ? "border-red-300 bg-red-50/60 ring-1 ring-red-300/40"
          : isBye
          ? "border-indigo-200 bg-indigo-50/30"
          : isWalkover
          ? "border-amber-200 bg-amber-50/30"
          : isDone
          ? "border-emerald-200 bg-emerald-50/30"
          : "border-slate-200 bg-white"
      }`}
    >
      {/* Stage label row */}
      <div
        className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-t-xl ${
          isFinal
            ? "bg-blue-600/10 border-b border-blue-200"
            : is3rd
            ? "bg-amber-500/10 border-b border-amber-200"
            : isBye
            ? "bg-indigo-500/10 border-b border-indigo-200"
            : "bg-slate-50 border-b border-slate-100"
        }`}
      >
        <span
          className={`text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${stageBadgeClass}`}
        >
          {match.stage_label}
        </span>
        <StatusBadge status={match.status} isBye={isBye} isWalkover={isWalkover} />
      </div>

      {/* Teams */}
      <div className="px-3 py-2.5 space-y-1.5">
        {/* Team A */}
        <div
          className={`flex items-center justify-between gap-2 ${
            teamAWon ? "opacity-100" : isDone && !teamAWon ? "opacity-45" : ""
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
              style={{ backgroundColor: teamA?.badge_color || "#cbd5e1" }}
            />
            <span
              className={`text-sm truncate ${
                !teamA && isBye
                  ? "italic font-semibold text-indigo-500"
                  : teamAWon
                  ? "font-extrabold text-[#0F172A]"
                  : "font-semibold text-[#334155]"
              }`}
            >
              {teamALabel}
            </span>
            {teamAWon && (
              <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
            )}
          </div>
          <span
            className={`font-mono text-sm tabular-nums shrink-0 ${
              teamAWon ? "font-extrabold text-[#0F172A]" : "font-medium text-slate-500"
            }`}
          >
            {match.team_a_score !== null ? match.team_a_score : "—"}
          </span>
        </div>

        {/* VS divider */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 h-px bg-slate-100" />
          <span className="text-[9px] font-bold text-slate-400 uppercase">vs</span>
          <div className="flex-1 h-px bg-slate-100" />
        </div>

        {/* Team B */}
        <div
          className={`flex items-center justify-between gap-2 ${
            teamBWon ? "opacity-100" : isDone && !teamBWon ? "opacity-45" : ""
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
              style={{ backgroundColor: teamB?.badge_color || "#cbd5e1" }}
            />
            <span
              className={`text-sm truncate ${
                !teamB && isBye
                  ? "italic font-semibold text-indigo-500"
                  : teamBWon
                  ? "font-extrabold text-[#0F172A]"
                  : "font-semibold text-[#334155]"
              }`}
            >
              {teamBLabel}
            </span>
            {teamBWon && (
              <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
            )}
          </div>
          <span
            className={`font-mono text-sm tabular-nums shrink-0 ${
              teamBWon ? "font-extrabold text-[#0F172A]" : "font-medium text-slate-500"
            }`}
          >
            {match.team_b_score !== null ? match.team_b_score : "—"}
          </span>
        </div>
      </div>

      {/* Result / BYE / Walkover note */}
      {(match.result_note || isBye || isWalkover) && isDone && (
        <div
          className={`px-3 pb-2 text-[10px] italic truncate ${
            isBye ? "text-indigo-700 font-semibold" : isWalkover ? "text-amber-800 font-semibold" : "text-slate-500"
          }`}
        >
          {match.result_note ||
            (isBye
              ? `${winnerCode || "Team"} auto-advanced (BYE)`
              : `${winnerCode || "Team"} won by Walkover (W/O)`)}
        </div>
      )}

      {/* Scheduled time */}
      {!isDone && match.scheduled_at && (
        <div className="px-3 pb-2 text-[10px] text-slate-400 font-mono flex items-center gap-1">
          <Clock className="w-2.5 h-2.5" />
          {new Date(match.scheduled_at).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      )}

      {/* Hover arrow */}
      <div className="px-3 pb-2 flex justify-end">
        <ChevronRight className="w-3 h-3 text-slate-300 group-hover:text-slate-500 transition-colors" />
      </div>
    </Link>
  );
}

// ─── Round Column ─────────────────────────────────────────────────────────────

function RoundColumn({
  stageLabel,
  matches,
  isSeparate,
}: {
  stageLabel: string;
  matches: BracketMatch[];
  isSeparate: boolean; // for 3rd position match
}) {
  const isFinal = isFinalStage(stageLabel);
  const is3rd = isThirdPositionStage(stageLabel);

  return (
    <div
      className={`flex flex-col gap-3 min-w-[172px] max-w-[200px] ${
        isSeparate ? "opacity-90" : ""
      }`}
    >
      {/* Round header */}
      <div
        className={`text-center px-2 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider ${
          isFinal
            ? "bg-blue-600 text-white"
            : is3rd
            ? "bg-amber-500 text-white"
            : "bg-[#1E3A8A] text-white"
        }`}
      >
        {stageLabel}
      </div>

      {/* Match cards */}
      <div className="flex flex-col gap-3 justify-center flex-1">
        {matches.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>
    </div>
  );
}

// ─── Podium Banner ────────────────────────────────────────────────────────────

function PodiumBanner({ podium }: { podium: PodiumEntry[] }) {
  if (podium.length === 0) return null;

  const gold = podium.find((p) => p.position === 1);
  const silver = podium.find((p) => p.position === 2);
  const bronze = podium.find((p) => p.position === 3);

  const cards = [
    { entry: gold, emoji: "🥇", label: "Gold", pts: 10, cls: "bg-amber-50 border-amber-300 ring-2 ring-amber-300/30" },
    { entry: silver, emoji: "🥈", label: "Silver", pts: 8, cls: "bg-slate-50 border-slate-300" },
    { entry: bronze, emoji: "🥉", label: "Bronze", pts: 5, cls: "bg-orange-50 border-orange-200" },
  ].filter((c) => c.entry);

  if (cards.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
        <Trophy className="w-4 h-4 text-amber-600" />
        Championship Podium
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {cards.map(({ entry, emoji, label, pts, cls }) =>
          entry ? (
            <div
              key={entry.position}
              className={`rounded-lg border p-4 flex flex-col gap-1.5 ${cls}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-lg">{emoji}</span>
                <span className="text-xs font-mono font-bold text-[#1E3A8A]">+{pts} pts</span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: entry.badge_color }}
                />
                <span className="font-extrabold text-sm text-[#0F172A]">
                  {entry.department_code}
                </span>
              </div>
              <div className="text-xs text-slate-500 truncate">{entry.department_name}</div>
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                {label} Medal
              </div>
            </div>
          ) : null
        )}
      </div>
    </div>
  );
}

// ─── Main KnockoutBracket Component ──────────────────────────────────────────

export function KnockoutBracket({ sportId, sportName, bracketGender }: KnockoutBracketProps) {
  const [matches, setMatches] = useState<BracketMatch[]>([]);
  const [podium, setPodium] = useState<PodiumEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (!hasSupabaseUrl) {
      setIsLoading(false);
      return;
    }

    try {
      // Fetch bracket matches
      const { data: matchData } = await supabase
        .from("matches")
        .select(
          `id, stage_label, status, team_a_id, team_b_id, team_a_score, team_b_score, winner_id, scheduled_at, result_note, match_state,
           team_a:departments!matches_team_a_id_fkey(short_code, name, badge_color),
           team_b:departments!matches_team_b_id_fkey(short_code, name, badge_color),
           winner:departments!matches_winner_id_fkey(short_code)`
        )
        .eq("sport_id", sportId)
        .eq("bracket_gender", bracketGender)
        .order("scheduled_at", { ascending: true });

      setMatches((matchData as unknown as BracketMatch[]) || []);

      // Fetch podium results
      const { data: podiumData } = await supabase
        .from("podium_results")
        .select(
          `position, awarded_pts, athlete_name,
           department:departments(short_code, name, badge_color)`
        )
        .or(`sport_id.eq.${sportId},sport_id.eq.${sportName.toLowerCase()}`)
        .eq("bracket_gender", bracketGender)
        .order("position", { ascending: true });

      if (podiumData && podiumData.length > 0) {
        const mapped: PodiumEntry[] = (podiumData as any[]).map((d) => ({
          position: d.position as 1 | 2 | 3,
          medal: d.position === 1 ? "Gold" : d.position === 2 ? "Silver" : "Bronze",
          pts: d.awarded_pts || (d.position === 1 ? 10 : d.position === 2 ? 8 : 5),
          department_code: d.department?.short_code || "AITM",
          department_name: d.department?.name || "Department",
          badge_color: d.department?.badge_color || "#1E3A8A",
        }));
        setPodium(mapped);
      } else {
        setPodium([]);
      }
    } catch {
      // silent fail — empty state shown
    } finally {
      setIsLoading(false);
    }
  }, [sportId, sportName, bracketGender]);

  useEffect(() => {
    setIsLoading(true);
    fetchData();

    let channel: ReturnType<typeof supabase.channel> | null = null;

    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (hasSupabaseUrl) {
        channel = supabase
          .channel(`knockout-bracket-${sportId}-${bracketGender}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "matches" },
            () => fetchData()
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "podium_results" },
            () => fetchData()
          )
          .subscribe();
      }
    } catch {}

    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, [sportId, bracketGender, fetchData]);

  // ── Group matches by stage ───────────────────────────────────────────────

  // Separate 3rd position matches from main bracket flow
  const mainMatches = matches.filter((m) => !isThirdPositionStage(m.stage_label));
  const thirdPosMatches = matches.filter((m) => isThirdPositionStage(m.stage_label));

  // Group main matches by stage, sorted by canonical order
  const mainStageGroups = Array.from(
    mainMatches.reduce((acc, m) => {
      const key = m.stage_label || "Round 1 (Knockout)";
      if (!acc.has(key)) acc.set(key, []);
      acc.get(key)!.push(m);
      return acc;
    }, new Map<string, BracketMatch[]>())
  ).sort(([a], [b]) => stageIndex(a) - stageIndex(b));

  const hasAnyMatches = matches.length > 0;

  // ── Loading ──────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin" />
        <span className="text-sm font-medium">Loading bracket…</span>
      </div>
    );
  }

  // ── Empty state ──────────────────────────────────────────────────────────

  if (!hasAnyMatches) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-[#CBD5E1] p-12 text-center space-y-3">
        <Swords className="w-10 h-10 text-slate-300 mx-auto" />
        <div className="font-bold text-[#0F172A]">Bracket Not Scheduled Yet</div>
        <p className="text-xs text-[#475569] max-w-sm mx-auto">
          Knockout fixtures for <strong>{sportName}</strong> (
          {bracketGender === "boys" ? "Boys" : "Girls"}) have not been added yet. Check back after
          Super Admin schedules the matches.
        </p>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F8FAFC] border border-[#E2E8F0] text-[#1E3A8A] mt-2">
          <Zap className="w-3 h-3" />
          Live updates enabled — bracket appears automatically
        </div>
      </div>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Podium banner (shown when finals are complete) */}
      {podium.length > 0 && <PodiumBanner podium={podium} />}

      {/* Header */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A] mb-0.5">
              <Swords className="w-3.5 h-3.5" />
              Pure Knockout Format • {bracketGender === "boys" ? "Boys" : "Girls"} Bracket
            </div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              {sportName} — Knockout Bracket Tree
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Winners advance to the next round. Click any match card to view the full scorecard.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <span className="text-[10px] font-semibold px-2 py-1 rounded bg-amber-100 text-amber-800 border border-amber-200">
              🥇 Gold = 10 pts
            </span>
            <span className="text-[10px] font-semibold px-2 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
              🥈 Silver = 8 pts
            </span>
            <span className="text-[10px] font-semibold px-2 py-1 rounded bg-orange-100 text-orange-800 border border-orange-200">
              🥉 Bronze = 5 pts
            </span>
          </div>
        </div>
      </div>

      {/* Bracket Tree — horizontal scroll on desktop, stacked on mobile */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs overflow-x-auto">
        <div className="flex flex-col gap-8">
          {/* Main bracket rounds */}
          {mainStageGroups.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                Main Bracket
              </div>
              {/* On mobile: stacked, on desktop: side-by-side horizontal flow */}
              <div className="flex flex-col gap-6 md:flex-row md:gap-4 md:items-start md:overflow-x-auto md:pb-2">
                {mainStageGroups.map(([stageLabel, stageMatches], idx) => (
                  <React.Fragment key={stageLabel}>
                    <RoundColumn
                      stageLabel={stageLabel}
                      matches={stageMatches}
                      isSeparate={false}
                    />
                    {/* Connector arrow between rounds (desktop only) */}
                    {idx < mainStageGroups.length - 1 && (
                      <div className="hidden md:flex items-center self-center pt-8 shrink-0">
                        <ChevronRight className="w-5 h-5 text-slate-300" />
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* 3rd Position Match — separate branch */}
          {thirdPosMatches.length > 0 && (
            <div className="border-t border-dashed border-amber-200 pt-5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 mb-3 flex items-center gap-1.5">
                <Medal className="w-3.5 h-3.5" />
                3rd Position Match (Bronze)
              </div>
              <div className="flex flex-col gap-3 md:flex-row md:gap-4">
                {thirdPosMatches.map((m) => (
                  <div key={m.id} className="md:max-w-[220px]">
                    <MatchCard match={m} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live indicator note */}
      <div className="flex items-center justify-end gap-1.5 text-[10px] text-slate-400">
        <Zap className="w-3 h-3 text-emerald-500" />
        Bracket updates live via Supabase Realtime
      </div>
    </div>
  );
}
