"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Trophy,
  Shield,
  Medal,
  Award,
  ChevronRight,
} from "lucide-react";
import { useDepartment } from "@/context/DepartmentContext";
import { SportGenderFilter } from "@/components/SportGenderFilter";
import { KnockoutBracket } from "@/components/KnockoutBracket";
import { AITM_SPORTS } from "@/lib/constants/sports";
import { Sport } from "@/types/database";
import { supabase } from "@/lib/supabase/client";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PodiumItem {
  position: 1 | 2 | 3;
  medal: "Gold" | "Silver" | "Bronze";
  pts: number;
  athlete_id: string;
  athlete_name: string;
  roll_no: string;
  department_code: string;
  department_name: string;
  badge_color: string;
  performance_mark: string;
}

// ─── Fallbacks ────────────────────────────────────────────────────────────────

const FALLBACK_PODIUM_RESULTS: Record<"boys" | "girls", PodiumItem[]> = {
  boys: [],
  girls: [],
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PointsTablePage() {
  const { selectedDeptCode } = useDepartment();
  const [selectedSport, setSelectedSport] = useState<Sport>(AITM_SPORTS[0]);
  const [selectedBracketGender, setSelectedBracketGender] = useState<"boys" | "girls">("boys");
  const [podiumWinners, setPodiumWinners] = useState<PodiumItem[]>(FALLBACK_PODIUM_RESULTS.boys);
  const [isLoading, setIsLoading] = useState(false);

  // Suppress unused-variable lint: selectedDeptCode used for dept pin in podium view
  void selectedDeptCode;

  // Fetch podium results whenever sport / bracket gender changes
  useEffect(() => {
    async function loadPodium() {
      setIsLoading(true);
      try {
        const hasSupabaseUrl =
          process.env.NEXT_PUBLIC_SUPABASE_URL &&
          process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

        if (hasSupabaseUrl) {
          const { data: podiumData } = await supabase
            .from("podium_results")
            .select(`
              position,
              awarded_pts,
              performance_mark,
              athlete_name,
              player:players(id, full_name, roll_no),
              department:departments(short_code, name, badge_color)
            `)
            .or(
              `sport_id.eq.${selectedSport.id},sport_id.eq.${selectedSport.name.toLowerCase()}`
            )
            .eq("bracket_gender", selectedBracketGender)
            .order("position", { ascending: true });

          if (podiumData && podiumData.length > 0) {
            const mapped: PodiumItem[] = (podiumData as any[]).map((d) => ({
              position: d.position,
              medal: d.position === 1 ? "Gold" : d.position === 2 ? "Silver" : "Bronze",
              pts: d.awarded_pts || (d.position === 1 ? 10 : d.position === 2 ? 8 : 5),
              athlete_id: d.player?.id || "p-podium",
              athlete_name: d.athlete_name || d.player?.full_name || "Athlete",
              roll_no: d.player?.roll_no || "",
              department_code: d.department?.short_code || "AITM",
              department_name: d.department?.name || "Department",
              badge_color: d.department?.badge_color || "#1E3A8A",
              performance_mark: d.performance_mark || "Finalist",
            }));
            setPodiumWinners(mapped);
          } else {
            setPodiumWinners([]);
          }
        } else {
          setPodiumWinners([]);
        }
      } catch {
        setPodiumWinners([]);
      } finally {
        setIsLoading(false);
      }
    }

    loadPodium();

    // Realtime on podium_results and departments
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (hasSupabaseUrl) {
        channel = supabase
          .channel(`points-podium-${selectedSport.id}-${selectedBracketGender}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "podium_results" }, () =>
            loadPodium()
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "departments" }, () =>
            loadPodium()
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
  }, [selectedSport, selectedBracketGender]);

  const isPodiumFormat = selectedSport.format_type === "podium_heat";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Title & Rules Header */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A] mb-1">
            <Trophy className="w-4 h-4" />
            Ashoka Sports Club • Session 2026–27
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            Knockout Brackets &amp; Standings
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1">
            Pure Knockout format • Gender-isolated brackets • Medal tallies updated in real time.
          </p>
        </div>

        <span className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Shield className="w-3.5 h-3.5 text-emerald-600" />
          Official SAC Standings
        </span>
      </div>

      {/* Sport & Gender Bracket Selector */}
      <SportGenderFilter
        selectedSport={selectedSport}
        onSelectSport={setSelectedSport}
        selectedBracketGender={selectedBracketGender}
        onSelectBracketGender={setSelectedBracketGender}
      />

      {/* Main Content */}
      {isPodiumFormat ? (
        /* ── Track & Field / Podium Heat view ── */
        <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1 rounded-md bg-amber-100 text-amber-800">
                  <Award className="w-4 h-4" />
                </span>
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Podium Results • {selectedSport.name} ({selectedBracketGender.toUpperCase()})
                </h2>
              </div>
              <p className="text-xs text-[#475569] mt-0.5">
                Official podium finishes: Gold (10 pts), Silver (8 pts), Bronze (5 pts) awarded toward the Overall Championship.
              </p>
            </div>

            <div className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]">
              Scoring Unit: <span className="font-mono">{selectedSport.scoring_unit}</span>
            </div>
          </div>

          {/* 3-Column Podium Cards */}
          {isLoading ? (
            <div className="py-8 text-center text-sm text-slate-400">Loading podium…</div>
          ) : podiumWinners.length === 0 ? (
            <div className="bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1] p-10 text-center">
              <Medal className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-[#0F172A]">No Podium Results Yet</h3>
              <p className="text-xs text-[#475569] mt-1 max-w-sm mx-auto">
                Official medal positions for {selectedSport.name} (
                {selectedBracketGender === "boys" ? "Boys" : "Girls"}) will appear here once finals
                conclude.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {podiumWinners.map((winner) => {
                const isGold = winner.position === 1;
                const isSilver = winner.position === 2;
                const isBronze = winner.position === 3;

                return (
                  <div
                    key={winner.position}
                    className={`relative rounded-xl border p-6 flex flex-col justify-between transition-all ${
                      isGold
                        ? "bg-amber-50/50 border-amber-300 ring-2 ring-amber-400/20 shadow-sm order-1 md:order-2 md:-translate-y-2"
                        : isSilver
                        ? "bg-slate-50/70 border-slate-300 shadow-xs order-2 md:order-1"
                        : "bg-amber-50/20 border-amber-200 shadow-xs order-3 md:order-3"
                    }`}
                  >
                    {/* Top Badge */}
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide ${
                            isGold
                              ? "bg-amber-500 text-white shadow-xs"
                              : isSilver
                              ? "bg-slate-500 text-white shadow-xs"
                              : "bg-amber-800 text-white shadow-xs"
                          }`}
                        >
                          <Medal className="w-3.5 h-3.5" />
                          {winner.medal} • Position #{winner.position}
                        </span>
                        <span className="font-mono font-bold text-xs text-[#1E3A8A]">
                          +{winner.pts} Pts
                        </span>
                      </div>

                      {/* Athlete Details */}
                      <div className="py-5 space-y-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-xs"
                            style={{ backgroundColor: winner.badge_color }}
                          >
                            {winner.department_code}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/players/${winner.athlete_id}`}
                              className="font-extrabold text-base text-[#0F172A] hover:text-[#1E3A8A] transition-colors truncate block"
                            >
                              {winner.athlete_name}
                            </Link>
                            <div className="text-xs text-[#475569] font-mono mt-0.5">
                              Roll: {winner.roll_no}
                            </div>
                          </div>
                        </div>

                        {/* Performance Mark */}
                        <div className="p-3 rounded-lg bg-white border border-[#E2E8F0] shadow-2xs">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                            Official Mark / Record
                          </div>
                          <div className="text-xl font-extrabold font-mono tabular-nums text-[#0F172A] mt-0.5">
                            {winner.performance_mark}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Bottom: Department Pill */}
                    <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs text-[#475569]">
                      <span className="truncate">{winner.department_name}</span>
                      <Link
                        href={`/players/${winner.athlete_id}`}
                        className="text-[#1E3A8A] font-semibold hover:underline flex items-center shrink-0"
                      >
                        Profile <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* ── Knockout Bracket Tree (all team sports) ── */
        <KnockoutBracket
          sportId={selectedSport.id}
          sportName={selectedSport.name}
          bracketGender={selectedBracketGender}
        />
      )}
    </div>
  );
}
