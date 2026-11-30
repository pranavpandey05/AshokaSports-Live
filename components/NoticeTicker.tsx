"use client";

import React, { useState, useEffect } from "react";
import { Megaphone, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import {
  DEFAULT_OFFICIAL_DIRECTIVES,
  DIRECTIVES_STORAGE_KEY,
  DIRECTIVES_UPDATED_EVENT,
  OfficialDirectiveItem,
} from "@/lib/constants/directives";

export function NoticeTicker() {
  const [notices, setNotices] = useState<OfficialDirectiveItem[]>(DEFAULT_OFFICIAL_DIRECTIVES);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let channel: any = null;

    const loadFromStorage = () => {
      if (typeof window === "undefined") return;
      try {
        const raw = localStorage.getItem(DIRECTIVES_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const active = parsed.filter((d: OfficialDirectiveItem) => d.is_active !== false);
          if (isMounted) {
            setNotices(active);
            setCurrentIndex(0);
          }
        }
      } catch {
        // Keep current state
      }
    };

    const loadFromSupabase = async () => {
      const hasSupabaseUrl =
        !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (!hasSupabaseUrl || (typeof navigator !== "undefined" && !navigator.onLine)) {
        loadFromStorage();
        return;
      }

      try {
        const { data, error } = await (supabase as any)
          .from("announcements")
          .select("id, message, tag, is_active, created_by, created_at")
          .eq("is_active", true)
          .order("created_at", { ascending: false });

        if (!error && Array.isArray(data)) {
          if (isMounted) {
            setNotices(data);
            setCurrentIndex(0);
          }
          return;
        }
      } catch {
        // Fallback to localStorage if table doesn't exist yet
      }

      loadFromStorage();
    };

    loadFromSupabase();

    const handleLocalUpdate = () => loadFromSupabase();
    if (typeof window !== "undefined") {
      window.addEventListener(DIRECTIVES_UPDATED_EVENT, handleLocalUpdate);
      window.addEventListener("storage", handleLocalUpdate);
    }

    try {
      const hasSupabaseUrl =
        !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");
      if (hasSupabaseUrl) {
        channel = supabase
          .channel("home-announcements-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "announcements" },
            () => loadFromSupabase()
          )
          .subscribe();
      }
    } catch {
      // Ignore realtime errors offline
    }

    return () => {
      isMounted = false;
      if (typeof window !== "undefined") {
        window.removeEventListener(DIRECTIVES_UPDATED_EVENT, handleLocalUpdate);
        window.removeEventListener("storage", handleLocalUpdate);
      }
      if (channel) {
        try {
          supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, []);

  useEffect(() => {
    if (isPaused || notices.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % notices.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [isPaused, notices.length]);

  if (notices.length === 0) return null;

  const safeIndex = currentIndex % notices.length;
  const activeNotice = notices[safeIndex];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + notices.length) % notices.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % notices.length);
  };

  return (
    <div
      className="bg-amber-50 border-b border-amber-200 text-slate-900 transition-colors"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
        <div className="flex items-center justify-between gap-3 text-xs">
          {/* Left: Badge & Live Notice text */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-amber-200/70 text-amber-900 shrink-0 border border-amber-300">
              <Megaphone className="w-3.5 h-3.5 text-amber-800 shrink-0" />
              <span className="hidden sm:inline">Official Directive</span>
              <span className="sm:hidden">Notice</span>
            </span>

            <div className="flex items-center gap-2 min-w-0 truncate">
              <span className="font-semibold text-slate-900 truncate">
                {activeNotice.message}
              </span>
              {activeNotice.tag && (
                <span className="hidden md:inline-flex px-1.5 py-0.2 rounded text-[10px] font-medium bg-white/80 border border-amber-200 text-amber-800 shrink-0">
                  {activeNotice.tag}
                </span>
              )}
            </div>
          </div>

          {/* Right: Controls & Ticker dots */}
          {notices.length > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden sm:flex items-center gap-1 mr-2">
                {notices.map((n, idx) => (
                  <button
                    key={n.id}
                    onClick={() => setCurrentIndex(idx)}
                    className={`w-1.5 h-1.5 rounded-full transition-all ${
                      idx === safeIndex ? "w-4 bg-amber-700" : "bg-amber-300 hover:bg-amber-400"
                    }`}
                    aria-label={`Go to notice ${idx + 1}`}
                  />
                ))}
              </div>

              <button
                onClick={handlePrev}
                type="button"
                className="p-1 rounded hover:bg-amber-200/60 text-amber-900 transition-colors"
                aria-label="Previous notice"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNext}
                type="button"
                className="p-1 rounded hover:bg-amber-200/60 text-amber-900 transition-colors"
                aria-label="Next notice"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
