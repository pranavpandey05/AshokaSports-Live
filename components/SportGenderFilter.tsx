"use client";

import React, { useState, useEffect } from "react";
import { Check } from "lucide-react";
import { Sport } from "@/types/database";
import { AITM_SPORTS, isSportEnabledForBracket } from "@/lib/constants/sports";
import { supabase } from "@/lib/supabase/client";

interface SportGenderFilterProps {
  selectedSport: Sport;
  onSelectSport: (sport: Sport) => void;
  selectedBracketGender: "boys" | "girls";
  onSelectBracketGender: (gender: "boys" | "girls") => void;
}

export function SportGenderFilter({
  selectedSport,
  onSelectSport,
  selectedBracketGender,
  onSelectBracketGender,
}: SportGenderFilterProps) {
  const [sports, setSports] = useState<Sport[]>(AITM_SPORTS);
  const [activeCategory, setActiveCategory] = useState<
    "all" | "outdoor" | "indoor" | "track" | "field"
  >("all");

  // Load sports from Supabase and listen for live admin bracket updates
  useEffect(() => {
    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    async function loadSports() {
      try {
        if (hasSupabaseUrl) {
          const { data, error } = await supabase
            .from("sports")
            .select("*")
            .order("category_group", { ascending: true })
            .order("name", { ascending: true });

          if (!error && data && data.length > 0) {
            setSports(data as Sport[]);
          }
        }
      } catch {
        // Fallback to constant
      }
    }

    loadSports();

    let channel: any = null;
    if (hasSupabaseUrl) {
      try {
        channel = supabase
          .channel("sport-filter-sports-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "sports" },
            () => loadSports()
          )
          .subscribe();
      } catch {}
    }

    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, []);

  const bracketSports = sports.filter((s) =>
    isSportEnabledForBracket(s, selectedBracketGender)
  );

  // Keep selectedSport valid for the active bracket and synced with latest Supabase config
  useEffect(() => {
    const enabledInBracket = sports.filter((s) =>
      isSportEnabledForBracket(s, selectedBracketGender)
    );
    const latestMatch = sports.find(
      (s) => s.id === selectedSport.id || s.name.toLowerCase() === selectedSport.name.toLowerCase()
    );
    const activeSport = latestMatch || selectedSport;

    if (!isSportEnabledForBracket(activeSport, selectedBracketGender)) {
      const fallbackPool =
        activeCategory === "all"
          ? enabledInBracket
          : enabledInBracket.filter((s) => s.category_group === activeCategory);
      const nextSport = fallbackPool[0] || enabledInBracket[0] || sports[0];
      if (nextSport && nextSport.id !== selectedSport.id) {
        onSelectSport(nextSport);
      }
      return;
    }

    if (
      latestMatch &&
      (latestMatch.gender_category !== selectedSport.gender_category ||
        latestMatch.format_type !== selectedSport.format_type)
    ) {
      onSelectSport(latestMatch);
    }
  }, [sports, selectedBracketGender, activeCategory, selectedSport, onSelectSport]);

  const categories = [
    { id: "all", label: "All Sports" },
    { id: "outdoor", label: "Outdoor" },
    { id: "indoor", label: "Indoor" },
    { id: "track", label: "Track" },
    { id: "field", label: "Field" },
  ] as const;

  const filteredSports =
    activeCategory === "all"
      ? bracketSports
      : bracketSports.filter((s) => s.category_group === activeCategory);

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-5">
      {/* Top Row: Category Tabs + Interactive Bracket Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeCategory === cat.id
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "bg-[#F8FAFC] text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] border border-[#E2E8F0]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Bracket Selector */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-bold text-[#475569] uppercase tracking-wider hidden sm:inline">
            Tournament Bracket:
          </span>

          <div className="inline-flex p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg shadow-inner">
            <button
              type="button"
              onClick={() => onSelectBracketGender("boys")}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
                selectedBracketGender === "boys"
                  ? "bg-white text-blue-700 shadow-xs border border-blue-200"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <span>Boys Bracket</span>
              {selectedBracketGender === "boys" && <Check className="w-3.5 h-3.5 text-blue-700" />}
            </button>
            <button
              type="button"
              onClick={() => onSelectBracketGender("girls")}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 ${
                selectedBracketGender === "girls"
                  ? "bg-white text-rose-700 shadow-xs border border-rose-200"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <span>Girls Bracket</span>
              {selectedBracketGender === "girls" && <Check className="w-3.5 h-3.5 text-rose-700" />}
            </button>
          </div>
        </div>
      </div>

      {/* Sports Selector Grid / Pills */}
      <div>
        <div className="text-[11px] font-bold text-[#475569] uppercase tracking-wider mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span>
            Select Sport Event ({filteredSports.length} in{" "}
            {selectedBracketGender === "boys" ? "Boys" : "Girls"} Bracket)
          </span>
          <span className="text-[10px] text-slate-400">
            Selected: <strong className="text-[#0F172A]">{selectedSport.name}</strong> (
            {selectedSport.format_type === "podium_heat" ? "Podium Heats" : "Knockout Format"})
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {filteredSports.length === 0 ? (
            <p className="text-xs text-[#475569] py-2">
              No events in this category are configured for the{" "}
              {selectedBracketGender === "boys" ? "Boys" : "Girls"} Bracket yet.
            </p>
          ) : (
            filteredSports.map((sport) => {
              const isSelected = selectedSport.id === sport.id;

              return (
                <button
                  key={sport.id}
                  onClick={() => onSelectSport(sport)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 border ${
                    isSelected
                      ? "bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-xs"
                      : "bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-slate-100 hover:border-slate-300"
                  }`}
                >
                  <span>{sport.name}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
