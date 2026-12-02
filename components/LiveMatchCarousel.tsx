"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Radio,
  Clock,
  MapPin,
  ChevronRight,
  ChevronLeft,
  Flame,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Trophy,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { isFinalStage, isThirdPositionStage } from "@/lib/constants/sports";
import {
  getMatchSummaryDetail,
  isMissingMatchColumnError,
  normalizeSportKey,
  parseCricketState,
  parseKabaddiState,
  parseFootballState,
  computeCricketMatchOutcome,
  computeFootballShootoutStatus,
  computeUniversalWinProbability,
  computeCRR,
  getKabaddiLiveClock,
  formatOvers,
  getCricketActiveInnings,
  getCurrentOverEvents,
  formatPlayerTagName,
} from "@/lib/scoring/sportState";

export interface CarouselMatch {
  id: string;
  status: "live" | "scheduled" | "completed";
  sport_name: string;
  bracket_gender: "boys" | "girls";
  stage_label: string;
  team_a_code: string;
  team_a_name: string;
  team_a_color: string;
  team_a_score: string | number | null;
  team_b_code: string;
  team_b_name: string;
  team_b_color: string;
  team_b_score: string | number | null;
  venue: string;
  scheduled_time: string;
  winner_code?: string | null;
  result_note?: string | null;
  total_overs?: number | null;
  match_state?: unknown;
  current_detail?: string;
}

// Clean baseline: Zero pre-feeded fake matches or scores
const FALLBACK_MATCHES: CarouselMatch[] = [];

export function LiveMatchCarousel() {
  const [matches, setMatches] = useState<CarouselMatch[]>(FALLBACK_MATCHES);
  const [viewFilter, setViewFilter] = useState<"live" | "completed">("live");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasUserSelectedFilterRef = useRef(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hasRunningClock = matches.some((m) => {
      if (m.status !== "live" || normalizeSportKey(m.sport_name) !== "kabaddi") return false;
      const k = parseKabaddiState(m.match_state, m.team_a_score, m.team_b_score);
      return k.halfTimerRunning || k.raidTimerRunning;
    });
    if (!hasRunningClock) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [matches]);

  const fetchMatches = async () => {
    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (!hasSupabaseUrl) {
        setMatches(FALLBACK_MATCHES);
        return;
      }

      // Fetch live, scheduled, and recently completed matches
      let { data, error } = await (supabase as any)
        .from("matches")
        .select(`
          id,
          status,
          bracket_gender,
          stage_label,
          team_a_score,
          team_b_score,
          result_note,
          venue,
          scheduled_at,
          total_overs,
          match_state,
          sport:sports(name),
          team_a:departments!matches_team_a_id_fkey(short_code, name, badge_color),
          team_b:departments!matches_team_b_id_fkey(short_code, name, badge_color),
          winner:departments!matches_winner_id_fkey(short_code)
        `)
        .in("status", ["live", "scheduled", "completed"])
        .order("scheduled_at", { ascending: false })
        .limit(40);

      if (error && isMissingMatchColumnError(error)) {
        const fallbackRes = await (supabase as any)
          .from("matches")
          .select(`
            id,
            status,
            bracket_gender,
            stage_label,
            team_a_score,
            team_b_score,
            result_note,
            venue,
            scheduled_at,
            sport:sports(name),
            team_a:departments!matches_team_a_id_fkey(short_code, name, badge_color),
            team_b:departments!matches_team_b_id_fkey(short_code, name, badge_color),
            winner:departments!matches_winner_id_fkey(short_code)
          `)
          .in("status", ["live", "scheduled", "completed"])
          .order("scheduled_at", { ascending: false })
          .limit(40);
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (error) {
        console.error("LiveMatchCarousel failed to fetch matches:", error);
        setMatches(FALLBACK_MATCHES);
        return;
      }

      if (data && data.length > 0) {
        const formatted: CarouselMatch[] = data
          .map((m: any) => {
            const sportName = m.sport?.name || "Sport";
            return {
              id: m.id,
              status: m.status,
              sport_name: sportName,
              bracket_gender: m.bracket_gender || "boys",
              stage_label: m.stage_label || "Round 1 (Knockout)",
              team_a_code: m.team_a?.short_code || "TBD",
              team_a_name: m.team_a?.name || "Team A",
              team_a_color: m.team_a?.badge_color || "#1E3A8A",
              team_a_score: m.team_a_score ?? (m.status === "live" ? "0" : "-"),
              team_b_code: m.team_b?.short_code || "TBD",
              team_b_name: m.team_b?.name || "Team B",
              team_b_color: m.team_b?.badge_color || "#DC2626",
              team_b_score: m.team_b_score ?? (m.status === "live" ? "0" : "-"),
              venue: m.venue || "AITM Campus Ground",
              scheduled_time: m.scheduled_at
                ? new Date(m.scheduled_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "TBD",
              winner_code: m.winner?.short_code || null,
              result_note: m.result_note || null,
              total_overs: m.total_overs ?? m.match_state?.totalOvers ?? null,
              match_state: m.match_state || null,
              current_detail: getMatchSummaryDetail(
                sportName,
                m.match_state,
                m.team_a_score,
                m.team_b_score,
                m.total_overs,
                m.status
              ),
              _sortTs: m.scheduled_at ? new Date(m.scheduled_at).getTime() : 0,
            };
          })
          .sort((a: any, b: any) => {
            const rank = (s: string) => (s === "live" ? 0 : s === "scheduled" ? 1 : 2);
            const rankA = rank(a.status);
            const rankB = rank(b.status);
            if (rankA !== rankB) return rankA - rankB;
            return a.status === "completed" ? b._sortTs - a._sortTs : a._sortTs - b._sortTs;
          });
        setMatches(formatted);
        if (!hasUserSelectedFilterRef.current) {
          const hasActive = formatted.some((m) => m.status === "live" || m.status === "scheduled");
          const hasCompleted = formatted.some((m) => m.status === "completed");
          if (!hasActive && hasCompleted) {
            setViewFilter("completed");
          }
        }
      } else {
        setMatches(FALLBACK_MATCHES);
      }
    } catch (err) {
      console.error("LiveMatchCarousel unexpected error:", err);
      setMatches(FALLBACK_MATCHES);
    }
  };

  useEffect(() => {
    fetchMatches();

    const applyPatch = (patch: any) => {
      if (!patch?.id) return;
      setMatches((prev) =>
        prev.map((m) => {
          if (m.id !== patch.id) return m;
          const nextStatus = patch.status ?? m.status;
          const nextState = patch.match_state !== undefined ? patch.match_state : m.match_state;
          const nextAScore =
            patch.team_a_score !== undefined ? patch.team_a_score : m.team_a_score;
          const nextBScore =
            patch.team_b_score !== undefined ? patch.team_b_score : m.team_b_score;
          return {
            ...m,
            status: nextStatus,
            team_a_score: nextAScore ?? (nextStatus === "live" ? "0" : "-"),
            team_b_score: nextBScore ?? (nextStatus === "live" ? "0" : "-"),
            match_state: nextState,
            result_note: patch.result_note !== undefined ? patch.result_note : m.result_note,
            winner_code: patch.winner_code !== undefined ? patch.winner_code : m.winner_code,
            current_detail: getMatchSummaryDetail(
              m.sport_name,
              nextState,
              nextAScore,
              nextBScore,
              m.total_overs,
              nextStatus
            ),
          };
        })
      );
    };

    // Subscribe to Supabase Realtime changes on matches table
    let channel: any = null;
    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (hasSupabaseUrl) {
        channel = supabase
          .channel("matches-live-carousel")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "matches" },
            (payload: any) => {
              if (payload?.new?.id) {
                applyPatch(payload.new);
              }
              fetchMatches();
            }
          )
          .subscribe();
      }
    } catch {
      // Ignore websocket errors if offline
    }

    // Same-browser cross-tab BroadcastChannel + custom event listener
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel("ashoka-matches-live");
        bc.onmessage = (ev) => applyPatch(ev.data);
      }
    } catch {}

    const handleCustomPatch = (ev: Event) => {
      const custom = ev as CustomEvent;
      if (custom.detail) applyPatch(custom.detail);
    };
    const handleStoragePatch = (ev: StorageEvent) => {
      if (ev.key === "ashoka_live_match_patches_v1" && ev.newValue) {
        try {
          const map = JSON.parse(ev.newValue);
          Object.values(map).forEach((p: any) => applyPatch(p));
        } catch {}
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("ashoka-match-updated", handleCustomPatch);
      window.addEventListener("storage", handleStoragePatch);
    }

    // 5s visible-tab fallback polling so spectators stay synced even if WebSockets drop
    const pollInterval = setInterval(() => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        (typeof navigator === "undefined" || navigator.onLine)
      ) {
        fetchMatches();
      }
    }, 5000);

    return () => {
      clearInterval(pollInterval);
      if (typeof window !== "undefined") {
        window.removeEventListener("ashoka-match-updated", handleCustomPatch);
        window.removeEventListener("storage", handleStoragePatch);
      }
      if (bc) {
        try {
          bc.close();
        } catch {}
      }
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, []);

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const offset = direction === "left" ? -340 : 340;
      scrollContainerRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  const liveMatches = matches.filter((m) => m.status === "live" || m.status === "scheduled");
  const completedMatches = matches.filter((m) => m.status === "completed");
  const liveCount = matches.filter((m) => m.status === "live").length;
  const visibleMatches =
    viewFilter === "completed" ? completedMatches.slice(0, 12) : liveMatches.slice(0, 12);

  return (
    <section className="space-y-4 w-full max-w-full overflow-hidden">
      {/* Header bar with controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] animate-pulse"></span>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0F172A] tracking-tight">
              Match Center & Live Scores
            </h2>
          </div>
          {liveCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold uppercase bg-[#DC2626]/10 text-[#DC2626] border border-[#DC2626]/20">
              {liveCount} Live
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Live / Completed Toggle */}
          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-[#E2E8F0] text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                hasUserSelectedFilterRef.current = true;
                setViewFilter("live");
              }}
              className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                viewFilter === "live"
                  ? "bg-white text-[#0F172A] shadow-2xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Live ({liveMatches.length})
            </button>
            <button
              type="button"
              onClick={() => {
                hasUserSelectedFilterRef.current = true;
                setViewFilter("completed");
              }}
              className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                viewFilter === "completed"
                  ? "bg-white text-[#0F172A] shadow-2xs"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Completed ({completedMatches.length})
            </button>
          </div>

          {/* Carousel Scroll Controls (visible only when multiple matches exist) */}
          {visibleMatches.length > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => scroll("left")}
                className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-slate-600 hover:text-[#0F172A] hover:bg-slate-50 transition-colors shadow-xs"
                aria-label="Scroll left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => scroll("right")}
                className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-slate-600 hover:text-[#0F172A] hover:bg-slate-50 transition-colors shadow-xs"
                aria-label="Scroll right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Carousel Track (or full-width card when 1 match) or Clean Empty State */}
      {visibleMatches.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-7 text-center space-y-2 shadow-xs">
          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Radio className="w-5 h-5 text-slate-400" />
          </div>
          <h3 className="text-sm font-bold text-[#0F172A]">
            {viewFilter === "completed"
              ? "No Completed Matches Yet"
              : "No Live or Upcoming Matches"}
          </h3>
          <div className="pt-2 flex items-center justify-center gap-2">
            {viewFilter === "live" && completedMatches.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  hasUserSelectedFilterRef.current = true;
                  setViewFilter("completed");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors"
              >
                <span>View {completedMatches.length} Completed</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <Link
              href="/fixtures"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#1E3A8A]/10 text-[#1E3A8A] hover:bg-[#1E3A8A] hover:text-white transition-colors"
            >
              <span>View Fixtures</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className={
            visibleMatches.length === 1
              ? "w-full max-w-full"
              : visibleMatches.length === 2
              ? "w-full max-w-full flex items-stretch gap-3 sm:gap-4 overflow-x-auto pb-2 scroll-smooth no-scrollbar touch-pan-x snap-x snap-mandatory md:grid md:grid-cols-2 md:overflow-visible md:pb-0"
              : "w-full max-w-full flex items-stretch gap-3 sm:gap-4 overflow-x-auto pb-2 scroll-smooth no-scrollbar touch-pan-x snap-x snap-mandatory"
          }
          style={visibleMatches.length === 1 ? undefined : { scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
        {visibleMatches.map((match) => {
          const isLive = match.status === "live";
          const isCompleted = match.status === "completed";
          const isBoys = match.bracket_gender === "boys";

          return (
            <div
              key={match.id}
              className={`${
                visibleMatches.length === 1
                  ? "w-full max-w-full"
                  : visibleMatches.length === 2
                  ? "w-full min-w-full sm:min-w-0 sm:w-[340px] md:w-full shrink-0 snap-start"
                  : "w-full min-w-full sm:min-w-0 sm:w-[340px] shrink-0 snap-start"
              } bg-white border rounded-xl p-4 sm:p-5 shadow-xs h-full flex flex-col justify-between transition-all hover:shadow-md ${
                isLive
                  ? "border-[#DC2626]/40 ring-1 ring-[#DC2626]/20"
                  : isCompleted
                  ? "border-emerald-200"
                  : "border-[#E2E8F0] hover:border-slate-300"
              }`}
            >
              {/* Card Top & Body */}
              <div className="flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/* Status Pill */}
                    {isLive ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-[#DC2626] text-white shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping mr-1"></span>
                        LIVE
                      </span>
                    ) : isCompleted ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-700" />
                        COMPLETED
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                        <Clock className="w-3 h-3 mr-1 text-slate-500" />
                        UPCOMING
                      </span>
                    )}

                    {/* Gender Badge */}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                        isBoys
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {isBoys ? "Boys" : "Girls"}
                    </span>
                  </div>

                  {/* Sport & Stage */}
                  <span
                    className={`text-[11px] font-semibold truncate ${
                      isThirdPositionStage(match.stage_label)
                        ? "text-amber-700 font-bold"
                        : isFinalStage(match.stage_label)
                        ? "text-[#1E3A8A] font-bold"
                        : "text-[#475569]"
                    }`}
                  >
                    {match.sport_name} • {match.stage_label}
                  </span>
                </div>

                {/* Score Area: Team A vs Team B */}
                {(() => {
                  const isCricketCard = normalizeSportKey(match.sport_name) === "cricket";
                  const cParsed = isCricketCard
                    ? parseCricketState(
                        match.match_state,
                        match.team_a_score,
                        match.team_b_score,
                        match.total_overs
                      )
                    : null;
                  const inn2Empty =
                    cParsed &&
                    cParsed.innings2.legalBalls === 0 &&
                    cParsed.innings2.runs === 0 &&
                    cParsed.innings2.wickets === 0;
                  const teamAYetToBat =
                    Boolean(isLive && inn2Empty && cParsed?.innings2.battingTeam === "A");
                  const teamBYetToBat =
                    Boolean(isLive && inn2Empty && cParsed?.innings2.battingTeam === "B");

                  return (
                    <div className="py-4 space-y-3">
                      {/* Team A */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-6 rounded-full shrink-0 shadow-xs"
                            style={{ backgroundColor: match.team_a_color }}
                          ></span>
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm text-[#0F172A] truncate">
                              {match.team_a_code}
                            </div>
                            <div className="text-[11px] text-[#475569] truncate max-w-[130px]">
                              {match.team_a_name}
                            </div>
                          </div>
                        </div>
                        <div
                          className={`font-mono tabular-nums ${
                            teamAYetToBat
                              ? "text-xs font-bold text-slate-500"
                              : `text-lg font-bold ${
                                  isLive || isCompleted ? "text-[#0F172A]" : "text-slate-400"
                                }`
                          }`}
                        >
                          {teamAYetToBat ? "Yet to bat" : match.team_a_score ?? "-"}
                        </div>
                      </div>

                      {/* Team B */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-6 rounded-full shrink-0 shadow-xs"
                            style={{ backgroundColor: match.team_b_color }}
                          ></span>
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm text-[#0F172A] truncate">
                              {match.team_b_code}
                            </div>
                            <div className="text-[11px] text-[#475569] truncate max-w-[130px]">
                              {match.team_b_name}
                            </div>
                          </div>
                        </div>
                        <div
                          className={`font-mono tabular-nums ${
                            teamBYetToBat
                              ? "text-xs font-bold text-slate-500"
                              : `text-lg font-bold ${
                                  isLive || isCompleted ? "text-[#0F172A]" : "text-slate-400"
                                }`
                          }`}
                        >
                          {teamBYetToBat ? "Yet to bat" : match.team_b_score ?? "-"}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Cricket Broadcast Strip (Stacked Batters + Right-Aligned Bowler + Over Strip) */}
                {normalizeSportKey(match.sport_name) === "cricket" && (() => {
                  const cState = parseCricketState(
                    match.match_state,
                    match.team_a_score,
                    match.team_b_score,
                    match.total_overs
                  );
                  const activeInn = getCricketActiveInnings(cState);
                  const striker = activeInn.batters.find((b) => b.id === activeInn.strikerId);
                  const nonStriker = activeInn.batters.find((b) => b.id === activeInn.nonStrikerId);
                  const bowler = activeInn.bowlers.find((bw) => bw.id === activeInn.currentBowlerId);
                  const overBalls = getCurrentOverEvents(activeInn);
                  const outcome = computeCricketMatchOutcome(
                    cState,
                    match.team_a_code,
                    match.team_b_code
                  );
                  const maxBalls = Math.max(6, cState.totalOvers * 6);
                  const ballsRem = Math.max(0, maxBalls - activeInn.legalBalls);
                  const runsNeed =
                    cState.currentInnings === 2 && cState.targetRuns !== null
                      ? Math.max(0, cState.targetRuns - activeInn.runs)
                      : null;
                  const crr = computeCRR(activeInn.runs, Math.min(activeInn.legalBalls, maxBalls));
                  const rrr =
                    runsNeed !== null && ballsRem > 0
                      ? ((runsNeed * 6) / ballsRem).toFixed(2)
                      : null;
                  const chaseBatCode =
                    activeInn.battingTeam === "A" ? match.team_a_code : match.team_b_code;
                  if (!isLive && !striker && !nonStriker && !bowler && overBalls.length === 0 && !outcome.isFinished) {
                    return null;
                  }
                  const strikerLabel = striker
                    ? `${formatPlayerTagName(striker.name || "Batter", striker.isCaptain, striker.isWicketkeeper)}* ${striker.runs}(${striker.balls})`
                    : "—";
                  const nonStrikerLabel = nonStriker
                    ? `${formatPlayerTagName(nonStriker.name || "Batter", nonStriker.isCaptain, nonStriker.isWicketkeeper)} ${nonStriker.runs}(${nonStriker.balls})`
                    : "—";
                  const bowlerLabel = bowler
                    ? `${formatPlayerTagName(bowler.name || "Bowler", bowler.isCaptain, bowler.isWicketkeeper)} ${bowler.wickets}-${bowler.runsConceded} (${formatOvers(bowler.legalBalls)})`
                    : "—";

                  return (
                    <div className="mb-2.5 p-2.5 rounded-lg bg-blue-50/60 border border-blue-200/80 text-[11px] space-y-2">
                      {cState.breakStatus && cState.breakStatus !== "none" && (
                        <div className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                          {cState.breakStatus === "innings_break" ? "Innings Break" : "Drinks Break"}
                        </div>
                      )}

                      {cState.currentInnings === 2 && cState.targetRuns !== null && !outcome.isFinished && (
                        <div className="px-2 py-1 rounded bg-white/80 border border-blue-200 text-[10px] font-bold text-[#1E3A8A] flex items-center justify-between gap-2">
                          <span className="truncate">
                            Target {cState.targetRuns} • {chaseBatCode} need {runsNeed} in {ballsRem}b
                          </span>
                          <span className="font-mono shrink-0">
                            CRR {crr} • RRR {rrr ?? "—"}
                          </span>
                        </div>
                      )}

                      {outcome.isFinished && (
                        <div className="px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-extrabold text-emerald-900 truncate">
                          🏆 {outcome.resultText}
                        </div>
                      )}

                      {/* Stacked Batters (Left) & Active Bowler (Right) */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1 min-w-0 font-bold text-[#0F172A]">
                            <span className="px-1 py-0.5 rounded bg-[#1E3A8A] text-white text-[8px] font-extrabold uppercase tracking-wider shrink-0">
                              Bat*
                            </span>
                            <span className="truncate font-mono text-[11px]">{strikerLabel}</span>
                          </div>
                          <div className="flex items-center gap-1 min-w-0 font-semibold text-[#475569]">
                            <span className="px-1 py-0.5 rounded bg-slate-200 text-slate-600 text-[8px] font-bold uppercase tracking-wider shrink-0">
                              Bat
                            </span>
                            <span className="truncate font-mono text-[11px]">{nonStrikerLabel}</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0 max-w-[46%]">
                          <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500">
                            Bowler
                          </div>
                          <div className="truncate font-mono text-[10px] font-bold text-[#1E3A8A]">
                            {bowlerLabel}
                          </div>
                        </div>
                      </div>

                      {/* Current Over Ball Strip */}
                      {overBalls.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap pt-1 border-t border-blue-200/60">
                          <span className="text-[10px] font-bold text-slate-500">Ov:</span>
                          {overBalls.map((ev) => (
                            <span
                              key={ev.id}
                              className={`inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded font-mono text-[9px] font-extrabold ${
                                ev.isWicket
                                  ? "bg-red-600 text-white"
                                  : ev.label === "4"
                                  ? "bg-blue-600 text-white"
                                  : ev.label === "6"
                                  ? "bg-purple-600 text-white"
                                  : "bg-white text-slate-700 border border-slate-300"
                              }`}
                            >
                              {ev.label === "0" ? "•" : ev.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Kabaddi Mini-Scorecard (Half Clock, Raid Timer, Mat Count & Raiding Side) */}
                {normalizeSportKey(match.sport_name) === "kabaddi" && isLive && (() => {
                  const kb = parseKabaddiState(match.match_state, match.team_a_score, match.team_b_score);
                  const clock = getKabaddiLiveClock(kb, nowMs);
                  const raidingCode = kb.raidingTeam === "A" ? match.team_a_code : match.team_b_code;
                  return (
                    <div className="mb-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#0F172A]">
                          Half {kb.currentHalf} •{" "}
                          <span className="font-mono text-[#1E3A8A]">{clock.halfClockDisplay}</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-extrabold ${
                            clock.raidRemainingSeconds <= 5 && kb.raidTimerRunning
                              ? "bg-red-600 text-white"
                              : "bg-amber-100 text-amber-900 border border-amber-200"
                          }`}
                        >
                          Raid: {clock.raidClockDisplay}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-semibold text-[#475569]">
                        <span>
                          Raiding: <strong className="text-[#0F172A]">{raidingCode}</strong>
                        </span>
                        <span className="font-mono">
                          Mat: {match.team_a_code} {kb.teamAOnMat}/7 • {match.team_b_code} {kb.teamBOnMat}/7
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Football Mini-Scorecard (Break, Goal Scorers & Penalty Shootout) */}
                {normalizeSportKey(match.sport_name) === "football" && (() => {
                  const fb = parseFootballState(match.match_state, match.team_a_score, match.team_b_score);
                  const hasPenalties = fb.penaltyActive || fb.penaltyKicks.length > 0;
                  if (fb.goals.length === 0 && !hasPenalties && !fb.breakActive) return null;
                  const shootout = hasPenalties
                    ? computeFootballShootoutStatus(fb, match.team_a_code, match.team_b_code)
                    : null;
                  const goalsA = fb.goals.filter((g) => g.team === "A");
                  const goalsB = fb.goals.filter((g) => g.team === "B");
                  return (
                    <div className="mb-2.5 p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200/80 text-[11px] space-y-1.5">
                      {fb.breakActive && (
                        <div className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                          {fb.breakLabel || "Half-Time Break"}
                        </div>
                      )}
                      {hasPenalties && (
                        <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold text-amber-800 bg-amber-100/80 px-2 py-1 rounded border border-amber-200">
                          <span>{shootout?.winnerCode ? `${shootout.winnerCode} WON ON PENS` : "PENALTY SHOOTOUT"}</span>
                          <span className="font-mono">
                            {match.team_a_code} {fb.teamAPenalties} – {fb.teamBPenalties} {match.team_b_code}
                          </span>
                        </div>
                      )}
                      {fb.goals.length > 0 && (
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <div className="space-y-0.5 truncate">
                            {goalsA.map((g) => (
                              <div key={g.id} className="truncate font-semibold text-[#0F172A]">
                                ⚽ {g.playerName} {g.minute ? `${g.minute}'` : `H${g.half}`}
                              </div>
                            ))}
                          </div>
                          <div className="space-y-0.5 text-right truncate">
                            {goalsB.map((g) => (
                              <div key={g.id} className="truncate font-semibold text-[#0F172A]">
                                {g.playerName} {g.minute ? `${g.minute}'` : `H${g.half}`} ⚽
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Universal Live Win Probability (All Sports) */}
                {isLive && (() => {
                  const winProb = computeUniversalWinProbability(
                    match.sport_name,
                    match.match_state,
                    match.team_a_code,
                    match.team_b_code,
                    match.team_a_score,
                    match.team_b_score,
                    match.total_overs
                  );
                  if (!winProb) return null;
                  return (
                    <div className="mb-2.5 px-2.5 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                      <div className="flex items-center justify-between text-[9px] font-extrabold uppercase tracking-wider text-[#475569]">
                        <span className="text-[#0F172A]">
                          {match.team_a_code} {winProb.teamAProb}%
                        </span>
                        <span className="text-[#1E3A8A]">WIN PROB</span>
                        <span className="text-[#0F172A]">
                          {match.team_b_code} {winProb.teamBProb}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden flex">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${winProb.teamAProb}%`,
                            backgroundColor: match.team_a_color || "#1E3A8A",
                          }}
                        />
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${winProb.teamBProb}%`,
                            backgroundColor: match.team_b_color || "#DC2626",
                          }}
                        />
                      </div>
                    </div>
                  );
                })()}

                <div className="mt-auto p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#475569] space-y-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" />
                    <span className="truncate">{match.venue}</span>
                  </div>
                  {isCompleted && (match.result_note || match.winner_code) ? (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 pt-0.5 truncate">
                      <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">
                        {match.result_note || `Winner: ${match.winner_code}`}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium pt-0.5">
                      {isLive ? (
                        <span className="inline-flex items-center gap-1 text-[#DC2626] font-extrabold uppercase tracking-wider">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-pulse" />
                          LIVE
                        </span>
                      ) : (
                        <span>{match.scheduled_time}</span>
                      )}
                      {(() => {
                        if (normalizeSportKey(match.sport_name) === "kabaddi" && isLive) {
                          const kb = parseKabaddiState(match.match_state, match.team_a_score, match.team_b_score);
                          const raidingCode = kb.raidingTeam === "A" ? match.team_a_code : match.team_b_code;
                          return (
                            <span className="text-[#1E3A8A] font-semibold truncate max-w-[185px]">
                              Half {kb.currentHalf} • Mat {kb.teamAOnMat}-{kb.teamBOnMat} • Raid: {raidingCode}
                            </span>
                          );
                        }
                        return match.current_detail ? (
                          <span className="text-[#1E3A8A] font-semibold truncate max-w-[165px]">
                            {match.current_detail}
                          </span>
                        ) : null;
                      })()}
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer: Match Center Link */}
              <div className="pt-3 mt-3 border-t border-slate-100">
                <Link
                  href={`/matches/${match.id}`}
                  className="w-full py-1.5 px-3 rounded-lg bg-slate-50 hover:bg-[#1E3A8A] hover:text-white border border-[#E2E8F0] hover:border-[#1E3A8A] text-xs font-semibold text-[#0F172A] transition-all flex items-center justify-center gap-1.5 group"
                >
                  <span>
                    {normalizeSportKey(match.sport_name) === "cricket"
                      ? "Full Scorecard & Lineup"
                      : "Match Center & Lineup"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          );
        })}
        </div>
      )}
    </section>
  );
}
