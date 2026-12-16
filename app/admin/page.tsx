"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Shield,
  Plus,
  Calendar,
  Trophy,
  Award,
  History,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  Save,
  Users,
  Edit,
  Radio,
  UserCheck,
  UserX,
  Check,
  X,
  ChevronRight,
  AlertTriangle,
  Trash2,
  Swords,
  ArrowLeftRight,
  Shuffle,
  Sparkles,
  Megaphone,
  Bell,
  Send,
  Mail,
  Loader2,
} from "lucide-react";
import { AITM_DEPARTMENTS } from "@/lib/constants/departments";
import { AITM_SPORTS, KNOCKOUT_STAGES, isSportEnabledForBracket } from "@/lib/constants/sports";
import {
  MatchNotificationItem,
  createPreMatchNotification,
  fetchMatchNotifications,
  markNotificationRead,
} from "@/lib/notifications/matchNotifications";
import {
  DEFAULT_OFFICIAL_DIRECTIVES,
  DIRECTIVE_TAG_PRESETS,
  DIRECTIVES_STORAGE_KEY,
  DIRECTIVES_UPDATED_EVENT,
  OfficialDirectiveItem,
} from "@/lib/constants/directives";
import { Sport } from "@/types/database";
import { supabase } from "@/lib/supabase/client";
import SupabaseStatusBanner from "@/components/SupabaseStatusBanner";
import {
  CricketMatchState,
  createInitialCricketState,
  createInitialKabaddiState,
  normalizeSportKey,
  parseCricketState,
  isMissingMatchColumnError,
} from "@/lib/scoring/sportState";
import { CricketSquadManager } from "@/components/scorer/CricketSquadManager";
import {
  generateKnockoutDraw,
  buildNextStageMatches,
  propagateMatchProgression,
  deleteFixtureSafely,
} from "@/lib/utils/knockoutBracket";

export interface OfficialRoleItem {
  id: string;
  user_id?: string;
  full_name: string;
  email: string;
  role: "super_admin" | "sports_coordinator" | "admin" | "scorer";
  approval_status: "pending" | "approved" | "rejected";
  department_id: string;
  created_at: string;
  approved_by?: string;
  approved_at?: string;
  notes?: string | null;
}

interface AdminMatchItem {
  id: string;
  sport_id?: string;
  sport_name: string;
  bracket_gender: "boys" | "girls";
  stage_label: string;
  team_a_id?: string | null;
  team_b_id?: string | null;
  team_a_code: string;
  team_b_code: string;
  winner_id?: string | null;
  result_note?: string | null;
  team_a_score?: string | number | null;
  team_b_score?: string | number | null;
  venue: string;
  scheduled_at: string;
  status: "scheduled" | "live" | "completed";
  is_locked: boolean;
  total_overs?: number | null;
  match_state?: any;
}

interface DraftDrawMatch {
  id: string;
  sport_id: string;
  sport_name: string;
  bracket_gender: "boys" | "girls";
  stage_label: string;
  team_a_id: string | null;
  team_b_id: string | null;
  team_a_code: string;
  team_b_code: string;
  winner_id: string | null;
  result_note: string | null;
  team_a_score: string | null;
  team_b_score: string | null;
  venue: string;
  scheduled_at: string;
  status: "scheduled" | "live" | "completed";
  is_locked: boolean;
  total_overs: number | null;
  match_state: any;
}

interface DraftDrawState {
  sportId: string;
  sportName: string;
  bracketGender: "boys" | "girls";
  venue: string;
  startDateIso: string;
  totalOvers: number | null;
  participatingDepts: string[];
  matches: DraftDrawMatch[];
  isNextStage?: boolean;
  stageTitle?: string;
  bronzeTeam?: { id: string; code: string } | null;
}

interface AuditLogDisplay {
  id: string;
  timestamp: string;
  action: string;
  table_name: string;
  performed_by: string;
  details: string;
}

const INITIAL_AUDIT_LOGS: AuditLogDisplay[] = [];

function getDefaultLocalDateTime(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<"fixtures" | "players" | "notifications" | "directives" | "add_sport" | "podium" | "approvals" | "audit">("fixtures");
  const [notification, setNotification] = useState<string | null>(null);
  const [errorNotification, setErrorNotification] = useState<string | null>(null);

  // Match-specific Scorer Requests queue (Sports Coordinator & Super Admin)
  const [matchScorerRequests, setMatchScorerRequests] = useState<Array<{
    id: string;
    match_id: string;
    scorer_id: string;
    scorer_email: string;
    scorer_name?: string | null;
    status: "pending" | "approved" | "rejected";
    reviewed_by?: string | null;
    created_at: string;
  }>>([]);
  const [isLoadingMatchScorerRequests, setIsLoadingMatchScorerRequests] = useState<boolean>(false);
  const [processingScorerReqId, setProcessingScorerReqId] = useState<string | null>(null);

  // Auth & 3-Tier Approval State (strictly gated by authenticated Supabase session)
  const [currentUserRole, setCurrentUserRole] = useState<"super_admin" | "sports_coordinator" | "admin">("admin");
  const [currentUserName, setCurrentUserName] = useState<string>("Official");
  const [userDepartment, setUserDepartment] = useState<string>("CSE");
  const [matchNotificationsList, setMatchNotificationsList] = useState<MatchNotificationItem[]>([]);
  const [notifMatchId, setNotifMatchId] = useState<string>("");
  const [notifCustomMessage, setNotifCustomMessage] = useState<string>("");
  const [isSendingNotif, setIsSendingNotif] = useState<boolean>(false);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(false);
  const [hasAuthSession, setHasAuthSession] = useState<boolean | null>(null);
  const [authGateMessage, setAuthGateMessage] = useState<string | null>(null);
  // Inline Official Sign-In state for unauthenticated/unapproved visitors
  const [adminLoginEmail, setAdminLoginEmail] = useState<string>("");
  const [adminLoginPassword, setAdminLoginPassword] = useState<string>("");
  const [adminLoginLoading, setAdminLoginLoading] = useState<boolean>(false);
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);
  const [adminLoginWarning, setAdminLoginWarning] = useState<string | null>(null);
  const [adminLoginSuccess, setAdminLoginSuccess] = useState<string | null>(null);
  const [showAdminForgotPassword, setShowAdminForgotPassword] = useState<boolean>(false);
  const [adminResetSending, setAdminResetSending] = useState<boolean>(false);
  const [officialsList, setOfficialsList] = useState<OfficialRoleItem[]>([]);
  const [isLoadingOfficials, setIsLoadingOfficials] = useState<boolean>(true);
  // Tracks which official rows have their credentials (notes/access key) revealed
  const [revealedCredIds, setRevealedCredIds] = useState<Set<string>>(new Set());
  // Initial Password / Access PIN inputs for pending requests (keyed by row id)
  const [pendingNotesById, setPendingNotesById] = useState<Record<string, string>>({});
  // Inline credential hint editing state for approved officials
  const [editingCredId, setEditingCredId] = useState<string | null>(null);
  const [editingCredValue, setEditingCredValue] = useState<string>("");
  const [isSavingCredId, setIsSavingCredId] = useState<string | null>(null);
  // Direct Role Assignment form state (Super Admin)
  const [newOfficialName, setNewOfficialName] = useState<string>("");
  const [newOfficialEmail, setNewOfficialEmail] = useState<string>("");
  const [newOfficialRole, setNewOfficialRole] = useState<"admin" | "sports_coordinator" | "scorer">("scorer");
  const [newOfficialDept, setNewOfficialDept] = useState<string>(AITM_DEPARTMENTS[0]?.code || "CSE");
  const [newOfficialNotes, setNewOfficialNotes] = useState<string>("");
  const [isAssigningOfficial, setIsAssigningOfficial] = useState<boolean>(false);

  // Department Match Players state (scoped strictly to userDepartment for Departmental Admins)
  const [playerMgrSuperDept, setPlayerMgrSuperDept] = useState<string>(AITM_DEPARTMENTS[0]?.code || "CSE");
  const [playerMgrMatchId, setPlayerMgrMatchId] = useState<string>("");
  const [deptPlayersList, setDeptPlayersList] = useState<Array<{
    id: string;
    full_name: string;
    roll_no: string;
    academic_year: string;
    gender: string;
    jersey_no?: number | null;
    default_role?: string | null;
  }>>([]);
  const [matchLineupRows, setMatchLineupRows] = useState<Array<{
    id: string;
    player_id: string;
    full_name: string;
    roll_no: string;
    position?: string | null;
    is_captain: boolean;
  }>>([]);
  const [isLoadingMatchPlayers, setIsLoadingMatchPlayers] = useState<boolean>(false);
  const [isSavingPlayer, setIsSavingPlayer] = useState<boolean>(false);
  const [newPlayerName, setNewPlayerName] = useState<string>("");
  const [newPlayerRollNo, setNewPlayerRollNo] = useState<string>("");
  const [newPlayerYear, setNewPlayerYear] = useState<string>("2nd Year");
  const [newPlayerPosition, setNewPlayerPosition] = useState<string>("");
  const [newPlayerIsCaptain, setNewPlayerIsCaptain] = useState<boolean>(false);

  // Upload Department Teams state (strictly scoped to activePlayerDeptCode)
  const [teamUploadMode, setTeamUploadMode] = useState<"single" | "bulk">("single");
  const [teamUploadSport, setTeamUploadSport] = useState<string>("Cricket");
  const [teamUploadBracket, setTeamUploadBracket] = useState<"boys" | "girls">("boys");
  const [teamUploadName, setTeamUploadName] = useState<string>("");
  const [teamUploadPlayersText, setTeamUploadPlayersText] = useState<string>("");
  const [bulkTeamsText, setBulkTeamsText] = useState<string>("");
  const [isUploadingTeams, setIsUploadingTeams] = useState<boolean>(false);
  const [uploadedDeptTeams, setUploadedDeptTeams] = useState<Array<{
    id: string;
    department_code: string;
    sport_name: string;
    bracket_gender: "boys" | "girls";
    team_name: string;
    players: string[];
    created_at: string;
  }>>([]);

  // Official Directives / Announcements state
  const [directivesList, setDirectivesList] = useState<OfficialDirectiveItem[]>(DEFAULT_OFFICIAL_DIRECTIVES);
  const [isLoadingDirectives, setIsLoadingDirectives] = useState<boolean>(false);
  const [newDirectiveMessage, setNewDirectiveMessage] = useState<string>("");
  const [newDirectiveTag, setNewDirectiveTag] = useState<string>("Update");
  const [isSavingDirective, setIsSavingDirective] = useState<boolean>(false);
  const [editingDirectiveId, setEditingDirectiveId] = useState<string | null>(null);
  const [editingDirectiveMsg, setEditingDirectiveMsg] = useState<string>("");
  const [editingDirectiveTag, setEditingDirectiveTag] = useState<string>("Update");

  // Canonical DB lookup maps for departments & sports
  const [deptIdByCode, setDeptIdByCode] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const d of AITM_DEPARTMENTS) {
      initial[d.code.toUpperCase()] = `dept-${d.code.toLowerCase().replace(/\./g, "")}`;
    }
    return initial;
  });

  // Sports list state (synced with Supabase + AITM_SPORTS fallback)
  const [sportsList, setSportsList] = useState<Sport[]>(AITM_SPORTS);
  const [sportBracketFilterCategory, setSportBracketFilterCategory] = useState<
    "all" | "outdoor" | "indoor" | "track" | "field"
  >("all");
  const [updatingSportBracketId, setUpdatingSportBracketId] = useState<string | null>(null);

  // Fixtures state (empty slate - populated from Supabase or created by Admin)
  const [fixturesList, setFixturesList] = useState<AdminMatchItem[]>([]);
  const [isLoadingFixtures, setIsLoadingFixtures] = useState<boolean>(true);
  const [isCreatingFixture, setIsCreatingFixture] = useState<boolean>(false);

  // Fixture creation form state
  const [fixSportName, setFixSportName] = useState(AITM_SPORTS[0].name);
  const [fixBracketGender, setFixBracketGender] = useState<"boys" | "girls">("boys");
  const [fixTeamA, setFixTeamA] = useState("CSE");
  const [fixTeamB, setFixTeamB] = useState("ME");
  const [fixStage, setFixStage] = useState<string>(KNOCKOUT_STAGES[0]);
  const [fixAthleticsRound, setFixAthleticsRound] = useState<string>("Final (Medal Event)");
  const [fixVenue, setFixVenue] = useState("Main Campus Ground, Pitch #1");
  const [fixDateTime, setFixDateTime] = useState<string>(() => getDefaultLocalDateTime());
  const [fixInitialStatus, setFixInitialStatus] = useState<"scheduled" | "live">("scheduled");
  const [fixTotalOvers, setFixTotalOvers] = useState<number>(10);
  const [squadEditorMatchId, setSquadEditorMatchId] = useState<string | null>(null);

  // Record Completed Match (Past Result) form state (Sports Coordinator & Super Admin)
  const [pastBracketGender, setPastBracketGender] = useState<"boys" | "girls">("boys");
  const [pastSportName, setPastSportName] = useState(AITM_SPORTS[0].name);
  const [pastStage, setPastStage] = useState<string>("League");
  const [pastDateTime, setPastDateTime] = useState<string>(() => getDefaultLocalDateTime());
  const [pastVenue, setPastVenue] = useState("Main Campus Ground, Pitch #1");
  const [pastTeamA, setPastTeamA] = useState("CSE");
  const [pastTeamB, setPastTeamB] = useState("ME");
  const [pastTeamAScore, setPastTeamAScore] = useState("");
  const [pastTeamBScore, setPastTeamBScore] = useState("");
  const [pastWinnerSide, setPastWinnerSide] = useState<"A" | "B" | "draw">("A");
  const [pastResultNote, setPastResultNote] = useState("");
  const [isRecordingPastMatch, setIsRecordingPastMatch] = useState<boolean>(false);

  // Smart Knockout Draw Generator state
  const [drawSportName, setDrawSportName] = useState(AITM_SPORTS[0].name);
  const [drawBracketGender, setDrawBracketGender] = useState<"boys" | "girls">("boys");
  const [drawParticipatingDepts, setDrawParticipatingDepts] = useState<string[]>([
    "CSE",
    "DS",
    "AIML",
    "ECE",
    "ME",
  ]);
  const [drawVenue, setDrawVenue] = useState("Main Campus Ground");
  const [drawDateTime, setDrawDateTime] = useState<string>(() => getDefaultLocalDateTime());
  const [drawTotalOvers, setDrawTotalOvers] = useState<number>(10);
  const [drawShuffle, setDrawShuffle] = useState<boolean>(true);
  const [isGeneratingDraw, setIsGeneratingDraw] = useState<boolean>(false);
  const [draftDraw, setDraftDraw] = useState<DraftDrawState | null>(null);
  const [isApprovingDraw, setIsApprovingDraw] = useState<boolean>(false);
  const [approvingMatchId, setApprovingMatchId] = useState<string | null>(null);
  const [fixturesSportFilter, setFixturesSportFilter] = useState<string>("ALL");
  const [fixturesGenderFilter, setFixturesGenderFilter] = useState<"all" | "boys" | "girls">("all");
  const [walkoverPickerMatchId, setWalkoverPickerMatchId] = useState<string | null>(null);

  // Add Sport Form state
  const [newSportName, setNewSportName] = useState("");
  const [newSportCategory, setNewSportCategory] = useState<"indoor" | "outdoor" | "track" | "field">("outdoor");
  const [newSportGender, setNewSportGender] = useState<"boys" | "girls" | "both">("both");
  const [newSportFormat, setNewSportFormat] = useState<"team_match" | "singles_doubles" | "podium_heat">("team_match");
  const [newSportScoringUnit, setNewSportScoringUnit] = useState("goals");
  const [newSportWinPts, setNewSportWinPts] = useState(3);
  const [newSportDrawPts, setNewSportDrawPts] = useState(1);
  const [newSportLossPts, setNewSportLossPts] = useState(0);
  const [newSportPodium1st, setNewSportPodium1st] = useState(10);
  const [newSportPodium2nd, setNewSportPodium2nd] = useState(8);
  const [newSportPodium3rd, setNewSportPodium3rd] = useState(5);
  const [newSportSquadSize, setNewSportSquadSize] = useState(11);
  const [newSportBenchSize, setNewSportBenchSize] = useState(4);
  const [newSportReportingMins, setNewSportReportingMins] = useState(15);
  const [newSportRulesSummary, setNewSportRulesSummary] = useState("");

  // Podium Entry state
  const [podiumSport, setPodiumSport] = useState("100m Sprint");
  const [podiumGender, setPodiumGender] = useState<"boys" | "girls">("boys");
  const [goldDept, setGoldDept] = useState("");
  const [goldAthlete, setGoldAthlete] = useState("");
  const [goldMark, setGoldMark] = useState("");
  const [silverDept, setSilverDept] = useState("");
  const [silverAthlete, setSilverAthlete] = useState("");
  const [silverMark, setSilverMark] = useState("");
  const [bronzeDept, setBronzeDept] = useState("");
  const [bronzeAthlete, setBronzeAthlete] = useState("");
  const [bronzeMark, setBronzeMark] = useState("");

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogDisplay[]>(INITIAL_AUDIT_LOGS);

  const showError = (msg: string) => {
    setErrorNotification(msg);
    setTimeout(() => setErrorNotification(null), 8000);
  };

  const showSuccess = (msg: string) => {
    setErrorNotification(null);
    setNotification(msg);
    setTimeout(() => setNotification(null), 5000);
  };

  // Sync auth session, departments, sports, user_roles, fixtures & audit logs
  useEffect(() => {
    let roleChannel: any = null;
    let matchesChannel: any = null;

    const hasSupabaseUrl =
      !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    async function verifySupabaseSession() {
      if (!hasSupabaseUrl) {
        setHasAuthSession(false);
        setIsAuthorized(false);
        return;
      }
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data?.session?.user || null;

        if (!sessionUser) {
          setHasAuthSession(false);
          setIsAuthorized(false);
          if (typeof window !== "undefined") {
            localStorage.removeItem("ashoka_auth_role");
            localStorage.removeItem("ashoka_auth_name");
            localStorage.removeItem("ashoka_auth_dept");
          }
          return;
        }

        setHasAuthSession(true);
        const resolvedEmail = (sessionUser.email || "").trim().toLowerCase();
        const { data: roleRow, error: roleErr } = await (supabase as any)
          .from("user_roles")
          .select("id, user_id, role, approval_status, full_name, department_id")
          .or(`user_id.eq.${sessionUser.id},email.ilike.${resolvedEmail}`)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (roleErr || !roleRow) {
          setIsAuthorized(false);
          setAuthGateMessage(
            "Your account is signed in, but does not have an assigned official role in Supabase."
          );
          return;
        }

        if (roleRow.approval_status !== "approved") {
          setIsAuthorized(false);
          setAuthGateMessage(
            roleRow.approval_status === "pending"
              ? `Your access request (${String(roleRow.role || "").toUpperCase()}) is currently pending Super Admin approval.`
              : `Your access request (${String(roleRow.role || "").toUpperCase()}) is not approved for administrative access.`
          );
          return;
        }

        if (
          roleRow.role === "super_admin" ||
          roleRow.role === "sports_coordinator" ||
          roleRow.role === "admin"
        ) {
          setCurrentUserRole(roleRow.role);
          if (roleRow.role === "admin") setActiveTab("players");
          if (roleRow.full_name) setCurrentUserName(roleRow.full_name);
          if (roleRow.department_id) {
            const matched = AITM_DEPARTMENTS.find(
              (d) =>
                d.code.toUpperCase() === String(roleRow.department_id).toUpperCase() ||
                `dept-${d.code.toLowerCase().replace(/\./g, "")}` ===
                  String(roleRow.department_id).toLowerCase()
            );
            if (matched) {
              setUserDepartment(matched.code);
              if (typeof window !== "undefined") {
                localStorage.setItem("ashoka_auth_dept", matched.code);
              }
            }
          }
          if (typeof window !== "undefined") {
            localStorage.setItem("ashoka_auth_role", roleRow.role);
            if (roleRow.full_name) localStorage.setItem("ashoka_auth_name", roleRow.full_name);
          }
          setAuthGateMessage(null);
          setIsAuthorized(true);
        } else {
          setIsAuthorized(false);
          setAuthGateMessage(
            "Scorer accounts do not have access to the Admin Console. Please use the Live Scorer Panel."
          );
        }
      } catch {
        setHasAuthSession(false);
        setIsAuthorized(false);
      }
    }

    async function fetchCloudLookups() {
      if (!hasSupabaseUrl || !navigator.onLine) return;
      try {
        const [{ data: deptsData }, { data: sportsData }] = await Promise.all([
          (supabase as any).from("departments").select("id, short_code"),
          (supabase as any).from("sports").select("*").order("name", { ascending: true }),
        ]);

        if (deptsData && deptsData.length > 0) {
          const map: Record<string, string> = {};
          for (const d of deptsData) {
            if (d.short_code && d.id) {
              map[String(d.short_code).toUpperCase()] = d.id;
            }
          }
          setDeptIdByCode((prev) => ({ ...prev, ...map }));
        }

        if (sportsData && sportsData.length > 0) {
          setSportsList(sportsData);
        }
      } catch (err) {
        console.warn("Could not load Supabase departments/sports lookups:", err);
      }
    }

    async function fetchCloudUserRoles() {
      setIsLoadingOfficials(true);
      if (hasSupabaseUrl && navigator.onLine) {
        try {
          const { data, error } = await (supabase as any)
            .from("user_roles")
            .select("*")
            .order("created_at", { ascending: false });
          if (!error && data) {
            const mapped: OfficialRoleItem[] = data.map((d: any) => ({
              id: d.id,
              user_id: d.user_id,
              full_name: d.full_name || d.email?.split("@")[0] || "Official",
              email: d.email,
              role: d.role as "super_admin" | "admin" | "scorer",
              approval_status: d.approval_status as "pending" | "approved" | "rejected",
              department_id: d.department_id || "AITM",
              created_at: d.created_at
                ? new Date(d.created_at).toLocaleDateString() +
                  " " +
                  new Date(d.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Recent",
              approved_by: d.approved_by,
              approved_at: d.approved_at,
              notes: d.notes ?? null,
            }));
            setOfficialsList(mapped);
          } else {
            setOfficialsList([]);
          }
        } catch {
          setOfficialsList([]);
        } finally {
          setIsLoadingOfficials(false);
        }
      } else {
        try {
          const localRequests = JSON.parse(
            localStorage.getItem("ashoka_local_role_requests") || "[]"
          );
          setOfficialsList(localRequests);
        } catch {
          setOfficialsList([]);
        } finally {
          setIsLoadingOfficials(false);
        }
      }
    }

    async function fetchCloudFixtures() {
      if (!hasSupabaseUrl || !navigator.onLine) {
        setIsLoadingFixtures(false);
        return;
      }
      setIsLoadingFixtures(true);
      try {
        let { data, error } = await (supabase as any)
          .from("matches")
          .select(`
            id,
            sport_id,
            bracket_gender,
            stage_label,
            team_a_id,
            team_b_id,
            winner_id,
            result_note,
            team_a_score,
            team_b_score,
            venue,
            scheduled_at,
            status,
            is_locked,
            total_overs,
            match_state,
            sport:sports(name),
            team_a:departments!matches_team_a_id_fkey(short_code),
            team_b:departments!matches_team_b_id_fkey(short_code)
          `)
          .order("scheduled_at", { ascending: false });

        if (error && isMissingMatchColumnError(error)) {
          const fallbackRes = await (supabase as any)
            .from("matches")
            .select(`
              id,
              sport_id,
              bracket_gender,
              stage_label,
              team_a_id,
              team_b_id,
              winner_id,
              result_note,
              team_a_score,
              team_b_score,
              venue,
              scheduled_at,
              status,
              is_locked,
              sport:sports(name),
              team_a:departments!matches_team_a_id_fkey(short_code),
              team_b:departments!matches_team_b_id_fkey(short_code)
            `)
            .order("scheduled_at", { ascending: false });
          data = fallbackRes.data;
          error = fallbackRes.error;
        }

        if (error) {
          console.error("Failed to fetch fixtures from Supabase:", error);
          setErrorNotification(`Unable to load fixtures from Supabase: ${error.message}`);
        } else if (data) {
          setFixturesList(
            data.map((m: any) => ({
              id: m.id,
              sport_id: m.sport_id,
              sport_name: m.sport?.name || "Sport",
              bracket_gender: m.bracket_gender,
              stage_label: m.stage_label || "Round 1 (Knockout)",
              team_a_id: m.team_a_id || null,
              team_b_id: m.team_b_id || null,
              team_a_code: m.team_a?.short_code || "TBD",
              team_b_code: m.team_b?.short_code || "TBD",
              winner_id: m.winner_id || null,
              result_note: m.result_note || null,
              team_a_score: m.team_a_score ?? null,
              team_b_score: m.team_b_score ?? null,
              venue: m.venue || "Campus Ground",
              scheduled_at: m.scheduled_at
                  ? new Date(m.scheduled_at).toLocaleDateString() +
                    " " +
                    new Date(m.scheduled_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "TBD",
                status: m.status,
                is_locked: !!m.is_locked,
                total_overs: m.total_overs ?? m.match_state?.totalOvers ?? null,
                match_state: m.match_state || null,
            }))
          );
        }
      } catch (err: any) {
        console.error("Unexpected error fetching fixtures:", err);
      } finally {
        setIsLoadingFixtures(false);
      }
    }

    async function fetchCloudAuditLogs() {
      if (!hasSupabaseUrl || !navigator.onLine) return;
      try {
        const { data, error } = await (supabase as any)
          .from("audit_logs")
          .select("*")
          .order("timestamp", { ascending: false })
          .limit(50);
        if (!error && data && data.length > 0) {
          setAuditLogs(
            data.map((l: any) => {
              const rawTime = l.timestamp || l.created_at;
              let detailsText = "";
              if (typeof l.details === "string") {
                detailsText = l.details;
              } else if (l.new_data && typeof l.new_data === "object") {
                detailsText = l.new_data.details || JSON.stringify(l.new_data);
              } else if (l.payload) {
                detailsText = typeof l.payload === "string" ? l.payload : JSON.stringify(l.payload);
              }
              return {
                id: l.id,
                timestamp: rawTime
                  ? new Date(rawTime).toLocaleDateString() +
                    " " +
                    new Date(rawTime).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "Recent",
                action: l.action || "AUDIT",
                table_name: l.table_name || "system",
                performed_by: l.performed_by || "System",
                details: detailsText,
              };
            })
          );
        }
      } catch {}
    }

    async function fetchCloudMatchScorerRequests() {
      if (!hasSupabaseUrl || !navigator.onLine) return;
      setIsLoadingMatchScorerRequests(true);
      try {
        const { data, error } = await (supabase as any)
          .from("match_scorer_requests")
          .select("id, match_id, scorer_id, scorer_email, scorer_name, status, reviewed_by, created_at")
          .order("created_at", { ascending: false });
        if (!error && Array.isArray(data)) {
          setMatchScorerRequests(data);
        }
      } catch {
      } finally {
        setIsLoadingMatchScorerRequests(false);
      }
    }

    verifySupabaseSession();
    fetchCloudLookups();
    fetchCloudUserRoles();
    fetchMatchNotifications().then((list) => setMatchNotificationsList(list));
    fetchCloudFixtures();
    fetchCloudAuditLogs();
    fetchCloudMatchScorerRequests();

    try {
      if (hasSupabaseUrl) {
        roleChannel = supabase
          .channel("admin-user-roles-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "user_roles" },
            () => {
              fetchCloudUserRoles();
              fetchMatchNotifications().then((list) => setMatchNotificationsList(list));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "match_scorer_requests" },
            () => {
              fetchCloudMatchScorerRequests();
            }
          )
          .subscribe();

        matchesChannel = supabase
          .channel("admin-matches-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "matches" },
            () => {
              fetchCloudFixtures();
            }
          )
          .subscribe();
      }
    } catch {}

    const { data: authSub } = hasSupabaseUrl
      ? supabase.auth.onAuthStateChange((_event, session) => {
          if (!session?.user) {
            setHasAuthSession(false);
            setIsAuthorized(false);
          } else {
            verifySupabaseSession();
          }
        })
      : { data: { subscription: null } };

    return () => {
      authSub?.subscription?.unsubscribe();
      if (roleChannel) {
        try {
          supabase.removeChannel(roleChannel);
        } catch {}
      }
      if (matchesChannel) {
        try {
          supabase.removeChannel(matchesChannel);
        } catch {}
      }
    };
  }, []);

  const isValidAdminEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError(null);
    setAdminLoginWarning(null);
    setAdminLoginSuccess(null);

    const email = adminLoginEmail.trim().toLowerCase();
    const password = adminLoginPassword;

    if (!email || !password) {
      setAdminLoginError("Please enter both your official email and password.");
      return;
    }
    if (!isValidAdminEmail(email)) {
      setAdminLoginError("Please enter a valid registered email address.");
      return;
    }

    setAdminLoginLoading(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error("Unable to retrieve authenticated session.");

      const resolvedEmail = (authData.user.email || email).trim().toLowerCase();
      const { data: roleRow, error: roleError } = await (supabase as any)
        .from("user_roles")
        .select("id, user_id, role, approval_status, full_name, department_id, email")
        .or(`user_id.eq.${authData.user.id},email.ilike.${resolvedEmail}`)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (roleError || !roleRow) {
        await supabase.auth.signOut();
        setAdminLoginWarning(
          "Account authenticated, but this email is not registered with an active official role. Please request access on the Login page or contact the Super Admin."
        );
        setAdminLoginLoading(false);
        return;
      }

      if (roleRow.approval_status === "pending") {
        await supabase.auth.signOut();
        setAdminLoginWarning(
          `Your access request as "${String(roleRow.role || "").toUpperCase()}" is currently PENDING approval from the Super Admin.`
        );
        setAdminLoginLoading(false);
        return;
      }

      if (roleRow.approval_status === "rejected") {
        await supabase.auth.signOut();
        setAdminLoginError(
          `Your access request for role "${String(roleRow.role || "").toUpperCase()}" was REJECTED by college administration.`
        );
        setAdminLoginLoading(false);
        return;
      }

      if (
        roleRow.role !== "super_admin" &&
        roleRow.role !== "sports_coordinator" &&
        roleRow.role !== "admin"
      ) {
        await supabase.auth.signOut();
        setAdminLoginWarning(
          "Scorer accounts cannot access the Admin Console. Please sign in at /scorer instead."
        );
        setAdminLoginLoading(false);
        return;
      }

      if (!roleRow.user_id && roleRow.id) {
        await (supabase as any)
          .from("user_roles")
          .update({ user_id: authData.user.id })
          .eq("id", roleRow.id);
      }

      let resolvedDept = "CSE";
      if (roleRow.department_id) {
        const matched = AITM_DEPARTMENTS.find(
          (d) =>
            d.code.toUpperCase() === String(roleRow.department_id).toUpperCase() ||
            `dept-${d.code.toLowerCase().replace(/\./g, "")}` ===
              String(roleRow.department_id).toLowerCase()
        );
        if (matched) resolvedDept = matched.code;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("ashoka_auth_role", roleRow.role);
        localStorage.setItem("ashoka_auth_name", roleRow.full_name || "Official");
        localStorage.setItem("ashoka_auth_dept", resolvedDept);
        window.dispatchEvent(new Event("ashoka_auth_updated"));
      }

      setCurrentUserRole(roleRow.role);
      if (roleRow.role === "admin") setActiveTab("players");
      else setActiveTab("fixtures");
      setCurrentUserName(roleRow.full_name || "Official");
      setUserDepartment(resolvedDept);
      setAuthGateMessage(null);
      setHasAuthSession(true);
      setIsAuthorized(true);
      setAdminLoginPassword("");
    } catch (err: any) {
      setAdminLoginError(err?.message || "Invalid email or password.");
    } finally {
      setAdminLoginLoading(false);
    }
  };

  const handleAdminForgotPassword = async () => {
    setAdminLoginError(null);
    setAdminLoginWarning(null);
    setAdminLoginSuccess(null);

    const email = adminLoginEmail.trim().toLowerCase();
    if (!email || !isValidAdminEmail(email)) {
      setAdminLoginError("Enter your registered official email address above to receive a password reset link.");
      return;
    }

    setAdminResetSending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setAdminLoginSuccess(
        `Password reset link sent to ${email}. Please check your inbox and spam folder.`
      );
      setShowAdminForgotPassword(false);
    } catch (err: any) {
      setAdminLoginError(err?.message || "Could not send password reset email.");
    } finally {
      setAdminResetSending(false);
    }
  };

  const addAuditLog = async (
    action: string,
    table: string,
    details: string,
    recordId: string = "manual"
  ) => {
    const performer = `${currentUserRole === "super_admin" ? "super_admin" : "admin"} (${currentUserName})`;
    const newLog: AuditLogDisplay = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      action,
      table_name: table,
      performed_by: performer,
      details,
    };
    setAuditLogs((prev) => [newLog, ...prev]);

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      try {
        await (supabase as any).from("audit_logs").insert({
          table_name: table,
          record_id: recordId,
          action,
          performed_by: performer,
          new_data: { details },
        });
      } catch {}
    }
  };

  const handleApproveMatchScorerRequest = async (req: {
    id: string;
    match_id: string;
    scorer_id: string;
    scorer_email: string;
    scorer_name?: string | null;
  }) => {
    if (currentUserRole !== "super_admin" && currentUserRole !== "sports_coordinator") {
      showError("Only Sports Coordinators or Super Admin can approve match scorer requests.");
      return;
    }

    setProcessingScorerReqId(req.id);
    try {
      const nowIso = new Date().toISOString();
      const { error: matchUpdateError } = await (supabase as any)
        .from("matches")
        .update({
          assigned_scorer_id: req.scorer_id,
          assigned_scorer_email: req.scorer_email,
          assigned_scorer_name: req.scorer_name || req.scorer_email,
        })
        .eq("id", req.match_id);

      if (matchUpdateError) {
        showError(`Could not assign scorer to match: ${matchUpdateError.message}`);
        return;
      }

      const { error: approveErr } = await (supabase as any)
        .from("match_scorer_requests")
        .update({
          status: "approved",
          reviewed_by: currentUserName,
          reviewed_at: nowIso,
        })
        .eq("id", req.id);

      if (approveErr) {
        showError(`Failed to approve scorer request: ${approveErr.message}`);
        return;
      }

      // Close/reject competing pending requests for this same match
      await (supabase as any)
        .from("match_scorer_requests")
        .update({
          status: "rejected",
          reviewed_by: currentUserName,
          reviewed_at: nowIso,
        })
        .eq("match_id", req.match_id)
        .eq("status", "pending")
        .neq("id", req.id);

      setMatchScorerRequests((prev) =>
        prev.map((item) => {
          if (item.id === req.id) {
            return { ...item, status: "approved", reviewed_by: currentUserName };
          }
          if (item.match_id === req.match_id && item.status === "pending") {
            return { ...item, status: "rejected", reviewed_by: currentUserName };
          }
          return item;
        })
      );

      await addAuditLog(
        "APPROVE_MATCH_SCORER",
        "match_scorer_requests",
        `Assigned ${req.scorer_name || req.scorer_email} to match ${req.match_id}`,
        req.match_id
      );
      showSuccess(`Approved ${req.scorer_name || req.scorer_email} to score this match.`);
    } catch (err: any) {
      showError(err?.message || "Unexpected error while approving match scorer.");
    } finally {
      setProcessingScorerReqId(null);
    }
  };

  const handleRejectMatchScorerRequest = async (req: {
    id: string;
    match_id: string;
    scorer_email: string;
    scorer_name?: string | null;
  }) => {
    if (currentUserRole !== "super_admin" && currentUserRole !== "sports_coordinator") {
      showError("Only Sports Coordinators or Super Admin can reject match scorer requests.");
      return;
    }

    setProcessingScorerReqId(req.id);
    try {
      const { error } = await (supabase as any)
        .from("match_scorer_requests")
        .update({
          status: "rejected",
          reviewed_by: currentUserName,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", req.id);

      if (error) {
        showError(`Failed to reject scorer request: ${error.message}`);
        return;
      }

      setMatchScorerRequests((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? { ...item, status: "rejected", reviewed_by: currentUserName }
            : item
        )
      );

      await addAuditLog(
        "REJECT_MATCH_SCORER",
        "match_scorer_requests",
        `Rejected scorer request from ${req.scorer_name || req.scorer_email} for match ${req.match_id}`,
        req.match_id
      );
      showSuccess("Match scorer request rejected.");
    } catch (err: any) {
      showError(err?.message || "Unexpected error while rejecting scorer request.");
    } finally {
      setProcessingScorerReqId(null);
    }
  };

  // Handle Approve Role (Super Admin can approve Sports Coord/Admin/Scorer; Admin can approve Scorer only)
  const handleApproveRole = async (targetId: string, targetRole: string) => {
    if ((targetRole === "admin" || targetRole === "sports_coordinator") && currentUserRole !== "super_admin") {
      alert("Unauthorized: Only the Super Admin can ratify Sports Coordinator or Department Coordinator roles.");
      return;
    }

    const pendingNote = pendingNotesById[targetId]?.trim();
    const shouldSaveNote = currentUserRole === "super_admin" && Boolean(pendingNote);

    setOfficialsList((prev) =>
      prev.map((o) =>
        o.id === targetId
          ? {
              ...o,
              approval_status: "approved",
              approved_by: currentUserName,
              approved_at: new Date().toLocaleString(),
              ...(shouldSaveNote ? { notes: pendingNote } : {}),
            }
          : o
      )
    );

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const updatePayload: Record<string, any> = {
        approval_status: "approved",
        approved_at: new Date().toISOString(),
      };
      if (shouldSaveNote) {
        updatePayload.notes = pendingNote;
      }
      await (supabase as any)
        .from("user_roles")
        .update(updatePayload)
        .eq("id", targetId);
    }

    if (pendingNotesById[targetId] !== undefined) {
      setPendingNotesById((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
    }

    addAuditLog(
      "APPROVE_ROLE",
      "user_roles",
      `Approved access request for ${targetRole.toUpperCase()} (ID: ${targetId}) by ${currentUserName}`
    );
    setNotification(`Access request APPROVED for ${targetRole.toUpperCase()}! Official can now log in.`);
    setTimeout(() => setNotification(null), 4000);
  };

  // Handle Reject Role
  const handleRejectRole = async (targetId: string, targetRole: string) => {
    if ((targetRole === "admin" || targetRole === "sports_coordinator") && currentUserRole !== "super_admin") {
      alert("Unauthorized: Only the Super Admin can reject Sports Coordinator or Department Coordinator roles.");
      return;
    }

    setOfficialsList((prev) =>
      prev.map((o) =>
        o.id === targetId ? { ...o, approval_status: "rejected" } : o
      )
    );

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      await (supabase as any)
        .from("user_roles")
        .update({ approval_status: "rejected" })
        .eq("id", targetId);
    }

    addAuditLog(
      "REJECT_ROLE",
      "user_roles",
      `Declined access request for ${targetRole.toUpperCase()} (ID: ${targetId})`
    );
    setNotification(`Access request declined.`);
    setTimeout(() => setNotification(null), 3000);
  };

  // Handle Revoke Role
  const handleRevokeRole = async (official: OfficialRoleItem) => {
    if (official.role === "super_admin") {
      alert("Super Admin account cannot be revoked.");
      return;
    }
    if (currentUserRole !== "super_admin" && (official.role === "admin" || official.role === "sports_coordinator")) {
      alert("Unauthorized: Only the Super Admin can revoke Sports Coordinator or Department Coordinator access.");
      return;
    }

    if (!confirm(`Are you sure you want to revoke access for ${official.full_name} (${official.email})?`)) {
      return;
    }

    setOfficialsList((prev) =>
      prev.map((o) =>
        o.id === official.id ? { ...o, approval_status: "rejected" } : o
      )
    );

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      await (supabase as any)
        .from("user_roles")
        .update({ approval_status: "rejected" })
        .eq("id", official.id);
    }

    addAuditLog(
      "REVOKE_ROLE",
      "user_roles",
      `Revoked access for ${official.full_name} (${official.role.toUpperCase()})`
    );
    setNotification(`Access revoked for ${official.full_name}.`);
    setTimeout(() => setNotification(null), 4000);
  };

  // Super Admin: Save / update credential hint (user_roles.notes) for an existing Admin or Scorer
  const handleUpdateOfficialNotes = async (official: OfficialRoleItem, newNotes: string) => {
    if (currentUserRole !== "super_admin") {
      alert("Unauthorized: Only the Super Admin can manage credential hints.");
      return;
    }

    const trimmed = newNotes.trim();
    const persistedValue = trimmed.length > 0 ? trimmed : null;
    setIsSavingCredId(official.id);

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    try {
      if (hasSupabaseUrl && navigator.onLine) {
        const { error } = await (supabase as any)
          .from("user_roles")
          .update({ notes: persistedValue })
          .eq("id", official.id);

        if (error) {
          setErrorNotification(`Could not save credential hint: ${error.message}`);
          return;
        }
      }

      setOfficialsList((prev) =>
        prev.map((o) =>
          o.id === official.id ? { ...o, notes: persistedValue } : o
        )
      );
      setEditingCredId(null);
      setEditingCredValue("");
      addAuditLog(
        "UPDATE_CREDENTIAL_NOTES",
        "user_roles",
        `Updated credential hint for ${official.full_name} (${official.role.toUpperCase()})`
      );
      setNotification(`Saved credential hint for ${official.full_name}.`);
      setTimeout(() => setNotification(null), 3500);
    } finally {
      setIsSavingCredId(null);
    }
  };

  // Super Admin: Directly assign / provision an Admin or Scorer with Initial Password / Access PIN
  const handleDirectAssignOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUserRole !== "super_admin") {
      alert("Unauthorized: Only the Super Admin can directly assign official roles.");
      return;
    }

    const trimmedEmail = newOfficialEmail.trim().toLowerCase();
    const trimmedName = newOfficialName.trim() || trimmedEmail.split("@")[0] || "Official";
    const trimmedNotes = newOfficialNotes.trim() || null;

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorNotification("Please enter a valid official email address.");
      return;
    }

    setIsAssigningOfficial(true);
    setErrorNotification(null);

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    const nowIso = new Date().toISOString();
    const deptId = deptIdByCode[newOfficialDept.toUpperCase()] || newOfficialDept;

    try {
      if (hasSupabaseUrl && navigator.onLine) {
        const { data, error } = await (supabase as any)
          .from("user_roles")
          .insert({
            full_name: trimmedName,
            email: trimmedEmail,
            role: newOfficialRole,
            department_id: deptId,
            approval_status: "approved",
            approved_at: nowIso,
            notes: trimmedNotes,
          })
          .select()
          .single();

        if (error) {
          setErrorNotification(`Failed to assign role: ${error.message}`);
          return;
        }

        const inserted: OfficialRoleItem = {
          id: data.id,
          user_id: data.user_id,
          full_name: data.full_name || trimmedName,
          email: data.email || trimmedEmail,
          role: data.role as "super_admin" | "admin" | "scorer",
          approval_status: "approved",
          department_id: data.department_id || newOfficialDept,
          created_at: "Just now",
          approved_by: currentUserName,
          approved_at: nowIso,
          notes: data.notes ?? trimmedNotes,
        };
        setOfficialsList((prev) => [inserted, ...prev]);
      } else {
        const localItem: OfficialRoleItem = {
          id: `local-${Date.now()}`,
          full_name: trimmedName,
          email: trimmedEmail,
          role: newOfficialRole,
          approval_status: "approved",
          department_id: newOfficialDept,
          created_at: "Just now",
          approved_by: currentUserName,
          approved_at: nowIso,
          notes: trimmedNotes,
        };
        setOfficialsList((prev) => [localItem, ...prev]);
      }

      addAuditLog(
        "ASSIGN_ROLE",
        "user_roles",
        `Assigned ${newOfficialRole.toUpperCase()} role to ${trimmedEmail} (${newOfficialDept})`
      );
      setNewOfficialName("");
      setNewOfficialEmail("");
      setNewOfficialNotes("");
      setNotification(`Assigned ${newOfficialRole.toUpperCase()} role for ${trimmedName}.`);
      setTimeout(() => setNotification(null), 4000);
    } finally {
      setIsAssigningOfficial(false);
    }
  };

  // Create fixture handler (persists directly to Supabase public.matches)
  const handleCreateFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSport = sportsList.find(
      (s) => s.name.toLowerCase() === fixSportName.toLowerCase() || s.id === fixSportName
    );
    const isAthleticsEvent =
      targetSport?.format_type === "podium_heat" ||
      targetSport?.category_group === "track" ||
      targetSport?.category_group === "field";

    if (!isAthleticsEvent && fixTeamA === fixTeamB) {
      showError("Team A and Team B must be different departments!");
      return;
    }

    const parsedDate = new Date(
      fixDateTime.includes("T") ? fixDateTime : fixDateTime.replace(" ", "T")
    );
    if (isNaN(parsedDate.getTime())) {
      showError("Please enter a valid scheduled date & time.");
      return;
    }

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (!hasSupabaseUrl || !navigator.onLine) {
      showError("Cannot publish fixture: Supabase URL is not configured or device is offline.");
      return;
    }

    setIsCreatingFixture(true);
    setErrorNotification(null);

    try {
      const targetSport = sportsList.find(
        (s) => s.name.toLowerCase() === fixSportName.toLowerCase() || s.id === fixSportName
      );
      const resolvedSportId = targetSport
        ? targetSport.id
        : `sport-${fixSportName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

      const teamAId =
        deptIdByCode[fixTeamA.toUpperCase()] ||
        `dept-${fixTeamA.toLowerCase().replace(/\./g, "")}`;
      const teamBId =
        deptIdByCode[fixTeamB.toUpperCase()] ||
        `dept-${fixTeamB.toLowerCase().replace(/\./g, "")}`;

      const sportKey = normalizeSportKey(fixSportName);
      const safeOvers = Math.max(1, Math.min(100, Math.round(Number(fixTotalOvers) || 10)));
      const initialStatePayload = isAthleticsEvent
        ? {
            eventType: "athletics",
            scoringUnit: targetSport?.scoring_unit || "seconds",
          }
        : sportKey === "cricket"
        ? createInitialCricketState(safeOvers, "A")
        : sportKey === "kabaddi"
        ? createInitialKabaddiState(0, 0)
        : {};

      const baseInsertPayload: Record<string, any> = {
        sport_id: resolvedSportId,
        bracket_gender: fixBracketGender,
        stage_label: isAthleticsEvent
          ? fixAthleticsRound
          : fixStage.trim() || "Round 1 (Knockout)",
        team_a_id: isAthleticsEvent ? null : teamAId,
        team_b_id: isAthleticsEvent ? null : teamBId,
        venue: fixVenue.trim() || "Main Campus Ground",
        scheduled_at: parsedDate.toISOString(),
        status: fixInitialStatus,
        team_a_score: isAthleticsEvent ? "—" : sportKey === "cricket" ? "0/0" : "0",
        team_b_score: isAthleticsEvent ? "—" : sportKey === "cricket" ? "0/0" : "0",
        is_locked: false,
      };

      let { data: insertedMatch, error } = await (supabase as any)
        .from("matches")
        .insert({
          ...baseInsertPayload,
          total_overs: sportKey === "cricket" ? safeOvers : null,
          match_state: initialStatePayload,
        })
        .select(`
          id,
          bracket_gender,
          stage_label,
          venue,
          scheduled_at,
          status,
          is_locked,
          total_overs,
          match_state,
          sport:sports(name),
          team_a:departments!matches_team_a_id_fkey(short_code),
          team_b:departments!matches_team_b_id_fkey(short_code)
        `)
        .single();

      if (error && isMissingMatchColumnError(error)) {
        const fallbackInsert = await (supabase as any)
          .from("matches")
          .insert(baseInsertPayload)
          .select(`
            id,
            bracket_gender,
            stage_label,
            venue,
            scheduled_at,
            status,
            is_locked,
            sport:sports(name),
            team_a:departments!matches_team_a_id_fkey(short_code),
            team_b:departments!matches_team_b_id_fkey(short_code)
          `)
          .single();
        insertedMatch = fallbackInsert.data;
        error = fallbackInsert.error;
      }

      if (error) {
        console.error("Supabase match insert error:", error);
        if (
          error.code === "42501" ||
          String(error.message || "").toLowerCase().includes("row-level security")
        ) {
          showError(
            "Database permission denied (RLS): Please sign in via Official Login (/login) with an approved Super Admin / Admin account, and verify your role in Supabase user_roles."
          );
        } else if (error.code === "23503") {
          showError(
            `Database reference error (${error.message}). Please ensure sports and departments tables are initialized in Supabase.`
          );
        } else {
          showError(`Failed to save fixture to Supabase: ${error.message}`);
        }
        return;
      }

      if (insertedMatch) {
        const createdItem: AdminMatchItem = {
          id: insertedMatch.id,
          sport_id: resolvedSportId,
          sport_name: insertedMatch.sport?.name || fixSportName,
          bracket_gender: insertedMatch.bracket_gender,
          stage_label: insertedMatch.stage_label || (isAthleticsEvent ? fixAthleticsRound : fixStage),
          team_a_id: isAthleticsEvent ? null : teamAId,
          team_b_id: isAthleticsEvent ? null : teamBId,
          team_a_code: isAthleticsEvent ? "ATHLETICS" : insertedMatch.team_a?.short_code || fixTeamA,
          team_b_code: isAthleticsEvent ? "HEAT/FINAL" : insertedMatch.team_b?.short_code || fixTeamB,
          venue: insertedMatch.venue || fixVenue,
          scheduled_at: insertedMatch.scheduled_at
            ? new Date(insertedMatch.scheduled_at).toLocaleDateString() +
              " " +
              new Date(insertedMatch.scheduled_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : fixDateTime,
          status: insertedMatch.status,
          is_locked: !!insertedMatch.is_locked,
          total_overs: insertedMatch.total_overs ?? insertedMatch.match_state?.totalOvers ?? (!isAthleticsEvent && sportKey === "cricket" ? safeOvers : null),
          match_state: insertedMatch.match_state || initialStatePayload,
        };

        setFixturesList((prev) => {
          const exists = prev.some((item) => item.id === createdItem.id);
          return exists ? prev : [createdItem, ...prev];
        });

        await addAuditLog(
          "INSERT",
          "matches",
          isAthleticsEvent
            ? `Scheduled Athletics event: ${fixSportName} (${fixBracketGender}, ${fixAthleticsRound})`
            : `Created ${fixInitialStatus.toUpperCase()} fixture: ${fixSportName}${sportKey === "cricket" ? ` (${safeOvers} overs)` : ""} (${fixBracketGender}) ${fixTeamA} vs ${fixTeamB}`,
          insertedMatch.id
        );
        showSuccess(
          isAthleticsEvent
            ? `Athletics event saved (${fixAthleticsRound}): ${fixSportName} (${fixBracketGender.toUpperCase()})!`
            : `Fixture saved to Supabase & published (${fixInitialStatus.toUpperCase()}): ${fixTeamA} vs ${fixTeamB} (${fixSportName})!`
        );
      }
    } catch (err: any) {
      showError(err?.message || "Unexpected error while creating fixture.");
    } finally {
      setIsCreatingFixture(false);
    }
  };

  // Record an already-completed past match directly (status = 'completed', is_locked = true)
  const handleRecordCompletedMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUserRole !== "super_admin" && currentUserRole !== "sports_coordinator") {
      showError("Only Sports Coordinators or Super Admin can record completed matches.");
      return;
    }

    if (pastTeamA === pastTeamB) {
      showError("Team A and Team B must be different departments.");
      return;
    }

    const parsedDate = new Date(
      pastDateTime.includes("T") ? pastDateTime : pastDateTime.replace(" ", "T")
    );
    if (isNaN(parsedDate.getTime())) {
      showError("Please enter a valid past match date & time.");
      return;
    }

    const scoreA = pastTeamAScore.trim();
    const scoreB = pastTeamBScore.trim();
    if (!scoreA || !scoreB) {
      showError("Please enter final scores for both Team A and Team B.");
      return;
    }

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (!hasSupabaseUrl || !navigator.onLine) {
      showError("Cannot save completed match: Supabase URL is not configured or device is offline.");
      return;
    }

    setIsRecordingPastMatch(true);
    setErrorNotification(null);

    try {
      const targetSport = sportsList.find(
        (s) => s.name.toLowerCase() === pastSportName.toLowerCase() || s.id === pastSportName
      );
      const resolvedSportId = targetSport
        ? targetSport.id
        : `sport-${pastSportName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

      const teamAId =
        deptIdByCode[pastTeamA.toUpperCase()] ||
        `dept-${pastTeamA.toLowerCase().replace(/\./g, "")}`;
      const teamBId =
        deptIdByCode[pastTeamB.toUpperCase()] ||
        `dept-${pastTeamB.toLowerCase().replace(/\./g, "")}`;

      const winnerId =
        pastWinnerSide === "A" ? teamAId : pastWinnerSide === "B" ? teamBId : null;
      const loserId =
        pastWinnerSide === "A" ? teamBId : pastWinnerSide === "B" ? teamAId : null;
      const winnerCode =
        pastWinnerSide === "A" ? pastTeamA : pastWinnerSide === "B" ? pastTeamB : null;
      const loserCode =
        pastWinnerSide === "A" ? pastTeamB : pastWinnerSide === "B" ? pastTeamA : null;

      const trimmedNote =
        pastResultNote.trim() ||
        (winnerCode ? `${winnerCode} won (${scoreA} - ${scoreB})` : `Match Tied / Draw (${scoreA} - ${scoreB})`);

      const sportKey = normalizeSportKey(pastSportName);
      const pastMatchState = {
        pastResult: true,
        sport: sportKey,
        teamAScore: scoreA,
        teamBScore: scoreB,
        resultNote: trimmedNote,
        recordedBy: currentUserName,
        recordedAt: new Date().toISOString(),
      };

      const baseInsertPayload: Record<string, any> = {
        sport_id: resolvedSportId,
        bracket_gender: pastBracketGender,
        stage_label: pastStage.trim() || "League",
        team_a_id: teamAId,
        team_b_id: teamBId,
        winner_id: winnerId,
        result_note: trimmedNote,
        venue: pastVenue.trim() || "Main Campus Ground",
        scheduled_at: parsedDate.toISOString(),
        status: "completed",
        team_a_score: scoreA,
        team_b_score: scoreB,
        is_locked: true,
      };

      let { data: insertedMatch, error } = await (supabase as any)
        .from("matches")
        .insert({
          ...baseInsertPayload,
          match_state: pastMatchState,
        })
        .select(`
          id,
          bracket_gender,
          stage_label,
          winner_id,
          result_note,
          team_a_score,
          team_b_score,
          venue,
          scheduled_at,
          status,
          is_locked,
          match_state,
          sport:sports(name),
          team_a:departments!matches_team_a_id_fkey(short_code),
          team_b:departments!matches_team_b_id_fkey(short_code)
        `)
        .single();

      if (error && isMissingMatchColumnError(error)) {
        const fallbackInsert = await (supabase as any)
          .from("matches")
          .insert(baseInsertPayload)
          .select(`
            id,
            bracket_gender,
            stage_label,
            winner_id,
            result_note,
            team_a_score,
            team_b_score,
            venue,
            scheduled_at,
            status,
            is_locked,
            sport:sports(name),
            team_a:departments!matches_team_a_id_fkey(short_code),
            team_b:departments!matches_team_b_id_fkey(short_code)
          `)
          .single();
        insertedMatch = fallbackInsert.data;
        error = fallbackInsert.error;
      }

      if (error) {
        showError(`Failed to record completed match: ${error.message}`);
        return;
      }

      // Sync 10 / 8 / 5 podium points automatically if this past result is a Final or 3rd Place Match
      const stageLower = pastStage.toLowerCase();
      if (winnerId && loserId && winnerCode && loserCode) {
        if (
          stageLower.includes("final") &&
          !stageLower.includes("semi") &&
          !stageLower.includes("quarter")
        ) {
          await (supabase as any).from("podium_results").upsert(
            [
              {
                sport_id: resolvedSportId,
                bracket_gender: pastBracketGender,
                position: 1,
                department_id: winnerId,
                athlete_name: `${winnerCode} Team`,
                mark_metric: trimmedNote,
                awarded_pts: 10,
              },
              {
                sport_id: resolvedSportId,
                bracket_gender: pastBracketGender,
                position: 2,
                department_id: loserId,
                athlete_name: `${loserCode} Team`,
                mark_metric: `${scoreA} vs ${scoreB}`,
                awarded_pts: 8,
              },
            ],
            { onConflict: "sport_id,bracket_gender,position" }
          );
        } else if (stageLower.includes("3rd") || stageLower.includes("bronze")) {
          await (supabase as any).from("podium_results").upsert(
            [
              {
                sport_id: resolvedSportId,
                bracket_gender: pastBracketGender,
                position: 3,
                department_id: winnerId,
                athlete_name: `${winnerCode} Team`,
                mark_metric: trimmedNote,
                awarded_pts: 5,
              },
            ],
            { onConflict: "sport_id,bracket_gender,position" }
          );
        }
      }

      if (insertedMatch) {
        const createdItem: AdminMatchItem = {
          id: insertedMatch.id,
          sport_id: resolvedSportId,
          sport_name: insertedMatch.sport?.name || pastSportName,
          bracket_gender: insertedMatch.bracket_gender,
          stage_label: insertedMatch.stage_label || pastStage,
          team_a_id: teamAId,
          team_b_id: teamBId,
          team_a_code: insertedMatch.team_a?.short_code || pastTeamA,
          team_b_code: insertedMatch.team_b?.short_code || pastTeamB,
          winner_id: insertedMatch.winner_id || winnerId,
          result_note: insertedMatch.result_note || trimmedNote,
          team_a_score: insertedMatch.team_a_score ?? scoreA,
          team_b_score: insertedMatch.team_b_score ?? scoreB,
          venue: insertedMatch.venue || pastVenue,
          scheduled_at: insertedMatch.scheduled_at
            ? new Date(insertedMatch.scheduled_at).toLocaleDateString() +
              " " +
              new Date(insertedMatch.scheduled_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : pastDateTime,
          status: "completed",
          is_locked: true,
          match_state: insertedMatch.match_state || pastMatchState,
        };

        setFixturesList((prev) => {
          const exists = prev.some((item) => item.id === createdItem.id);
          return exists ? prev : [createdItem, ...prev];
        });

        await addAuditLog(
          "INSERT",
          "matches",
          `Recorded completed match: ${pastSportName} (${pastBracketGender}, ${pastStage}) ${pastTeamA} (${scoreA}) vs ${pastTeamB} (${scoreB}) — ${trimmedNote}`,
          insertedMatch.id
        );

        showSuccess(
          `Completed match recorded & locked: ${pastTeamA} vs ${pastTeamB} (${trimmedNote})`
        );
        setPastTeamAScore("");
        setPastTeamBScore("");
        setPastResultNote("");
      }
    } catch (err: any) {
      showError(err?.message || "Unexpected error while recording completed match.");
    } finally {
      setIsRecordingPastMatch(false);
    }
  };

  // Update configured overs for a Cricket match
  const updateMatchTotalOvers = async (matchId: string, newOvers: number) => {
    const target = fixturesList.find((m) => m.id === matchId);
    if (!target || !Number.isFinite(newOvers) || newOvers < 1 || newOvers > 100) return;
    const safeOvers = Math.round(newOvers);

    const parsedState = parseCricketState(target.match_state, undefined, undefined, safeOvers);
    const nextState = { ...parsedState, totalOvers: safeOvers };

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update({
          total_overs: safeOvers,
          match_state: nextState,
          updated_at: new Date().toISOString(),
        })
        .eq("id", matchId);

      if (error) {
        if (isMissingMatchColumnError(error)) {
          showError(
            "Please run supabase/sport_specific_scoring.sql in Supabase SQL Editor to store Cricket total_overs and match_state."
          );
        } else {
          showError(`Failed to update Cricket overs: ${error.message}`);
        }
        return;
      }
    }

    setFixturesList((prev) =>
      prev.map((m) =>
        m.id === matchId ? { ...m, total_overs: safeOvers, match_state: nextState } : m
      )
    );
    showSuccess(`Updated ${target.team_a_code} vs ${target.team_b_code} to ${safeOvers} overs.`);
  };

  // Update knockout stage / round (including 3rd Position Match & Final)
  const updateMatchStage = async (matchId: string, newStage: string) => {
    const target = fixturesList.find((m) => m.id === matchId);
    if (!target || !newStage.trim()) return;

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update({
          stage_label: newStage,
          updated_at: new Date().toISOString(),
        })
        .eq("id", matchId);

      if (error) {
        showError(`Failed to update match stage: ${error.message}`);
        return;
      }
    }

    setFixturesList((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, stage_label: newStage } : m))
    );
    await addAuditLog(
      "UPDATE",
      "matches",
      `Changed stage for ${target.team_a_code} vs ${target.team_b_code} (${target.sport_name}) to ${newStage}`,
      matchId
    );
    showSuccess(`Updated ${target.team_a_code} vs ${target.team_b_code} stage to ${newStage}.`);
  };

  // Update Cricket Playing XI, (c)/(wk) tags & batting order from Admin console
  const handleAdminCricketSquadUpdate = async (
    matchId: string,
    nextState: CricketMatchState,
    actionDetail: string
  ) => {
    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update({
          match_state: nextState,
          updated_at: new Date().toISOString(),
        })
        .eq("id", matchId);

      if (error) {
        if (isMissingMatchColumnError(error)) {
          showError(
            "Please run supabase/sport_specific_scoring.sql in Supabase SQL Editor to persist Cricket Playing XI state."
          );
        } else {
          showError(`Failed to update Cricket squad: ${error.message}`);
        }
        return;
      }
    }

    setFixturesList((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, match_state: nextState } : m))
    );
    showSuccess(actionDetail);
  };

  // Toggle lock state of fixture & sync with database
  const toggleMatchLock = async (matchId: string) => {
    const target = fixturesList.find((m) => m.id === matchId);
    if (!target) return;

    const newLocked = !target.is_locked;
    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update({ is_locked: newLocked, updated_at: new Date().toISOString() })
        .eq("id", matchId);

      if (error) {
        showError(`Failed to update lock status in Supabase: ${error.message}`);
        return;
      }
    }

    setFixturesList((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, is_locked: newLocked } : m))
    );
    await addAuditLog(
      newLocked ? "LOCK" : "UNLOCK",
      "matches",
      `${newLocked ? "Locked" : "Unlocked"} match ${target.id} (${target.team_a_code} vs ${target.team_b_code})`,
      matchId
    );
    showSuccess(`Match ${newLocked ? "locked" : "unlocked"} & synced to database.`);
  };

  // Update match status (e.g. scheduled -> live -> completed)
  const updateMatchStatus = async (
    matchId: string,
    newStatus: "scheduled" | "live" | "completed"
  ) => {
    const target = fixturesList.find((m) => m.id === matchId);
    if (!target) return;

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", matchId);

      if (error) {
        showError(`Failed to update match status in Supabase: ${error.message}`);
        return;
      }
    }

    setFixturesList((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, status: newStatus } : m))
    );
    await addAuditLog(
      "UPDATE",
      "matches",
      `Changed status of match ${target.id} (${target.team_a_code} vs ${target.team_b_code}) to ${newStatus}`,
      matchId
    );
    showSuccess(
      `Match status changed to ${newStatus.toUpperCase()} & synced to live portal!`
    );
  };

  const buildDraftMatches = (
    rawRows: Record<string, any>[],
    sportName: string
  ): DraftDrawMatch[] => {
    const codeById: Record<string, string> = {};
    for (const [c, id] of Object.entries(deptIdByCode)) {
      codeById[id] = c;
    }

    return rawRows.map((r) => ({
      id: r.id,
      sport_id: r.sport_id,
      sport_name: sportName,
      bracket_gender: r.bracket_gender,
      stage_label: r.stage_label,
      team_a_id: r.team_a_id ?? null,
      team_b_id: r.team_b_id ?? null,
      team_a_code: r.team_a_id ? codeById[r.team_a_id] || "TEAM" : "TBD",
      team_b_code: r.team_b_id ? codeById[r.team_b_id] || "TEAM" : "TBD",
      winner_id: r.winner_id || null,
      result_note: r.result_note || null,
      team_a_score: r.team_a_score ?? null,
      team_b_score: r.team_b_score ?? null,
      venue: r.venue,
      scheduled_at: r.scheduled_at,
      status: r.status,
      is_locked: !!r.is_locked,
      total_overs: r.total_overs ?? null,
      match_state: r.match_state || null,
    }));
  };

  // Step 1: Generate a Draft Knockout Draw in local state (requires explicit approval before persisting)
  const handleGenerateKnockoutDraw = (e: React.FormEvent) => {
    e.preventDefault();
    if (drawParticipatingDepts.length < 2) {
      showError("Select at least 2 participating departments to generate a Knockout Draw.");
      return;
    }

    const parsedDate = new Date(
      drawDateTime.includes("T") ? drawDateTime : drawDateTime.replace(" ", "T")
    );
    if (isNaN(parsedDate.getTime())) {
      showError("Please enter a valid start date & time for the draw.");
      return;
    }

    setIsGeneratingDraw(true);
    setErrorNotification(null);

    try {
      const targetSport = sportsList.find(
        (s) => s.name.toLowerCase() === drawSportName.toLowerCase() || s.id === drawSportName
      );
      const resolvedSportId = targetSport
        ? targetSport.id
        : `sport-${drawSportName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

      const teamInputs = drawParticipatingDepts.map((code) => ({
        id:
          deptIdByCode[code.toUpperCase()] ||
          `dept-${code.toLowerCase().replace(/\./g, "")}`,
        code,
      }));

      const sportKey = normalizeSportKey(drawSportName);
      const generatedRows = generateKnockoutDraw({
        teams: teamInputs,
        sportId: resolvedSportId,
        sportName: drawSportName,
        bracketGender: drawBracketGender,
        venue: drawVenue,
        scheduledAtIso: parsedDate.toISOString(),
        totalOvers: sportKey === "cricket" ? drawTotalOvers : null,
        shuffle: drawShuffle,
      });

      const draftMatches = buildDraftMatches(generatedRows, drawSportName);

      setDraftDraw({
        sportId: resolvedSportId,
        sportName: drawSportName,
        bracketGender: drawBracketGender,
        venue: drawVenue.trim() || "Main Campus Ground",
        startDateIso: parsedDate.toISOString(),
        totalOvers: sportKey === "cricket" ? drawTotalOvers : null,
        participatingDepts: [...drawParticipatingDepts],
        matches: draftMatches,
      });

      showSuccess(
        `Draft Knockout Draw ready for ${drawSportName} (${drawBracketGender.toUpperCase()}) — review, shuffle, or edit below, then click "Approve & Add to Fixtures".`
      );
    } catch (err: any) {
      showError(err?.message || "Unexpected error generating draft Knockout Draw.");
    } finally {
      setIsGeneratingDraw(false);
    }
  };

  // Shuffle participating teams inside the Draft Bracket Preview
  const handleShuffleDraftDraw = () => {
    if (!draftDraw) return;
    const teamInputs = draftDraw.participatingDepts.map((code) => ({
      id:
        deptIdByCode[code.toUpperCase()] ||
        `dept-${code.toLowerCase().replace(/\./g, "")}`,
      code,
    }));
    const generatedRows = generateKnockoutDraw({
      teams: teamInputs,
      sportId: draftDraw.sportId,
      sportName: draftDraw.sportName,
      bracketGender: draftDraw.bracketGender,
      venue: draftDraw.venue,
      scheduledAtIso: draftDraw.startDateIso,
      totalOvers: draftDraw.totalOvers,
      shuffle: true,
    });
    setDraftDraw({
      ...draftDraw,
      matches: buildDraftMatches(generatedRows, draftDraw.sportName),
    });
    showSuccess(`Reshuffled ${draftDraw.sportName} (${draftDraw.bracketGender.toUpperCase()}) draft matchups.`);
  };

  // Manually edit Team A / Team B inside the Draft Bracket Preview
  const handleEditDraftSlot = (matchId: string, side: "A" | "B", newCode: string) => {
    if (!draftDraw) return;
    const resolveId = (code: string): string | null => {
      if (!code || code === "TBD") return null;
      return (
        deptIdByCode[code.toUpperCase()] ||
        `dept-${code.toLowerCase().replace(/\./g, "")}`
      );
    };

    const nextMatches = draftDraw.matches.map((m) => ({ ...m }));
    const idx = nextMatches.findIndex((m) => m.id === matchId);
    if (idx === -1) return;

    const target = nextMatches[idx];
    const nextACode = side === "A" ? newCode : target.team_a_code;
    const nextBCode = side === "B" ? newCode : target.team_b_code;
    const nextAId = side === "A" ? resolveId(newCode) : target.team_a_id;
    const nextBId = side === "B" ? resolveId(newCode) : target.team_b_id;

    target.team_a_id = nextAId;
    target.team_b_id = nextBId;
    target.team_a_code = nextACode;
    target.team_b_code = nextBCode;

    setDraftDraw({ ...draftDraw, matches: nextMatches });
  };

  // Swap Team A and Team B inside a Draft Bracket match
  const handleSwapDraftTeams = (matchId: string) => {
    if (!draftDraw) return;
    setDraftDraw({
      ...draftDraw,
      matches: draftDraw.matches.map((m) =>
        m.id === matchId
          ? {
              ...m,
              team_a_id: m.team_b_id,
              team_b_id: m.team_a_id,
              team_a_code: m.team_b_code,
              team_b_code: m.team_a_code,
              team_a_score: m.team_b_score,
              team_b_score: m.team_a_score,
            }
          : m
      ),
    });
  };

  // Update stage, venue, or scheduled time inside a Draft Bracket match
  const handleUpdateDraftField = (
    matchId: string,
    field: "stage_label" | "venue" | "scheduled_at",
    value: string
  ) => {
    if (!draftDraw) return;
    setDraftDraw({
      ...draftDraw,
      matches: draftDraw.matches.map((m) =>
        m.id === matchId ? { ...m, [field]: value } : m
      ),
    });
  };

  // Step 2: Explicit Approval -> persist strictly the approved draft matches for that sport & bracket
  const handleApproveDraftDraw = async () => {
    if (!draftDraw) return;

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (!hasSupabaseUrl || !navigator.onLine) {
      showError("Cannot approve draw: Supabase URL is not configured or device is offline.");
      return;
    }

    const existingForSport = fixturesList.filter(
      (f) =>
        (f.sport_id
          ? f.sport_id === draftDraw.sportId
          : f.sport_name.toLowerCase() === draftDraw.sportName.toLowerCase()) &&
        f.bracket_gender === draftDraw.bracketGender
    );

    if (
      !draftDraw.isNextStage &&
      existingForSport.length > 0 &&
      !confirm(
        `${existingForSport.length} existing fixture(s) found for ${draftDraw.sportName} (${draftDraw.bracketGender.toUpperCase()}). Replace them with this approved opening draw?`
      )
    ) {
      return;
    }

    setIsApprovingDraw(true);
    setErrorNotification(null);

    try {
      if (!draftDraw.isNextStage && existingForSport.length > 0) {
        const { error: delErr } = await (supabase as any)
          .from("matches")
          .delete()
          .eq("sport_id", draftDraw.sportId)
          .eq("bracket_gender", draftDraw.bracketGender);

        if (delErr) {
          showError(`Failed to clear old fixtures: ${delErr.message}`);
          return;
        }
      }

      const rowsToInsert = draftDraw.matches.map((m) => ({
        id: m.id,
        sport_id: draftDraw.sportId,
        bracket_gender: draftDraw.bracketGender,
        stage_label: m.stage_label,
        team_a_id: m.team_a_id,
        team_b_id: m.team_b_id,
        venue: m.venue,
        scheduled_at: m.scheduled_at,
        status: m.status,
        team_a_score: m.team_a_score,
        team_b_score: m.team_b_score,
        winner_id: m.winner_id,
        result_note: m.result_note,
        is_locked: m.is_locked,
        total_overs: m.total_overs,
        match_state: m.match_state,
      }));

      let { error: insertErr } = await (supabase as any)
        .from("matches")
        .insert(rowsToInsert);

      if (insertErr && isMissingMatchColumnError(insertErr)) {
        const fallbackRows = rowsToInsert.map(({ total_overs, match_state, ...rest }) => rest);
        const fallbackRes = await (supabase as any)
          .from("matches")
          .insert(fallbackRows);
        insertErr = fallbackRes.error;
      }

      if (insertErr) {
        showError(`Failed to save approved Knockout Draw: ${insertErr.message}`);
        return;
      }

      const newItems: AdminMatchItem[] = draftDraw.matches.map((m) => ({
        id: m.id,
        sport_id: draftDraw.sportId,
        sport_name: draftDraw.sportName,
        bracket_gender: draftDraw.bracketGender,
        stage_label: m.stage_label,
        team_a_id: m.team_a_id,
        team_b_id: m.team_b_id,
        team_a_code: m.team_a_code,
        team_b_code: m.team_b_code,
        winner_id: m.winner_id,
        result_note: m.result_note,
        team_a_score: m.team_a_score,
        team_b_score: m.team_b_score,
        venue: m.venue,
        scheduled_at: m.scheduled_at
          ? new Date(m.scheduled_at).toLocaleDateString() +
            " " +
            new Date(m.scheduled_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "TBD",
        status: m.status,
        is_locked: m.is_locked,
        total_overs: m.total_overs,
        match_state: m.match_state,
      }));

      setFixturesList((prev) => [
        ...newItems,
        ...(draftDraw.isNextStage
          ? prev
          : prev.filter(
              (f) =>
                !(
                  (f.sport_id
                    ? f.sport_id === draftDraw.sportId
                    : f.sport_name.toLowerCase() === draftDraw.sportName.toLowerCase()) &&
                  f.bracket_gender === draftDraw.bracketGender
                )
            )),
      ]);

      // Focus Active Fixtures view on the approved sport & bracket
      setFixturesSportFilter(draftDraw.sportName);
      setFixturesGenderFilter(draftDraw.bracketGender);

      await addAuditLog(
        "INSERT",
        "matches",
        `Approved & published ${draftDraw.sportName} (${draftDraw.bracketGender.toUpperCase()}) Draw (${draftDraw.matches.length} matches)`
      );
      showSuccess(
        `Approved & published ${draftDraw.sportName} (${draftDraw.bracketGender.toUpperCase()}) (${draftDraw.matches.length} fixtures)!`
      );
      setDraftDraw(null);
    } catch (err: any) {
      showError(err?.message || "Unexpected error approving Draw.");
    } finally {
      setIsApprovingDraw(false);
    }
  };

  // Approve & Schedule ONE single match at a time from the Draft Preview
  const handleApproveSingleDraftMatch = async (matchId: string) => {
    if (!draftDraw) return;
    const m = draftDraw.matches.find((row) => row.id === matchId);
    if (!m) return;

    if (!m.team_a_id || !m.team_b_id) {
      showError("Both Team A and Team B must be assigned before approving a match.");
      return;
    }

    setApprovingMatchId(matchId);
    setErrorNotification(null);

    try {
      const rowToInsert = {
        id: m.id,
        sport_id: draftDraw.sportId,
        bracket_gender: draftDraw.bracketGender,
        stage_label: m.stage_label,
        team_a_id: m.team_a_id,
        team_b_id: m.team_b_id,
        venue: m.venue,
        scheduled_at: m.scheduled_at,
        status: m.status,
        team_a_score: m.team_a_score,
        team_b_score: m.team_b_score,
        winner_id: m.winner_id,
        result_note: m.result_note,
        is_locked: m.is_locked,
        total_overs: m.total_overs,
        match_state: m.match_state,
      };

      let { error: insertErr } = await (supabase as any)
        .from("matches")
        .insert([rowToInsert]);

      if (insertErr && isMissingMatchColumnError(insertErr)) {
        const { total_overs, match_state, ...rest } = rowToInsert;
        const fallbackRes = await (supabase as any)
          .from("matches")
          .insert([rest]);
        insertErr = fallbackRes.error;
      }

      if (insertErr) {
        showError(`Failed to approve match: ${insertErr.message}`);
        return;
      }

      const newItem: AdminMatchItem = {
        id: m.id,
        sport_id: draftDraw.sportId,
        sport_name: draftDraw.sportName,
        bracket_gender: draftDraw.bracketGender,
        stage_label: m.stage_label,
        team_a_id: m.team_a_id,
        team_b_id: m.team_b_id,
        team_a_code: m.team_a_code,
        team_b_code: m.team_b_code,
        winner_id: m.winner_id,
        result_note: m.result_note,
        team_a_score: m.team_a_score,
        team_b_score: m.team_b_score,
        venue: m.venue,
        scheduled_at: m.scheduled_at
          ? new Date(m.scheduled_at).toLocaleDateString() +
            " " +
            new Date(m.scheduled_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "TBD",
        status: m.status,
        is_locked: m.is_locked,
        total_overs: m.total_overs,
        match_state: m.match_state,
      };

      setFixturesList((prev) => [newItem, ...prev]);
      setFixturesSportFilter(draftDraw.sportName);
      setFixturesGenderFilter(draftDraw.bracketGender);

      const remaining = draftDraw.matches.filter((row) => row.id !== matchId);
      setDraftDraw(remaining.length > 0 ? { ...draftDraw, matches: remaining } : null);

      await addAuditLog(
        "INSERT",
        "matches",
        `Approved & scheduled single match: ${m.team_a_code} vs ${m.team_b_code} (${draftDraw.sportName} • ${m.stage_label})`
      );
      showSuccess(
        `Scheduled ${m.team_a_code} vs ${m.team_b_code} (${m.stage_label})!`
      );
    } catch (err: any) {
      showError(err?.message || "Unexpected error scheduling match.");
    } finally {
      setApprovingMatchId(null);
    }
  };

  // Unlock the next sequential tournament stage once prerequisite matches are completed & locked
  const handleUnlockNextStage = (sportName: string, bracketGender: "boys" | "girls") => {
    const targetSport = sportsList.find(
      (s) => s.name.toLowerCase() === sportName.toLowerCase() || s.id === sportName
    );
    const resolvedSportId = targetSport
      ? targetSport.id
      : `sport-${sportName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

    const sportMatches = fixturesList.filter(
      (f) =>
        (f.sport_id
          ? f.sport_id === resolvedSportId
          : f.sport_name.toLowerCase() === sportName.toLowerCase()) &&
        f.bracket_gender === bracketGender
    );

    const parsedDate = new Date(
      drawDateTime.includes("T") ? drawDateTime : drawDateTime.replace(" ", "T")
    );
    const baseIso = isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const sportKey = normalizeSportKey(sportName);
    const result = buildNextStageMatches({
      existingMatches: sportMatches.map((m) => ({
        id: m.id,
        stage_label: m.stage_label,
        team_a_id: m.team_a_id,
        team_b_id: m.team_b_id,
        team_a_code: m.team_a_code,
        team_b_code: m.team_b_code,
        winner_id: m.winner_id,
        status: m.status,
        is_locked: m.is_locked,
        match_state: m.match_state,
      })),
      sportId: resolvedSportId,
      sportName,
      bracketGender,
      venue: drawVenue,
      scheduledAtIso: baseIso,
      totalOvers: sportKey === "cricket" ? drawTotalOvers : null,
    });

    if (!result.ready || result.matches.length === 0) {
      showError(result.reason || "Next stage is not ready to unlock yet.");
      return;
    }

    const draftMatches = buildDraftMatches(result.matches, sportName);
    setDraftDraw({
      sportId: resolvedSportId,
      sportName,
      bracketGender,
      venue: drawVenue.trim() || "Main Campus Ground",
      startDateIso: baseIso,
      totalOvers: sportKey === "cricket" ? drawTotalOvers : null,
      participatingDepts: [],
      matches: draftMatches,
      isNextStage: true,
      stageTitle: result.stageTitle,
      bronzeTeam: result.bronzeTeam || null,
    });

    showSuccess(
      `${result.stageTitle} — review venue & time below and approve one match at a time.`
    );
  };

  // Helper to apply progression updates in local state after Supabase propagation
  const applyLocalProgression = (
    matchId: string,
    winnerId: string,
    winnerCode: string,
    loserId: string | null,
    loserCode: string | null,
    currentMeta: any
  ) => {
    const bracket = currentMeta?.bracket || {};
    setFixturesList((prev) =>
      prev.map((m) => {
        if (bracket.nextMatchId && m.id === bracket.nextMatchId) {
          return bracket.nextMatchSlot === "A"
            ? { ...m, team_a_id: winnerId, team_a_code: winnerCode }
            : { ...m, team_b_id: winnerId, team_b_code: winnerCode };
        }
        if (bracket.loserNextMatchId && m.id === bracket.loserNextMatchId && loserId && loserCode) {
          return bracket.loserNextMatchSlot === "A"
            ? { ...m, team_a_id: loserId, team_a_code: loserCode }
            : { ...m, team_b_id: loserId, team_b_code: loserCode };
        }
        return m;
      })
    );
  };

  // Edit Team A / Team B slot before a match starts
  const handleUpdateMatchSlot = async (
    matchId: string,
    side: "A" | "B",
    newCode: string
  ) => {
    const target = fixturesList.find((m) => m.id === matchId);
    if (!target) return;

    const resolveId = (code: string): string | null => {
      if (!code || code === "TBD") return null;
      return (
        deptIdByCode[code.toUpperCase()] ||
        `dept-${code.toLowerCase().replace(/\./g, "")}`
      );
    };

    const nextACode = side === "A" ? newCode : target.team_a_code;
    const nextBCode = side === "B" ? newCode : target.team_b_code;
    const nextAId = side === "A" ? resolveId(newCode) : target.team_a_id ?? resolveId(target.team_a_code);
    const nextBId = side === "B" ? resolveId(newCode) : target.team_b_id ?? resolveId(target.team_b_code);

    const updatePayload: Record<string, any> = {
      team_a_id: nextAId,
      team_b_id: nextBId,
      updated_at: new Date().toISOString(),
    };

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update(updatePayload)
        .eq("id", matchId);

      if (error) {
        showError(`Failed to update match slot: ${error.message}`);
        return;
      }
    }

    setFixturesList((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? {
              ...m,
              team_a_id: nextAId,
              team_b_id: nextBId,
              team_a_code: nextACode,
              team_b_code: nextBCode,
            }
          : m
      )
    );

    showSuccess(`Updated matchup to ${nextACode} vs ${nextBCode}.`);
  };

  // Swap Team A and Team B slots on a scheduled match
  const handleSwapMatchTeams = async (matchId: string) => {
    const target = fixturesList.find((m) => m.id === matchId);
    if (!target || target.status !== "scheduled") return;

    const nextAId = target.team_b_id ?? null;
    const nextBId = target.team_a_id ?? null;

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update({
          team_a_id: nextAId,
          team_b_id: nextBId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", matchId);

      if (error) {
        showError(`Failed to swap teams: ${error.message}`);
        return;
      }
    }

    setFixturesList((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? {
              ...m,
              team_a_id: nextAId,
              team_b_id: nextBId,
              team_a_code: target.team_b_code,
              team_b_code: target.team_a_code,
            }
          : m
      )
    );
    showSuccess(`Swapped slots: ${target.team_b_code} vs ${target.team_a_code}.`);
  };

  // One-click Declare Walkover (W/O) and auto-advance winner (and Semifinal loser to 3rd Place)
  const handleDeclareWalkover = async (matchId: string, winnerSide: "A" | "B") => {
    const target = fixturesList.find((m) => m.id === matchId);
    if (!target) return;

    const resolveId = (code: string, existing?: string | null): string | null => {
      if (existing) return existing;
      if (!code || code === "TBD") return null;
      return (
        deptIdByCode[code.toUpperCase()] ||
        `dept-${code.toLowerCase().replace(/\./g, "")}`
      );
    };

    const teamAId = resolveId(target.team_a_code, target.team_a_id);
    const teamBId = resolveId(target.team_b_code, target.team_b_id);

    const winnerId = winnerSide === "A" ? teamAId : teamBId;
    const winnerCode = winnerSide === "A" ? target.team_a_code : target.team_b_code;
    const loserId = winnerSide === "A" ? teamBId : teamAId;
    const loserCode = winnerSide === "A" ? target.team_b_code : target.team_a_code;

    if (!winnerId || winnerCode === "TBD") {
      showError("Cannot declare Walkover for an unassigned TBD slot.");
      return;
    }

    const nextMatchState = {
      ...(target.match_state || {}),
      bracket: {
        ...(target.match_state?.bracket || {}),
        isWalkover: true,
      },
    };

    const resultNote = `${winnerCode} won by Walkover (W/O)`;
    const teamAScore = winnerSide === "A" ? "W/O" : "DNS";
    const teamBScore = winnerSide === "B" ? "W/O" : "DNS";

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any)
        .from("matches")
        .update({
          status: "completed",
          is_locked: true,
          winner_id: winnerId,
          team_a_score: teamAScore,
          team_b_score: teamBScore,
          result_note: resultNote,
          match_state: nextMatchState,
          updated_at: new Date().toISOString(),
        })
        .eq("id", matchId);

      if (error) {
        showError(`Failed to declare Walkover: ${error.message}`);
        return;
      }

      await propagateMatchProgression(supabase, matchId, winnerId, loserId);
    }

    setFixturesList((prev) =>
      prev.map((m) =>
        m.id === matchId
          ? {
              ...m,
              status: "completed",
              is_locked: true,
              winner_id: winnerId,
              team_a_score: teamAScore,
              team_b_score: teamBScore,
              result_note: resultNote,
              match_state: nextMatchState,
            }
          : m
      )
    );

    applyLocalProgression(
      matchId,
      winnerId,
      winnerCode,
      loserId,
      loserCode !== "TBD" ? loserCode : null,
      target.match_state
    );
    setWalkoverPickerMatchId(null);

    await addAuditLog(
      "UPDATE",
      "matches",
      `Declared Walkover (W/O) in ${target.sport_name} (${target.stage_label}): ${winnerCode} advanced`,
      matchId
    );
    showSuccess(`Walkover declared! ${winnerCode} advances automatically.`);
  };

  // Delete fixture (Super Admin / Sports Coordinator)
  const handleDeleteFixture = async (matchId: string) => {
    if (currentUserRole !== "super_admin" && currentUserRole !== "sports_coordinator") {
      showError("Only Sports Coordinators or Super Admin can remove fixtures.");
      return;
    }

    const target = fixturesList.find((m) => m.id === matchId);
    if (!target) return;

    if (
      !confirm(
        `Remove fixture "${target.team_a_code} vs ${target.team_b_code} (${target.sport_name} • ${target.stage_label})"? Any linked podium results for this match will also be cleaned up. This cannot be undone.`
      )
    ) {
      return;
    }

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const res = await deleteFixtureSafely(supabase, {
        id: target.id,
        sport_id: target.sport_id,
        sport_name: target.sport_name,
        bracket_gender: target.bracket_gender,
        stage_label: target.stage_label,
      });

      if (!res.ok) {
        showError(`Failed to delete fixture in Supabase: ${res.error}`);
        return;
      }
    }

    setFixturesList((prev) => prev.filter((m) => m.id !== matchId));
    await addAuditLog(
      "DELETE",
      "matches",
      `Deleted match ${target.id} (${target.team_a_code} vs ${target.team_b_code})`,
      matchId
    );
    showSuccess(`Removed fixture ${target.team_a_code} vs ${target.team_b_code} (${target.sport_name}).`);
  };

  // Add Sport handler (persists to Supabase public.sports)
  const handleAddSport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSportName.trim()) return;

    const cleanName = newSportName.trim();
    const newSp: Sport = {
      id: `sport-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`,
      name: cleanName,
      category_group: newSportCategory,
      gender_category: newSportGender,
      format_type: newSportFormat,
      scoring_unit: newSportScoringUnit,
      win_pts: newSportWinPts,
      draw_pts: newSportDrawPts,
      loss_pts: newSportLossPts,
      podium_1st_pts: newSportPodium1st,
      podium_2nd_pts: newSportPodium2nd,
      podium_3rd_pts: newSportPodium3rd,
      playing_squad_size: newSportSquadSize,
      bench_squad_size: newSportBenchSize,
      reporting_mins_before: newSportReportingMins,
      rules_summary: newSportRulesSummary.trim() || null,
    };

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      const { error } = await (supabase as any).from("sports").insert(newSp);
      if (error) {
        showError(`Failed to save sport to Supabase: ${error.message}`);
        return;
      }
    }

    setSportsList((prev) => [...prev, newSp]);
    await addAuditLog(
      "INSERT",
      "sports",
      `Added new sports event: ${newSp.name} (${newSp.category_group}, ${newSp.gender_category})`,
      newSp.id
    );
    setNewSportName("");
    setNewSportRulesSummary("");
    showSuccess(`New event "${newSp.name}" saved to database & official AITM sports calendar!`);
  };

  // Update Sport Bracket Placement (Boys / Girls / Both Common)
  const updateSportBracket = async (
    sportId: string,
    nextGender: "boys" | "girls" | "both"
  ) => {
    const targetSport = sportsList.find((s) => s.id === sportId);
    if (!targetSport || targetSport.gender_category === nextGender) return;

    setUpdatingSportBracketId(sportId);
    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (hasSupabaseUrl && navigator.onLine) {
        const { error } = await (supabase as any)
          .from("sports")
          .update({
            gender_category: nextGender,
            updated_at: new Date().toISOString(),
          })
          .eq("id", sportId);

        if (error) {
          const msg = (error.message || "").toLowerCase();
          if (msg.includes("policy") || msg.includes("permission") || msg.includes("rls")) {
            showError(
              `Permission denied updating sport brackets: ${error.message}. Run supabase/admin_sport_brackets.sql in Supabase SQL Editor so both Super Admins and Admins can configure brackets.`
            );
          } else {
            showError(`Failed to update bracket placement in Supabase: ${error.message}`);
          }
          return;
        }
      }

      setSportsList((prev) =>
        prev.map((s) => (s.id === sportId ? { ...s, gender_category: nextGender } : s))
      );

      const bracketLabel =
        nextGender === "both"
          ? "Both / Common (Boys & Girls)"
          : nextGender === "boys"
          ? "Boys Bracket Only"
          : "Girls Bracket Only";

      await addAuditLog(
        "UPDATE",
        "sports",
        `Updated bracket placement for ${targetSport.name} -> ${bracketLabel}`,
        sportId
      );
      showSuccess(`${targetSport.name} moved to ${bracketLabel}.`);
    } finally {
      setUpdatingSportBracketId(null);
    }
  };

  const fixtureBracketSports = sportsList.filter((sp) =>
    isSportEnabledForBracket(sp, fixBracketGender)
  );

  const selectedFixSport =
    sportsList.find(
      (sp) => sp.name.toLowerCase() === fixSportName.toLowerCase() || sp.id === fixSportName
    ) || null;
  const isAthleticsFixSport =
    selectedFixSport?.format_type === "podium_heat" ||
    selectedFixSport?.category_group === "track" ||
    selectedFixSport?.category_group === "field";

  const drawBracketSports = sportsList.filter(
    (sp) =>
      sp.format_type !== "podium_heat" &&
      sp.category_group !== "track" &&
      sp.category_group !== "field" &&
      isSportEnabledForBracket(sp, drawBracketGender)
  );

  useEffect(() => {
    const enabled = sportsList.filter((sp) =>
      isSportEnabledForBracket(sp, fixBracketGender)
    );
    if (enabled.length > 0 && !enabled.some((sp) => sp.name === fixSportName)) {
      setFixSportName(enabled[0].name);
    }
  }, [fixBracketGender, sportsList, fixSportName]);

  useEffect(() => {
    const enabledDraw = sportsList.filter(
      (sp) =>
        sp.format_type !== "podium_heat" &&
        sp.category_group !== "track" &&
        sp.category_group !== "field" &&
        isSportEnabledForBracket(sp, drawBracketGender)
    );
    if (enabledDraw.length > 0 && !enabledDraw.some((sp) => sp.name === drawSportName)) {
      setDrawSportName(enabledDraw[0].name);
    }
  }, [drawBracketGender, sportsList, drawSportName]);

  // Save Podium results handler
  const handleSavePodium = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goldDept || !silverDept || !bronzeDept) {
      showError("Please select departments for Gold, Silver, and Bronze positions.");
      return;
    }
    if (!goldAthlete.trim() || !silverAthlete.trim() || !bronzeAthlete.trim()) {
      showError("Please fill in athlete / team captain names for all three podium positions.");
      return;
    }

    const targetSport = sportsList.find(
      (s) => s.name.toLowerCase() === podiumSport.toLowerCase() || s.id === podiumSport
    );
    const sportId = targetSport ? targetSport.id : podiumSport.toLowerCase().replace(/\s+/g, "-");

    const podiumEntries = [
      {
        sport_id: sportId,
        bracket_gender: podiumGender,
        position: 1,
        department_id: deptIdByCode[goldDept.toUpperCase()] || goldDept,
        athlete_name: goldAthlete.trim(),
        mark_metric: goldMark.trim() || null,
        awarded_pts: 10,
      },
      {
        sport_id: sportId,
        bracket_gender: podiumGender,
        position: 2,
        department_id: deptIdByCode[silverDept.toUpperCase()] || silverDept,
        athlete_name: silverAthlete.trim(),
        mark_metric: silverMark.trim() || null,
        awarded_pts: 8,
      },
      {
        sport_id: sportId,
        bracket_gender: podiumGender,
        position: 3,
        department_id: deptIdByCode[bronzeDept.toUpperCase()] || bronzeDept,
        athlete_name: bronzeAthlete.trim(),
        mark_metric: bronzeMark.trim() || null,
        awarded_pts: 5,
      },
    ];

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      try {
        const { error } = await (supabase as any).from("podium_results").upsert(podiumEntries, {
          onConflict: "sport_id,bracket_gender,position",
        });
        if (error) {
          showError(`Failed to sync podium results to Supabase: ${error.message}`);
          return;
        }
      } catch (err: any) {
        showError(err?.message || "Failed to sync podium results to Supabase.");
        return;
      }
    }

    await addAuditLog(
      "INSERT",
      "podium_results",
      `Recorded podium for ${podiumSport} (${podiumGender}): 1st ${goldDept} (${goldAthlete} - 10 pts), 2nd ${silverDept} (${silverAthlete} - 8 pts), 3rd ${bronzeDept} (${bronzeAthlete} - 5 pts)`,
      sportId
    );

    showSuccess(
      `Podium results for ${podiumSport} (${podiumGender}) recorded.`
    );
    setGoldDept("");
    setGoldAthlete("");
    setGoldMark("");
    setSilverDept("");
    setSilverAthlete("");
    setSilverMark("");
    setBronzeDept("");
    setBronzeAthlete("");
    setBronzeMark("");
  };

  // Strictly scope Department Match Players to `userDepartment` for Departmental Admins
  const activePlayerDeptCode =
    currentUserRole === "admin" ? userDepartment : playerMgrSuperDept;

  const deptScopedMatches = fixturesList.filter(
    (f) =>
      f.team_a_code === activePlayerDeptCode ||
      f.team_b_code === activePlayerDeptCode
  );

  // Auto-select first match for the active department when switching to Players tab or department
  useEffect(() => {
    if (activeTab !== "players") return;
    if (
      deptScopedMatches.length > 0 &&
      !deptScopedMatches.some((m) => m.id === playerMgrMatchId)
    ) {
      setPlayerMgrMatchId(deptScopedMatches[0].id);
    } else if (deptScopedMatches.length === 0 && playerMgrMatchId) {
      setPlayerMgrMatchId("");
    }
  }, [activeTab, activePlayerDeptCode, fixturesList.length]);

  // Load department roster + selected match lineup when in Players tab
  useEffect(() => {
    if (activeTab !== "players") return;
    const activeDeptId =
      deptIdByCode[activePlayerDeptCode.toUpperCase()] ||
      `dept-${activePlayerDeptCode.toLowerCase().replace(/\./g, "")}`;

    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");
    if (!hasSupabaseUrl || !navigator.onLine) return;

    let cancelled = false;
    async function loadDeptPlayersAndLineup() {
      setIsLoadingMatchPlayers(true);
      try {
        const { data: playersData } = await (supabase as any)
          .from("players")
          .select("id, full_name, roll_no, academic_year, gender, jersey_no, default_role")
          .eq("department_id", activeDeptId)
          .order("full_name", { ascending: true });

        if (!cancelled && playersData) {
          setDeptPlayersList(playersData);
        }

        if (playerMgrMatchId) {
          const { data: lineupData } = await (supabase as any)
            .from("match_lineups")
            .select("id, player_id, position, is_captain, player:players(full_name, roll_no)")
            .eq("match_id", playerMgrMatchId)
            .eq("department_id", activeDeptId);

          if (!cancelled && lineupData) {
            setMatchLineupRows(
              lineupData.map((row: any) => ({
                id: row.id,
                player_id: row.player_id,
                full_name: row.player?.full_name || "Player",
                roll_no: row.player?.roll_no || "—",
                position: row.position || null,
                is_captain: !!row.is_captain,
              }))
            );
          }
        } else if (!cancelled) {
          setMatchLineupRows([]);
        }
      } finally {
        if (!cancelled) setIsLoadingMatchPlayers(false);
      }
    }

    loadDeptPlayersAndLineup();
    return () => {
      cancelled = true;
    };
  }, [activeTab, activePlayerDeptCode, playerMgrMatchId, deptIdByCode]);

  const handleAddPlayerToMatchLineup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerMgrMatchId) {
      showError("Please select one of your department's matches first.");
      return;
    }
    const trimmedName = newPlayerName.trim();
    const trimmedRoll = newPlayerRollNo.trim().toUpperCase();
    if (!trimmedName || !trimmedRoll) {
      showError("Player name and roll number are required.");
      return;
    }

    const selectedMatch = deptScopedMatches.find((m) => m.id === playerMgrMatchId);
    if (!selectedMatch) {
      showError("Unauthorized: You can only manage players for your own department's matches.");
      return;
    }

    const activeDeptId =
      deptIdByCode[activePlayerDeptCode.toUpperCase()] ||
      `dept-${activePlayerDeptCode.toLowerCase().replace(/\./g, "")}`;

    setIsSavingPlayer(true);
    setErrorNotification(null);

    try {
      // 1. Check if player with this roll_no already exists
      const { data: existingPlayer } = await (supabase as any)
        .from("players")
        .select("id, department_id, full_name, roll_no, academic_year, gender, default_role")
        .eq("roll_no", trimmedRoll)
        .maybeSingle();

      if (existingPlayer && existingPlayer.department_id !== activeDeptId) {
        showError(`Roll number ${trimmedRoll} belongs to another department.`);
        return;
      }

      let playerId = existingPlayer?.id as string | undefined;

      if (!playerId) {
        const { data: createdPlayer, error: createErr } = await (supabase as any)
          .from("players")
          .insert({
            full_name: trimmedName,
            roll_no: trimmedRoll,
            department_id: activeDeptId,
            academic_year: newPlayerYear,
            gender: selectedMatch.bracket_gender,
            default_role: newPlayerPosition.trim() || null,
          })
          .select()
          .single();

        if (createErr) {
          showError(`Failed to register player: ${createErr.message}`);
          return;
        }
        playerId = createdPlayer.id;
        setDeptPlayersList((prev) =>
          [...prev, createdPlayer].sort((a, b) => a.full_name.localeCompare(b.full_name))
        );
      }

      // 2. Assign player to match_lineups
      const { data: lineupRow, error: lineupErr } = await (supabase as any)
        .from("match_lineups")
        .upsert(
          {
            match_id: playerMgrMatchId,
            player_id: playerId,
            department_id: activeDeptId,
            is_starting: true,
            is_captain: newPlayerIsCaptain,
            position: newPlayerPosition.trim() || null,
          },
          { onConflict: "match_id,player_id" }
        )
        .select()
        .single();

      if (lineupErr) {
        showError(`Failed to add player to match lineup: ${lineupErr.message}`);
        return;
      }

      setMatchLineupRows((prev) => {
        const filtered = prev.filter((r) => r.player_id !== playerId);
        return [
          ...filtered,
          {
            id: lineupRow.id,
            player_id: playerId!,
            full_name: existingPlayer?.full_name || trimmedName,
            roll_no: trimmedRoll,
            position: newPlayerPosition.trim() || null,
            is_captain: newPlayerIsCaptain,
          },
        ];
      });

      await addAuditLog(
        "INSERT",
        "match_lineups",
        `Added ${trimmedName} (${trimmedRoll}) to ${activePlayerDeptCode} lineup for ${selectedMatch.sport_name}`,
        playerMgrMatchId
      );

      setNewPlayerName("");
      setNewPlayerRollNo("");
      setNewPlayerPosition("");
      setNewPlayerIsCaptain(false);
      showSuccess(`Added ${trimmedName} (${trimmedRoll}) to ${activePlayerDeptCode} match lineup.`);
    } finally {
      setIsSavingPlayer(false);
    }
  };

  const handleQuickAddExistingPlayer = async (player: {
    id: string;
    full_name: string;
    roll_no: string;
    default_role?: string | null;
  }) => {
    if (!playerMgrMatchId) return;
    const activeDeptId =
      deptIdByCode[activePlayerDeptCode.toUpperCase()] ||
      `dept-${activePlayerDeptCode.toLowerCase().replace(/\./g, "")}`;

    const { data: lineupRow, error } = await (supabase as any)
      .from("match_lineups")
      .upsert(
        {
          match_id: playerMgrMatchId,
          player_id: player.id,
          department_id: activeDeptId,
          is_starting: true,
          is_captain: false,
          position: player.default_role || null,
        },
        { onConflict: "match_id,player_id" }
      )
      .select()
      .single();

    if (error) {
      showError(`Failed to add player: ${error.message}`);
      return;
    }

    setMatchLineupRows((prev) => [
      ...prev.filter((r) => r.player_id !== player.id),
      {
        id: lineupRow.id,
        player_id: player.id,
        full_name: player.full_name,
        roll_no: player.roll_no,
        position: player.default_role || null,
        is_captain: false,
      },
    ]);
    showSuccess(`Added ${player.full_name} to match lineup.`);
  };

  const handleRemovePlayerFromLineup = async (lineupId: string) => {
    const activeDeptId =
      deptIdByCode[activePlayerDeptCode.toUpperCase()] ||
      `dept-${activePlayerDeptCode.toLowerCase().replace(/\./g, "")}`;

    const { error } = await (supabase as any)
      .from("match_lineups")
      .delete()
      .eq("id", lineupId)
      .eq("department_id", activeDeptId);

    if (error) {
      showError(`Failed to remove player: ${error.message}`);
      return;
    }

    setMatchLineupRows((prev) => prev.filter((r) => r.id !== lineupId));
    showSuccess("Removed player from match lineup.");
  };

  // Load saved department teams from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = JSON.parse(localStorage.getItem("ashoka_dept_teams_v1") || "[]");
      if (Array.isArray(saved)) {
        setUploadedDeptTeams(saved);
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  const persistUploadedTeams = (next: typeof uploadedDeptTeams) => {
    setUploadedDeptTeams(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("ashoka_dept_teams_v1", JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    }
  };

  // Register any players that include a roll number in "Name (ROLL)" or "Name - ROLL" format
  const syncParsedPlayersToSupabase = async (
    playerEntries: string[],
    deptCode: string,
    bracketGender: "boys" | "girls"
  ) => {
    const hasSupabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");
    if (!hasSupabaseUrl || !navigator.onLine) return;

    const activeDeptId =
      deptIdByCode[deptCode.toUpperCase()] ||
      `dept-${deptCode.toLowerCase().replace(/\./g, "")}`;

    for (const rawEntry of playerEntries) {
      const matchParen = rawEntry.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      const matchDash = rawEntry.match(/^(.+?)\s*-\s*([A-Z0-9]+)\s*$/i);
      const name = (matchParen?.[1] || matchDash?.[1] || "").trim();
      const roll = (matchParen?.[2] || matchDash?.[2] || "").trim().toUpperCase();
      if (!name || !roll) continue;

      try {
        const { data: existing } = await (supabase as any)
          .from("players")
          .select("id")
          .eq("roll_no", roll)
          .maybeSingle();

        if (!existing) {
          const { data: inserted } = await (supabase as any)
            .from("players")
            .insert({
              full_name: name,
              roll_no: roll,
              department_id: activeDeptId,
              academic_year: "2nd Year",
              gender: bracketGender,
            })
            .select("id, full_name, roll_no, academic_year, gender, jersey_no, default_role")
            .maybeSingle();

          if (inserted) {
            setDeptPlayersList((prev) =>
              [...prev, inserted].sort((a, b) => a.full_name.localeCompare(b.full_name))
            );
          }
        }
      } catch {
        // Continue with remaining players
      }
    }
  };

  const handleUploadSingleDeptTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = teamUploadName.trim();
    if (!trimmedName) {
      showError("Please enter a team / squad name.");
      return;
    }

    const parsedPlayers = teamUploadPlayersText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setIsUploadingTeams(true);
    try {
      await syncParsedPlayersToSupabase(parsedPlayers, activePlayerDeptCode, teamUploadBracket);

      const newTeam = {
        id: `team-${Date.now()}`,
        department_code: activePlayerDeptCode,
        sport_name: teamUploadSport,
        bracket_gender: teamUploadBracket,
        team_name: trimmedName,
        players: parsedPlayers,
        created_at: new Date().toLocaleDateString(),
      };

      persistUploadedTeams([newTeam, ...uploadedDeptTeams]);
      await addAuditLog(
        "INSERT",
        "department_teams",
        `Uploaded ${activePlayerDeptCode} team "${trimmedName}" for ${teamUploadSport} (${teamUploadBracket.toUpperCase()}) with ${parsedPlayers.length} player(s)`
      );

      setTeamUploadName("");
      setTeamUploadPlayersText("");
      showSuccess(`Uploaded ${activePlayerDeptCode} team "${trimmedName}" for ${teamUploadSport}.`);
    } finally {
      setIsUploadingTeams(false);
    }
  };

  const handleBulkTeamsCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setBulkTeamsText(text);
      showSuccess(`Loaded "${file.name}" — click Upload Bulk Teams to save.`);
    } catch {
      showError("Unable to read the selected file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleUploadBulkDeptTeams = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkTeamsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      showError("Paste or upload at least one team row.");
      return;
    }

    setIsUploadingTeams(true);
    try {
      const newEntries: typeof uploadedDeptTeams = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Skip header row if present
        if (i === 0 && line.toLowerCase().startsWith("sport")) continue;

        const parts = line.split(",").map((p) => p.trim());
        if (parts.length < 3) continue;

        const sportName = parts[0] || teamUploadSport;
        const bracketRaw = (parts[1] || "boys").toLowerCase();
        const bracketGender: "boys" | "girls" =
          bracketRaw.includes("girl") ? "girls" : "boys";
        const teamName = parts[2];
        const playersRaw = parts.slice(3).join(",");
        const players = playersRaw
          ? playersRaw
              .split(/[;|]+/)
              .map((p) => p.trim())
              .filter(Boolean)
          : [];

        if (!teamName) continue;

        await syncParsedPlayersToSupabase(players, activePlayerDeptCode, bracketGender);

        newEntries.push({
          id: `team-${Date.now()}-${i}`,
          department_code: activePlayerDeptCode,
          sport_name: sportName,
          bracket_gender: bracketGender,
          team_name: teamName,
          players,
          created_at: new Date().toLocaleDateString(),
        });
      }

      if (newEntries.length === 0) {
        showError("No valid rows found. Format: Sport, Bracket, Team Name, Player1; Player2");
        return;
      }

      persistUploadedTeams([...newEntries, ...uploadedDeptTeams]);
      await addAuditLog(
        "INSERT",
        "department_teams",
        `Bulk uploaded ${newEntries.length} team(s) for ${activePlayerDeptCode}`
      );

      setBulkTeamsText("");
      showSuccess(`Uploaded ${newEntries.length} team(s) for ${activePlayerDeptCode}.`);
    } finally {
      setIsUploadingTeams(false);
    }
  };

  const handleDeleteUploadedTeam = (teamId: string) => {
    const next = uploadedDeptTeams.filter((t) => t.id !== teamId);
    persistUploadedTeams(next);
    showSuccess("Removed team entry.");
  };

  // Official Directives persistence & sync helpers
  const persistDirectivesLocally = (next: OfficialDirectiveItem[]) => {
    setDirectivesList(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(DIRECTIVES_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event(DIRECTIVES_UPDATED_EVENT));
      } catch {}
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function fetchDirectives() {
      setIsLoadingDirectives(true);
      const hasSupabaseUrl =
        !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (hasSupabaseUrl && navigator.onLine) {
        try {
          const { data, error } = await (supabase as any)
            .from("announcements")
            .select("id, message, tag, is_active, created_by, created_at")
            .order("created_at", { ascending: false });

          if (!cancelled && !error && Array.isArray(data)) {
            setDirectivesList(data);
            if (typeof window !== "undefined") {
              try {
                localStorage.setItem(DIRECTIVES_STORAGE_KEY, JSON.stringify(data));
              } catch {}
            }
            setIsLoadingDirectives(false);
            return;
          }
        } catch {
          // Fall back to localStorage below
        }
      }

      if (!cancelled && typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem(DIRECTIVES_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              setDirectivesList(parsed);
            }
          }
        } catch {}
      }
      if (!cancelled) setIsLoadingDirectives(false);
    }

    fetchDirectives();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreateDirective = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMsg = newDirectiveMessage.trim();
    const trimmedTag = newDirectiveTag.trim() || "Update";
    if (!trimmedMsg) {
      showError("Please enter an official directive message.");
      return;
    }

    setIsSavingDirective(true);
    setErrorNotification(null);

    const hasSupabaseUrl =
      !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    try {
      let createdItem: OfficialDirectiveItem = {
        id: `dir-${Date.now()}`,
        message: trimmedMsg,
        tag: trimmedTag,
        is_active: true,
        created_by: currentUserName,
        created_at: new Date().toISOString(),
      };

      if (hasSupabaseUrl && navigator.onLine) {
        const { data, error } = await (supabase as any)
          .from("announcements")
          .insert({
            message: trimmedMsg,
            tag: trimmedTag,
            is_active: true,
            created_by: currentUserName,
          })
          .select("id, message, tag, is_active, created_by, created_at")
          .single();

        if (!error && data) {
          createdItem = data;
        }
      }

      persistDirectivesLocally([createdItem, ...directivesList]);
      await addAuditLog(
        "INSERT",
        "announcements",
        `Published Official Directive [${trimmedTag}]: ${trimmedMsg}`
      );
      setNewDirectiveMessage("");
      setNewDirectiveTag("Update");
      showSuccess("Published Official Directive to the Home banner.");
    } finally {
      setIsSavingDirective(false);
    }
  };

  const handleSaveDirectiveEdit = async (id: string) => {
    const trimmedMsg = editingDirectiveMsg.trim();
    const trimmedTag = editingDirectiveTag.trim() || "Update";
    if (!trimmedMsg) {
      showError("Directive message cannot be empty.");
      return;
    }

    const hasSupabaseUrl =
      !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      await (supabase as any)
        .from("announcements")
        .update({
          message: trimmedMsg,
          tag: trimmedTag,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
    }

    const next = directivesList.map((d) =>
      d.id === id ? { ...d, message: trimmedMsg, tag: trimmedTag } : d
    );
    persistDirectivesLocally(next);
    setEditingDirectiveId(null);
    setEditingDirectiveMsg("");
    showSuccess("Updated Official Directive.");
  };

  const handleToggleDirectiveActive = async (item: OfficialDirectiveItem) => {
    const nextActive = !item.is_active;
    const hasSupabaseUrl =
      !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      await (supabase as any)
        .from("announcements")
        .update({
          is_active: nextActive,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.id);
    }

    const next = directivesList.map((d) =>
      d.id === item.id ? { ...d, is_active: nextActive } : d
    );
    persistDirectivesLocally(next);
    showSuccess(nextActive ? "Directive activated on Home banner." : "Directive paused.");
  };

  const handleDeleteDirective = async (item: OfficialDirectiveItem) => {
    if (!confirm("Delete this Official Directive?")) return;

    const hasSupabaseUrl =
      !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

    if (hasSupabaseUrl && navigator.onLine) {
      await (supabase as any).from("announcements").delete().eq("id", item.id);
    }

    const next = directivesList.filter((d) => d.id !== item.id);
    persistDirectivesLocally(next);
    await addAuditLog("DELETE", "announcements", `Deleted Official Directive (${item.id})`);
    showSuccess("Deleted Official Directive.");
  };

  const pendingRequests = officialsList.filter((o) => o.approval_status === "pending");
  const pendingAdminCount = pendingRequests.filter(
    (o) => o.role === "admin" || o.role === "sports_coordinator"
  ).length;
  const pendingScorerCount = pendingRequests.filter((o) => o.role === "scorer").length;
  const approvedOfficials = officialsList.filter((o) => o.approval_status === "approved");

  if (hasAuthSession === null) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-6 bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="w-7 h-7 animate-spin text-[#1E3A8A]" />
          <p className="text-xs font-semibold">Verifying official Supabase session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthorized || !hasAuthSession) {
    return (
      <div className="min-h-[78vh] flex items-center justify-center p-4 sm:p-6 bg-[#F8FAFC]">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 shadow-sm space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1E3A8A] border border-blue-200 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-extrabold text-[#0F172A] tracking-tight">
              Official Sign-In Required
            </h2>
            <p className="text-xs text-[#475569] leading-relaxed">
              The Admin &amp; Coordinator Console is restricted to approved Sports Coordinators, Department Coordinators, and the Super Admin.
            </p>
          </div>

          {authGateMessage && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{authGateMessage}</span>
            </div>
          )}

          {adminLoginError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{adminLoginError}</span>
            </div>
          )}

          {adminLoginWarning && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{adminLoginWarning}</span>
            </div>
          )}

          {adminLoginSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{adminLoginSuccess}</span>
            </div>
          )}

          <form onSubmit={handleAdminSignIn} className="space-y-3.5">
            <div className="space-y-1">
              <label
                htmlFor="admin-login-email"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-600"
              >
                Official Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-login-email"
                  type="email"
                  required
                  value={adminLoginEmail}
                  onChange={(e) => setAdminLoginEmail(e.target.value)}
                  placeholder="coordinator@aitm.ac.in"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                />
              </div>
            </div>

            {!showAdminForgotPassword && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-login-password"
                    className="block text-[11px] font-bold uppercase tracking-wider text-slate-600"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminForgotPassword(true);
                      setAdminLoginError(null);
                      setAdminLoginWarning(null);
                    }}
                    className="text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-login-password"
                    type="password"
                    required
                    value={adminLoginPassword}
                    onChange={(e) => setAdminLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>
            )}

            {showAdminForgotPassword ? (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={adminResetSending}
                  onClick={handleAdminForgotPassword}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold hover:bg-[#1E3A8A]/90 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {adminResetSending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Sending Reset Link...
                    </>
                  ) : (
                    "Send Password Reset Email"
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdminForgotPassword(false)}
                  className="w-full py-2 px-4 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition-colors"
                >
                  Back to Password Sign-In
                </button>
              </div>
            ) : (
              <button
                type="submit"
                disabled={adminLoginLoading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold hover:bg-[#1E3A8A]/90 transition-colors shadow-xs flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {adminLoginLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  "Sign In as Official"
                )}
              </button>
            )}
          </form>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link href="/login" className="text-slate-500 hover:text-[#1E3A8A] font-semibold">
              Need an account? Request Access
            </Link>
            <Link href="/" className="text-[#1E3A8A] hover:underline font-semibold">
              ← Live Scores
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706] mb-1">
            <Shield className="w-4 h-4" />
            Ashoka Institute SAC Administration • Session 2026–27
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
            {currentUserRole === "super_admin"
              ? "Sports Council Super Admin Portal"
              : currentUserRole === "sports_coordinator"
              ? "Sports Coordinator Scheduling & Fixtures Panel"
              : `Department Coordinator Portal (${userDepartment})`}
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
            {currentUserRole === "admin"
              ? `Manage ${userDepartment} student athletes, assign upcoming match squads, and view pre-match reminders.`
              : "Schedule fixtures, edit venues/timings, manage brackets, lock/unlock matches, and send pre-match reminders."}
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {(currentUserRole === "super_admin" ||
              currentUserRole === "sports_coordinator" ||
              currentUserRole === "admin") && (
              <Link
                href="/scorer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#DC2626] hover:bg-[#DC2626]/90 text-white shadow-xs transition-colors"
                title="Open Live Scorer Panel"
              >
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Scorer Panel</span>
              </Link>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide border shadow-2xs ${
                currentUserRole === "super_admin"
                  ? "bg-amber-100 text-amber-900 border-amber-300"
                  : currentUserRole === "sports_coordinator"
                  ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                  : "bg-blue-100 text-blue-900 border-blue-300"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              {currentUserRole === "super_admin"
                ? "SUPER ADMIN"
                : currentUserRole === "sports_coordinator"
                ? "SPORTS COORDINATOR"
                : `DEPT COORDINATOR (${userDepartment})`}
            </span>
          </div>
        </div>
      </div>

      {/* Supabase Cloud Connection & Setup Helper (Super Admin Only) */}
      {currentUserRole === "super_admin" && <SupabaseStatusBanner mode="admin" />}

      {/* Error Toast / Alert */}
      {errorNotification && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-rose-900 flex items-start justify-between gap-3 animate-in fade-in-50 duration-150">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorNotification(null)}
            className="text-rose-700 hover:text-rose-950 shrink-0"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Success Notification Toast */}
      {notification && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2 animate-in fade-in-50 duration-150">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-[#E2E8F0] flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(currentUserRole === "super_admin" || currentUserRole === "sports_coordinator") && (
          <button
            onClick={() => setActiveTab("fixtures")}
            className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
              activeTab === "fixtures"
                ? "border-[#1E3A8A] text-[#1E3A8A]"
                : "border-transparent text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Sports Coordinator Panel</span>
            {matchScorerRequests.filter((r) => r.status === "pending").length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white">
                {matchScorerRequests.filter((r) => r.status === "pending").length}
              </span>
            )}
          </button>
        )}

        <button
          onClick={() => setActiveTab("players")}
          className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === "players"
              ? "border-[#1E3A8A] text-[#1E3A8A]"
              : "border-transparent text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Department Match Players</span>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-blue-50 text-[#1E3A8A] border border-blue-200">
            {activePlayerDeptCode}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("notifications")}
          className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === "notifications"
              ? "border-[#1E3A8A] text-[#1E3A8A]"
              : "border-transparent text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Pre-Match Reminders</span>
          {matchNotificationsList.filter((n) => !n.is_read).length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white">
              {matchNotificationsList.filter((n) => !n.is_read).length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("directives")}
          className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === "directives"
              ? "border-[#1E3A8A] text-[#1E3A8A]"
              : "border-transparent text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Official Directives</span>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
            {directivesList.filter((d) => d.is_active).length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("add_sport")}
          className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === "add_sport"
              ? "border-[#1E3A8A] text-[#1E3A8A]"
              : "border-transparent text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Sports &amp; Bracket Rules</span>
        </button>

        <button
          onClick={() => setActiveTab("podium")}
          className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === "podium"
              ? "border-[#1E3A8A] text-[#1E3A8A]"
              : "border-transparent text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Podium Results Entry</span>
        </button>

        <button
          onClick={() => setActiveTab("approvals")}
          className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === "approvals"
              ? "border-[#1E3A8A] text-[#1E3A8A]"
              : "border-transparent text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Access Approvals & Team Roles</span>
          {pendingRequests.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#D97706] text-white">
              {pendingRequests.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("audit")}
          className={`py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === "audit"
              ? "border-[#1E3A8A] text-[#1E3A8A]"
              : "border-transparent text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          <History className="w-4 h-4" />
          <span>Audit Logs ({auditLogs.length})</span>
        </button>
      </div>

      {/* TAB 1: SPORTS COORDINATOR PANEL (Strictly Sports Coordinator & Super Admin) */}
      {activeTab === "fixtures" &&
        (currentUserRole === "super_admin" || currentUserRole === "sports_coordinator") && (
        <div className="space-y-8">
          {/* Create Fixture Form */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Plus className="w-4 h-4 text-[#1E3A8A]" />
              <h2 className="text-base font-extrabold text-[#0F172A]">
                Schedule New Fixture Across 14 AITM Departments
              </h2>
            </div>

            <form onSubmit={handleCreateFixture} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Bracket Gender:</label>
                <select
                  value={fixBracketGender}
                  onChange={(e) => setFixBracketGender(e.target.value as any)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  <option value="boys">Boys Bracket</option>
                  <option value="girls">Girls Bracket</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Sport Event:</label>
                <select
                  value={fixSportName}
                  onChange={(e) => setFixSportName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  {(fixtureBracketSports.length > 0 ? fixtureBracketSports : sportsList).map((sp) => (
                    <option key={sp.id} value={sp.name}>
                      {sp.name}
                    </option>
                  ))}
                </select>
              </div>

              {isAthleticsFixSport ? (
                <>
                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">Athletics Round / Heat:</label>
                    <select
                      value={fixAthleticsRound}
                      onChange={(e) => setFixAthleticsRound(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                    >
                      <option value="Heat 1">Heat 1</option>
                      <option value="Heat 2">Heat 2</option>
                      <option value="Semifinal Heat">Semifinal Heat</option>
                      <option value="Final (Medal Event)">Final (Medal Event)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-1 flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        setPodiumSport(fixSportName);
                        setPodiumGender(fixBracketGender);
                        setActiveTab("podium");
                      }}
                      className="w-full h-9 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Award className="w-3.5 h-3.5 shrink-0" />
                      <span>Record Podium (1st/2nd/3rd)</span>
                    </button>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4 p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                      <Award className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        Athletics Event Format • Scoring Unit:{" "}
                        <span className="font-mono uppercase">
                          {selectedFixSport?.scoring_unit || "time/distance"}
                        </span>
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-amber-900">
                      1st Gold = 10 pts • 2nd Silver = 8 pts • 3rd Bronze = 5 pts
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">Team A:</label>
                    <select
                      value={fixTeamA}
                      onChange={(e) => setFixTeamA(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                    >
                      {AITM_DEPARTMENTS.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">Team B:</label>
                    <select
                      value={fixTeamB}
                      onChange={(e) => setFixTeamB(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                    >
                      {AITM_DEPARTMENTS.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.code} — {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">Knockout Stage / Round:</label>
                    <select
                      value={fixStage}
                      onChange={(e) => setFixStage(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      {KNOCKOUT_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Campus Venue:</label>
                <input
                  type="text"
                  required
                  value={fixVenue}
                  onChange={(e) => setFixVenue(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Scheduled Date & Time:</label>
                <input
                  type="datetime-local"
                  required
                  value={fixDateTime}
                  onChange={(e) => setFixDateTime(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 items-end">
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">Initial Status:</label>
                  <select
                    value={fixInitialStatus}
                    onChange={(e) => setFixInitialStatus(e.target.value as "scheduled" | "live")}
                    className="w-full h-9 px-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="live">Live Now</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isCreatingFixture}
                  className="w-full h-9 px-3 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 disabled:opacity-60 text-white font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>{isCreatingFixture ? "Saving..." : "Create"}</span>
                </button>
              </div>

              {/* Cricket Overs Configuration Row */}
              {normalizeSportKey(fixSportName) === "cricket" && (
                <div className="sm:col-span-2 lg:col-span-4 p-3 rounded-xl bg-blue-50/60 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#1E3A8A]">
                    <Clock className="w-4 h-4" />
                    <span>Cricket Match Overs Configuration:</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[5, 10, 12, 20].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFixTotalOvers(preset)}
                        className={`px-3 py-1 rounded-lg font-mono font-bold text-xs border transition-colors ${
                          fixTotalOvers === preset
                            ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                            : "bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-slate-50"
                        }`}
                      >
                        {preset} Overs
                      </button>
                    ))}
                    <div className="flex items-center gap-1.5 ml-1">
                      <span className="text-[11px] font-semibold text-[#475569]">Custom:</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={fixTotalOvers}
                        onChange={(e) => setFixTotalOvers(Math.max(1, Number(e.target.value) || 1))}
                        className="w-16 h-8 px-2 text-center rounded-lg bg-white border border-blue-300 font-mono font-bold text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}
            </form>
          </section>

          {/* Record Completed Match (Past Result) — Direct Completed & Locked Entry */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <div>
                  <h2 className="text-base font-extrabold text-[#0F172A]">
                    Record Completed Match (Past Result)
                  </h2>
                  <p className="text-[11px] text-[#475569]">
                    Log already-completed matches directly as <span className="font-bold">Completed &amp; Locked</span> without running a live timer. Finals &amp; 3rd Place results sync 10 / 8 / 5 podium points automatically.
                  </p>
                </div>
              </div>
              <span className="self-start sm:self-center inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Lock className="w-3 h-3" />
                Completed &amp; Locked
              </span>
            </div>

            <form
              onSubmit={handleRecordCompletedMatch}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs"
            >
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Bracket Gender:</label>
                <select
                  value={pastBracketGender}
                  onChange={(e) => setPastBracketGender(e.target.value as "boys" | "girls")}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  <option value="boys">Boys Bracket</option>
                  <option value="girls">Girls Bracket</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Sport Event:</label>
                <select
                  value={pastSportName}
                  onChange={(e) => setPastSportName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  {sportsList.map((sp) => (
                    <option key={sp.id} value={sp.name}>
                      {sp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Round / Stage:</label>
                <select
                  value={pastStage}
                  onChange={(e) => setPastStage(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  <option value="League">League</option>
                  <option value="Round 1 (Knockout)">Round 1 (Knockout)</option>
                  <option value="Quarterfinal">Quarterfinal</option>
                  <option value="Semifinal">Semifinal</option>
                  <option value="3rd Place Match">3rd Place Match (Bronze = 5 pts)</option>
                  <option value="Final">Final (Gold = 10 pts, Silver = 8 pts)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Past Match Date / Time:</label>
                <input
                  type="datetime-local"
                  value={pastDateTime}
                  onChange={(e) => setPastDateTime(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Venue:</label>
                <input
                  type="text"
                  value={pastVenue}
                  onChange={(e) => setPastVenue(e.target.value)}
                  placeholder="Main Campus Ground, Pitch #1"
                  required
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Team A:</label>
                <select
                  value={pastTeamA}
                  onChange={(e) => setPastTeamA(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  {AITM_DEPARTMENTS.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Team B:</label>
                <select
                  value={pastTeamB}
                  onChange={(e) => setPastTeamB(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  {AITM_DEPARTMENTS.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Winner Department:</label>
                <select
                  value={pastWinnerSide}
                  onChange={(e) => setPastWinnerSide(e.target.value as "A" | "B" | "draw")}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                >
                  <option value="A">{pastTeamA} (Team A)</option>
                  <option value="B">{pastTeamB} (Team B)</option>
                  <option value="draw">Match Tied / Draw</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">
                  Team A Final Score ({pastTeamA}):
                </label>
                <input
                  type="text"
                  value={pastTeamAScore}
                  onChange={(e) => setPastTeamAScore(e.target.value)}
                  placeholder="e.g. 112/4 or 2"
                  required
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">
                  Team B Final Score ({pastTeamB}):
                </label>
                <input
                  type="text"
                  value={pastTeamBScore}
                  onChange={(e) => setPastTeamBScore(e.target.value)}
                  placeholder="e.g. 94/8 or 1"
                  required
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Result Note:</label>
                <input
                  type="text"
                  value={pastResultNote}
                  onChange={(e) => setPastResultNote(e.target.value)}
                  placeholder={`e.g. ${pastWinnerSide === "B" ? pastTeamB : pastTeamA} won by 18 runs`}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={isRecordingPastMatch}
                  className="w-full h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isRecordingPastMatch ? "Saving Result..." : "Record Completed Match"}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Scorer Match Requests Approval Queue (Sports Coordinator & Super Admin) */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#D97706]" />
                <div>
                  <h2 className="text-base font-extrabold text-[#0F172A]">
                    Scorer Match Requests ({matchScorerRequests.filter((r) => r.status === "pending").length} Pending)
                  </h2>
                  <p className="text-[11px] text-[#475569]">
                    Approve a ground scorer for a specific match. Approving automatically assigns the match and closes competing pending requests for that match.
                  </p>
                </div>
              </div>
            </div>

            {isLoadingMatchScorerRequests ? (
              <div className="py-6 text-center text-xs text-[#475569]">
                Loading match scorer requests...
              </div>
            ) : matchScorerRequests.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#475569]">
                No match-specific scorer requests submitted yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      <th className="py-2.5 px-3">Match</th>
                      <th className="py-2.5 px-3">Scorer</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {matchScorerRequests.map((req) => {
                      const matchInfo = fixturesList.find((m) => m.id === req.match_id);
                      const isProcessing = processingScorerReqId === req.id;
                      return (
                        <tr key={req.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3">
                            {matchInfo ? (
                              <div>
                                <div className="font-bold text-[#0F172A]">
                                  {matchInfo.team_a_code} vs {matchInfo.team_b_code}
                                </div>
                                <div className="text-[10px] text-[#475569]">
                                  {matchInfo.sport_name} ({matchInfo.bracket_gender.toUpperCase()}) • {matchInfo.stage_label}
                                </div>
                              </div>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-600">{req.match_id}</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-[#0F172A]">
                              {req.scorer_name || req.scorer_email}
                            </div>
                            <div className="font-mono text-[10px] text-[#475569]">
                              {req.scorer_email}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                req.status === "approved"
                                  ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                  : req.status === "rejected"
                                  ? "bg-rose-100 text-rose-800 border border-rose-200"
                                  : "bg-amber-100 text-amber-800 border border-amber-200"
                              }`}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            {req.status === "pending" ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => handleApproveMatchScorerRequest(req)}
                                  className="py-1 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold transition-colors"
                                >
                                  {isProcessing ? "..." : "Approve"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessing}
                                  onClick={() => handleRejectMatchScorerRequest(req)}
                                  className="py-1 px-2 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                {req.reviewed_by ? `By ${req.reviewed_by}` : "Reviewed"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Tournament Draw Generator */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#1E3A8A]" />
                <div>
                  <h2 className="text-base font-extrabold text-[#0F172A]">
                    Knockout Draw Generator
                  </h2>
                </div>
              </div>
              <span className="self-start sm:self-center inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-[#1E3A8A] border border-blue-200">
                <Sparkles className="w-3 h-3" />
                {drawParticipatingDepts.length} Teams Selected
              </span>
            </div>

            <form onSubmit={handleGenerateKnockoutDraw} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">Bracket Gender:</label>
                  <select
                    value={drawBracketGender}
                    onChange={(e) => setDrawBracketGender(e.target.value as "boys" | "girls")}
                    className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                  >
                    <option value="boys">Boys Bracket</option>
                    <option value="girls">Girls Bracket</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">Knockout Sport:</label>
                  <select
                    value={drawSportName}
                    onChange={(e) => setDrawSportName(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                  >
                    {(drawBracketSports.length > 0 ? drawBracketSports : sportsList).map((sp) => (
                      <option key={sp.id} value={sp.name}>
                        {sp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">Venue:</label>
                  <input
                    type="text"
                    required
                    value={drawVenue}
                    onChange={(e) => setDrawVenue(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">First Round Start:</label>
                  <input
                    type="datetime-local"
                    required
                    value={drawDateTime}
                    onChange={(e) => setDrawDateTime(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono"
                  />
                </div>
              </div>

              {normalizeSportKey(drawSportName) === "cricket" && (
                <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-bold text-[#1E3A8A]">Cricket Overs per Match:</span>
                  <div className="flex items-center gap-2">
                    {[5, 10, 12, 20].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDrawTotalOvers(preset)}
                        className={`px-2.5 py-1 rounded-lg font-mono font-bold border ${
                          drawTotalOvers === preset
                            ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                            : "bg-white text-[#0F172A] border-[#E2E8F0]"
                        }`}
                      >
                        {preset} Overs
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Participating Departments Selector */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-bold text-[#0F172A]">
                    Participating Departments ({drawParticipatingDepts.length} / {AITM_DEPARTMENTS.length}):
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDrawParticipatingDepts(AITM_DEPARTMENTS.map((d) => d.code))}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                    >
                      Select All 14
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawParticipatingDepts([])}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                  {AITM_DEPARTMENTS.map((dept) => {
                    const selected = drawParticipatingDepts.includes(dept.code);
                    return (
                      <button
                        key={dept.code}
                        type="button"
                        onClick={() =>
                          setDrawParticipatingDepts((prev) =>
                            prev.includes(dept.code)
                              ? prev.filter((c) => c !== dept.code)
                              : [...prev, dept.code]
                          )
                        }
                        className={`px-2.5 py-2 rounded-lg border text-left transition-all flex items-center gap-2 ${
                          selected
                            ? "bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-xs"
                            : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-slate-100"
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: selected ? "#fff" : dept.color }}
                        />
                        <span className="font-bold truncate">{dept.code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Draw Preview & Generate Action */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-bold text-[#0F172A]">
                    {(() => {
                      const n = drawParticipatingDepts.length;
                      if (n < 2) return "Select at least 2 teams to preview draw";
                      if (n === 2) return "2 Teams → Direct Final";
                      if (n === 3) {
                        return "3 Teams → 3-Match Group Stage (Round-Robin) → Top 2 to Final";
                      }
                      if (n % 2 === 0) {
                        const opening =
                          n === 4 ? "2 Semifinals" : n === 8 ? "4 Quarterfinals" : `${n / 2} Round 1 Matches`;
                        return `${n} Teams → ${opening}`;
                      }
                      return `${n} Teams → ${(n - 1) / 2} Round 1 Matches + Play-In / Eliminator`;
                    })()}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={drawShuffle}
                      onChange={(e) => setDrawShuffle(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <Shuffle className="w-3 h-3" />
                    <span>Randomize seeding order before generating draw</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isGeneratingDraw || drawParticipatingDepts.length < 2}
                  className="px-4 py-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 disabled:opacity-50 text-white font-extrabold transition-colors inline-flex items-center justify-center gap-2 shadow-sm shrink-0"
                >
                  <Swords className="w-4 h-4" />
                  <span>{isGeneratingDraw ? "Generating Draw..." : "Generate Knockout Draw"}</span>
                </button>
              </div>
            </form>

            {/* Draft Bracket Preview (Requires explicit one-by-one or batch Approval before adding to public.matches) */}
            {draftDraw && (
              <div className="mt-5 rounded-xl border-2 border-amber-300 bg-amber-50/40 p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-amber-200">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500 text-white">
                        Draft Preview • Not Published Yet
                      </span>
                      <span className="text-sm font-extrabold text-[#0F172A]">
                        {draftDraw.sportName} ({draftDraw.bracketGender === "boys" ? "Boys Bracket" : "Girls Bracket"})
                      </span>
                      {draftDraw.stageTitle && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900 border border-blue-200">
                          {draftDraw.stageTitle}
                        </span>
                      )}
                      {draftDraw.bronzeTeam && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          3rd Place Bronze: {draftDraw.bronzeTeam.code}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#475569] mt-1">
                      Approve and schedule one match at a time with its venue &amp; time, or use &quot;Approve All&quot; once reviewed.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!draftDraw.isNextStage && (
                      <button
                        type="button"
                        onClick={handleShuffleDraftDraw}
                        className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-[#0F172A] border border-[#E2E8F0] text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs"
                      >
                        <Shuffle className="w-3.5 h-3.5 text-[#1E3A8A]" />
                        <span>Shuffle Teams</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDraftDraw(null)}
                      className="px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Discard Draft</span>
                    </button>
                    <button
                      type="button"
                      disabled={isApprovingDraw}
                      onClick={handleApproveDraftDraw}
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isApprovingDraw ? "Publishing..." : `Approve All (${draftDraw.matches.length})`}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto bg-white rounded-xl border border-amber-200">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-amber-50/70 border-b border-amber-200 text-[10px] font-bold uppercase tracking-wider text-amber-950">
                        <th className="py-2.5 px-3">Stage</th>
                        <th className="py-2.5 px-3">Matchup (Editable)</th>
                        <th className="py-2.5 px-3">Venue</th>
                        <th className="py-2.5 px-3">Scheduled Time</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {draftDraw.matches.map((dm) => {
                        const localDateVal = (() => {
                          try {
                            const d = new Date(dm.scheduled_at);
                            if (isNaN(d.getTime())) return "";
                            const off = d.getTimezoneOffset() * 60000;
                            return new Date(d.getTime() - off).toISOString().slice(0, 16);
                          } catch {
                            return "";
                          }
                        })();
                        const isApprovingThis = approvingMatchId === dm.id;
                        return (
                          <tr key={dm.id} className="hover:bg-amber-50/20">
                            <td className="py-2.5 px-3">
                              <select
                                value={dm.stage_label}
                                onChange={(e) =>
                                  handleUpdateDraftField(dm.id, "stage_label", e.target.value)
                                }
                                className="px-2 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-semibold text-[11px]"
                              >
                                {KNOCKOUT_STAGES.map((stage) => (
                                  <option key={stage} value={stage}>
                                    {stage}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <select
                                  value={dm.team_a_code}
                                  onChange={(e) =>
                                    handleEditDraftSlot(dm.id, "A", e.target.value)
                                  }
                                  className="px-1.5 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-bold text-xs"
                                >
                                  <option value="TBD">TBD</option>
                                  {AITM_DEPARTMENTS.map((d) => (
                                    <option key={d.code} value={d.code}>
                                      {d.code}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleSwapDraftTeams(dm.id)}
                                  className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600"
                                  title="Swap Team A & Team B"
                                >
                                  <ArrowLeftRight className="w-3 h-3" />
                                </button>
                                <select
                                  value={dm.team_b_code}
                                  onChange={(e) =>
                                    handleEditDraftSlot(dm.id, "B", e.target.value)
                                  }
                                  className="px-1.5 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-bold text-xs"
                                >
                                  <option value="TBD">TBD</option>
                                  {AITM_DEPARTMENTS.map((d) => (
                                    <option key={d.code} value={d.code}>
                                      {d.code}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={dm.venue}
                                onChange={(e) =>
                                  handleUpdateDraftField(dm.id, "venue", e.target.value)
                                }
                                className="w-full min-w-[140px] h-7 px-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-xs"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="datetime-local"
                                value={localDateVal}
                                onChange={(e) => {
                                  const dt = new Date(e.target.value);
                                  if (!isNaN(dt.getTime())) {
                                    handleUpdateDraftField(
                                      dm.id,
                                      "scheduled_at",
                                      dt.toISOString()
                                    );
                                  }
                                }}
                                className="h-7 px-2 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-[11px]"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                disabled={isApprovingThis || isApprovingDraw}
                                onClick={() => handleApproveSingleDraftMatch(dm.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-2xs"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isApprovingThis ? "Saving..." : "Approve & Schedule"}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* Existing Fixtures Table & Unlock Match Controls */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h3 className="font-extrabold text-base text-[#0F172A]">
                  Active Fixtures &amp; Unlocking Control
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={fixturesSportFilter}
                  onChange={(e) => setFixturesSportFilter(e.target.value)}
                  className="h-8 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold text-[#0F172A]"
                  aria-label="Filter active fixtures by sport"
                >
                  <option value="ALL">All Sports ({fixturesList.length})</option>
                  {sportsList.map((sp) => (
                    <option key={sp.id} value={sp.name}>
                      {sp.name}
                    </option>
                  ))}
                </select>
                <select
                  value={fixturesGenderFilter}
                  onChange={(e) =>
                    setFixturesGenderFilter(e.target.value as "all" | "boys" | "girls")
                  }
                  className="h-8 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold text-[#0F172A]"
                  aria-label="Filter active fixtures by bracket"
                >
                  <option value="all">All Brackets</option>
                  <option value="boys">Boys Bracket</option>
                  <option value="girls">Girls Bracket</option>
                </select>
                {(fixturesSportFilter !== "ALL" || fixturesGenderFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setFixturesSportFilter("ALL");
                      setFixturesGenderFilter("all");
                    }}
                    className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {(() => {
              if (fixturesSportFilter === "ALL" || fixturesGenderFilter === "all") return null;
              const targetSp = sportsList.find(
                (s) => s.name.toLowerCase() === fixturesSportFilter.toLowerCase()
              );
              const spId = targetSp
                ? targetSp.id
                : `sport-${fixturesSportFilter.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
              const scopedMatches = fixturesList.filter(
                (f) =>
                  (f.sport_id
                    ? f.sport_id === spId
                    : f.sport_name.toLowerCase() === fixturesSportFilter.toLowerCase()) &&
                  f.bracket_gender === fixturesGenderFilter
              );
              if (scopedMatches.length === 0) return null;
              const unlockCheck = buildNextStageMatches({
                existingMatches: scopedMatches.map((m) => ({
                  id: m.id,
                  stage_label: m.stage_label,
                  team_a_id: m.team_a_id,
                  team_b_id: m.team_b_id,
                  team_a_code: m.team_a_code,
                  team_b_code: m.team_b_code,
                  winner_id: m.winner_id,
                  status: m.status,
                  is_locked: m.is_locked,
                  match_state: m.match_state,
                })),
                sportId: spId,
                sportName: fixturesSportFilter,
                bracketGender: fixturesGenderFilter,
                venue: drawVenue,
                scheduledAtIso: new Date().toISOString(),
                totalOvers: drawTotalOvers,
              });
              if (!unlockCheck.ready) return null;
              return (
                <div className="mx-5 mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs">
                    <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{unlockCheck.stageTitle}</span>
                    </div>
                    <div className="text-emerald-800 mt-0.5">
                      All prerequisite matches for {fixturesSportFilter} ({fixturesGenderFilter.toUpperCase()}) are completed &amp; locked.
                      {unlockCheck.bronzeTeam
                        ? ` 3rd Place Bronze: ${unlockCheck.bronzeTeam.code}.`
                        : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleUnlockNextStage(fixturesSportFilter, fixturesGenderFilter)
                    }
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs shrink-0"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>Unlock Next Stage in Draft</span>
                  </button>
                </div>
              );
            })()}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                    <th className="py-3 px-4">Sport & Bracket</th>
                    <th className="py-3 px-4">Matchup</th>
                    <th className="py-3 px-3">Stage</th>
                    <th className="py-3 px-3">Venue</th>
                    <th className="py-3 px-3">Time</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {(() => {
                    const visibleFixtures = fixturesList.filter((f) => {
                      if (
                        fixturesSportFilter !== "ALL" &&
                        f.sport_name.toLowerCase() !== fixturesSportFilter.toLowerCase()
                      ) {
                        return false;
                      }
                      if (
                        fixturesGenderFilter !== "all" &&
                        f.bracket_gender !== fixturesGenderFilter
                      ) {
                        return false;
                      }
                      // Hide pure-TBD future bracket rounds that have no teams yet assigned
                      // (they will become visible once propagateMatchProgression fills a slot)
                      const bracket = (f.match_state as any)?.bracket;
                      if (
                        bracket?.roundIndex != null &&
                        bracket.roundIndex > 0 &&
                        f.team_a_id == null &&
                        f.team_b_id == null &&
                        f.status === "scheduled"
                      ) {
                        return false;
                      }
                      return true;
                    });
                    if (isLoadingFixtures) {
                      return (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        <div className="inline-block animate-spin rounded-full h-5 w-5 border-2 border-[#1E3A8A] border-r-transparent mb-2"></div>
                        <div className="text-xs font-semibold">Loading fixtures from Supabase...</div>
                      </td>
                    </tr>
                      );
                    }
                    if (visibleFixtures.length === 0) {
                      return (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        <div className="font-semibold text-slate-700">
                          {fixturesList.length === 0
                            ? "No fixtures currently scheduled"
                            : `No fixtures found for ${fixturesSportFilter === "ALL" ? "selected filter" : fixturesSportFilter}`}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {fixturesList.length === 0
                            ? "Use the form above to schedule the first departmental match fixture."
                            : "Try resetting the sport/bracket filter or approve a new draw above."}
                        </div>
                      </td>
                    </tr>
                      );
                    }
                    return visibleFixtures.map((f) => {
                      const rowSportMeta = sportsList.find(
                        (s) =>
                          s.id === f.sport_id ||
                          s.name.toLowerCase() === f.sport_name.toLowerCase()
                      );
                      const isAthleticsRow =
                        rowSportMeta?.format_type === "podium_heat" ||
                        rowSportMeta?.category_group === "track" ||
                        rowSportMeta?.category_group === "field" ||
                        f.match_state?.eventType === "athletics";

                      return (
                      <tr key={f.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-[#0F172A]">
                          <div>
                            {f.sport_name}{" "}
                            <span className="text-[10px] text-slate-500 font-normal">
                              ({f.bracket_gender.toUpperCase()})
                            </span>
                          </div>
                          {!isAthleticsRow && normalizeSportKey(f.sport_name) === "cricket" && (
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-[#1E3A8A] font-mono">
                              <span>Overs:</span>
                              <input
                                type="number"
                                min={1}
                                max={100}
                                defaultValue={f.total_overs ?? 10}
                                onBlur={(e) => {
                                  const nextVal = Number(e.target.value);
                                  if (nextVal > 0 && nextVal !== (f.total_overs ?? 10)) {
                                    updateMatchTotalOvers(f.id, nextVal);
                                  }
                                }}
                                className="w-12 h-5 px-1 text-center rounded border border-blue-200 bg-blue-50/50 font-bold"
                                title="Edit total overs (blur to save)"
                              />
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-extrabold">
                          {isAthleticsRow ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-extrabold uppercase">
                                <Award className="w-3 h-3 text-amber-600" />
                                Athletics Event
                              </span>
                              <div className="text-[10px] font-medium text-slate-500">
                                Gold 10 • Silver 8 • Bronze 5 pts
                              </div>
                            </div>
                          ) : f.status === "scheduled" ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={f.team_a_code}
                                onChange={(e) => handleUpdateMatchSlot(f.id, "A", e.target.value)}
                                className="px-1.5 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-extrabold text-[#0F172A] cursor-pointer"
                                title="Edit Team A slot"
                              >
                                <option value="TBD">TBD</option>
                                {AITM_DEPARTMENTS.map((d) => (
                                  <option key={d.code} value={d.code}>
                                    {d.code}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleSwapMatchTeams(f.id)}
                                className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                                title="Swap Team A & Team B"
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                              </button>
                              <select
                                value={f.team_b_code}
                                onChange={(e) => handleUpdateMatchSlot(f.id, "B", e.target.value)}
                                className="px-1.5 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-extrabold text-[#0F172A] cursor-pointer"
                                title="Edit Team B slot"
                              >
                                <option value="TBD">TBD</option>
                                {AITM_DEPARTMENTS.map((d) => (
                                  <option key={d.code} value={d.code}>
                                    {d.code}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span>
                                  {f.team_a_code} vs {f.team_b_code}
                                </span>
                                {(f.match_state?.bracket?.isWalkover ||
                                  f.team_a_score === "W/O" ||
                                  f.team_b_score === "W/O") && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-bold uppercase">
                                    W/O
                                  </span>
                                )}
                              </div>
                              {f.result_note && (
                                <div className="text-[10px] font-normal text-slate-500">
                                  {f.result_note}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-600">
                          <select
                            value={f.stage_label}
                            onChange={(e) => updateMatchStage(f.id, e.target.value)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                              f.stage_label === "3rd Position Match"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : f.stage_label === "Final" || f.stage_label === "Final (Medal Event)"
                                ? "bg-[#EFF6FF] text-[#1E3A8A] border-blue-200 font-bold"
                                : "bg-[#F8FAFC] text-slate-700 border-[#E2E8F0]"
                            }`}
                          >
                            {isAthleticsRow ? (
                              <>
                                {!["Heat 1", "Heat 2", "Semifinal Heat", "Final (Medal Event)"].includes(
                                  f.stage_label
                                ) && <option value={f.stage_label}>{f.stage_label}</option>}
                                <option value="Heat 1">Heat 1</option>
                                <option value="Heat 2">Heat 2</option>
                                <option value="Semifinal Heat">Semifinal Heat</option>
                                <option value="Final (Medal Event)">Final (Medal Event)</option>
                              </>
                            ) : (
                              <>
                                {!KNOCKOUT_STAGES.includes(f.stage_label as any) && (
                                  <option value={f.stage_label}>{f.stage_label}</option>
                                )}
                                {KNOCKOUT_STAGES.map((stage) => (
                                  <option key={stage} value={stage}>
                                    {stage}
                                  </option>
                                ))}
                              </>
                            )}
                          </select>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-600">{f.venue}</td>
                        <td className="py-3.5 px-3 font-mono text-xs text-slate-500">{f.scheduled_at}</td>
                        <td className="py-3.5 px-3 text-center">
                          <select
                            value={f.status}
                            onChange={(e) =>
                              updateMatchStatus(
                                f.id,
                                e.target.value as "scheduled" | "live" | "completed"
                              )
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border cursor-pointer ${
                              f.status === "live"
                                ? "bg-red-50 text-red-800 border-red-200"
                                : f.status === "completed"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "bg-slate-50 text-slate-700 border-slate-200"
                            }`}
                          >
                            <option value="scheduled">Scheduled</option>
                            <option value="live">Live</option>
                            <option value="completed">Completed</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            {isAthleticsRow ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setPodiumSport(f.sport_name);
                                  setPodiumGender(f.bracket_gender);
                                  setActiveTab("podium");
                                }}
                                className="px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors inline-flex items-center gap-1"
                                title="Record 1st / 2nd / 3rd Podium Finish"
                              >
                                <Award className="w-3 h-3" />
                                <span>Podium</span>
                              </button>
                            ) : (
                              <>
                            {f.status !== "completed" &&
                              (f.team_a_code !== "TBD" || f.team_b_code !== "TBD") && (
                                walkoverPickerMatchId === f.id ? (
                                  <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 rounded px-1.5 py-0.5">
                                    <span className="text-[10px] font-bold text-amber-900">W/O:</span>
                                    {f.team_a_code !== "TBD" && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeclareWalkover(f.id, "A")}
                                        className="px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold"
                                      >
                                        {f.team_a_code}
                                      </button>
                                    )}
                                    {f.team_b_code !== "TBD" && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeclareWalkover(f.id, "B")}
                                        className="px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold"
                                      >
                                        {f.team_b_code}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setWalkoverPickerMatchId(null)}
                                      className="text-slate-500 hover:text-slate-800 px-1 text-[10px] font-bold"
                                      title="Cancel"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setWalkoverPickerMatchId(f.id)}
                                    className="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors"
                                    title="Declare Walkover (W/O) if opponent is absent"
                                  >
                                    W/O
                                  </button>
                                )
                              )}
                            {normalizeSportKey(f.sport_name) === "cricket" && (
                              <button
                                onClick={() => setSquadEditorMatchId(f.id)}
                                className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] border border-blue-200 text-xs font-bold transition-colors inline-flex items-center gap-1"
                                title="Manage Playing XI, Captain (c) & Wicketkeeper (wk)"
                              >
                                <Users className="w-3 h-3" />
                                <span>XI / (c)</span>
                              </button>
                            )}
                              </>
                            )}
                            {f.is_locked ? (
                              <button
                                onClick={() => toggleMatchLock(f.id)}
                                className="px-2.5 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold transition-colors inline-flex items-center gap-1"
                              >
                                <Unlock className="w-3 h-3 text-amber-800" />
                                <span>Unlock</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => toggleMatchLock(f.id)}
                                className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors inline-flex items-center gap-1"
                              >
                                <Lock className="w-3 h-3 text-slate-500" />
                                <span>Lock</span>
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteFixture(f.id)}
                              className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors inline-flex items-center gap-1"
                              title="Remove Fixture"
                              aria-label="Remove Fixture"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB: DEPARTMENT MATCH PLAYERS (Strictly scoped to userDepartment for Departmental Admins) */}
      {activeTab === "players" && (
        <div className="space-y-6">
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#1E3A8A]" />
                  <h2 className="text-base font-extrabold text-[#0F172A]">
                    Department Match Players — {activePlayerDeptCode}
                  </h2>
                </div>
              </div>

              {currentUserRole === "super_admin" ? (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-[#475569]">Department:</label>
                  <select
                    value={playerMgrSuperDept}
                    onChange={(e) => setPlayerMgrSuperDept(e.target.value)}
                    className="h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#0F172A]"
                  >
                    {AITM_DEPARTMENTS.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-extrabold text-[#1E3A8A]">
                  Locked to {userDepartment}
                </span>
              )}
            </div>

            {/* Match Selector (Only matches involving activePlayerDeptCode) */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#0F172A]">
                Select {activePlayerDeptCode} Match:
              </label>
              {deptScopedMatches.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs text-slate-600">
                  No scheduled or active matches found for <strong>{activePlayerDeptCode}</strong>.
                </div>
              ) : (
                <select
                  value={playerMgrMatchId}
                  onChange={(e) => setPlayerMgrMatchId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#0F172A]"
                >
                  {deptScopedMatches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.sport_name} ({m.bracket_gender === "boys" ? "Boys" : "Girls"}) • {m.team_a_code} vs {m.team_b_code} • {m.stage_label} [{m.status.toUpperCase()}]
                    </option>
                  ))}
                </select>
              )}
            </div>

            {playerMgrMatchId && (
              <>
                {/* Add Player & Assign to Match Lineup Form */}
                <form
                  onSubmit={handleAddPlayerToMatchLineup}
                  className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end text-xs"
                >
                  <div className="lg:col-span-2">
                    <label className="block font-bold text-[#0F172A] mb-1">
                      Player Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      placeholder="e.g. Aman Verma"
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] font-medium text-[#0F172A]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">
                      Roll Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={newPlayerRollNo}
                      onChange={(e) => setNewPlayerRollNo(e.target.value)}
                      placeholder={`e.g. 2026${activePlayerDeptCode.replace(/\./g, "")}014`}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] font-mono uppercase text-[#0F172A]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">
                      Year
                    </label>
                    <select
                      value={newPlayerYear}
                      onChange={(e) => setNewPlayerYear(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#CBD5E1] font-semibold text-[#0F172A]"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">
                      Role / Position
                    </label>
                    <input
                      type="text"
                      value={newPlayerPosition}
                      onChange={(e) => setNewPlayerPosition(e.target.value)}
                      placeholder="e.g. Opener / Raider"
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A]"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newPlayerIsCaptain}
                        onChange={(e) => setNewPlayerIsCaptain(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Captain (c)</span>
                    </label>
                    <button
                      type="submit"
                      disabled={isSavingPlayer}
                      className="w-full h-9 px-3 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 text-white font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isSavingPlayer ? "Adding..." : "Add to Lineup"}</span>
                    </button>
                  </div>
                </form>

                {/* Current Match Lineup */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                      {activePlayerDeptCode} Match Lineup ({matchLineupRows.length})
                    </h3>
                  </div>

                  {isLoadingMatchPlayers ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Loading {activePlayerDeptCode} lineup...
                    </div>
                  ) : matchLineupRows.length === 0 ? (
                    <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                      No players added to this match lineup yet. Use the form above or quick-add from your {activePlayerDeptCode} roster below.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                            <th className="py-2.5 px-4">Player Name</th>
                            <th className="py-2.5 px-3">Roll Number</th>
                            <th className="py-2.5 px-3">Role / Position</th>
                            <th className="py-2.5 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0]">
                          {matchLineupRows.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/60">
                              <td className="py-2.5 px-4 font-bold text-[#0F172A]">
                                {row.full_name}
                                {row.is_captain && (
                                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                                    (c)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600">
                                {row.roll_no}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {row.position || "—"}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePlayerFromLineup(row.id)}
                                  className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Remove</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Existing Department Roster Quick-Add */}
                {deptPlayersList.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                      Existing {activePlayerDeptCode} Roster ({deptPlayersList.length}) — Quick Add to Match
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {deptPlayersList.map((p) => {
                        const alreadyInLineup = matchLineupRows.some(
                          (r) => r.player_id === p.id
                        );
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={alreadyInLineup}
                            onClick={() => handleQuickAddExistingPlayer(p)}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                              alreadyInLineup
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 opacity-75 cursor-default"
                                : "bg-white hover:bg-blue-50 text-[#0F172A] border-[#E2E8F0]"
                            }`}
                          >
                            {alreadyInLineup ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Plus className="w-3 h-3 text-[#1E3A8A]" />
                            )}
                            <span>{p.full_name}</span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {p.roll_no}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Upload Department Teams (Single Entry & Bulk CSV/Paste — Strictly scoped to activePlayerDeptCode) */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1E3A8A]" />
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  Upload Department Teams — {activePlayerDeptCode}
                </h2>
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTeamUploadMode("single")}
                  className={`px-3 py-1.5 rounded-md transition-colors ${
                    teamUploadMode === "single"
                      ? "bg-white text-[#1E3A8A] shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Single Team
                </button>
                <button
                  type="button"
                  onClick={() => setTeamUploadMode("bulk")}
                  className={`px-3 py-1.5 rounded-md transition-colors ${
                    teamUploadMode === "bulk"
                      ? "bg-white text-[#1E3A8A] shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Bulk Upload (.CSV / Paste)
                </button>
              </div>
            </div>

            {teamUploadMode === "single" ? (
              <form onSubmit={handleUploadSingleDeptTeam} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">Sport</label>
                    <select
                      value={teamUploadSport}
                      onChange={(e) => setTeamUploadSport(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                    >
                      {sportsList.map((sp) => (
                        <option key={sp.id} value={sp.name}>
                          {sp.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">Bracket</label>
                    <select
                      value={teamUploadBracket}
                      onChange={(e) => setTeamUploadBracket(e.target.value as "boys" | "girls")}
                      className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                    >
                      <option value="boys">Boys Bracket</option>
                      <option value="girls">Girls Bracket</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#0F172A] mb-1">Team / Squad Name *</label>
                    <input
                      type="text"
                      required
                      value={teamUploadName}
                      onChange={(e) => setTeamUploadName(e.target.value)}
                      placeholder={`e.g. ${activePlayerDeptCode} XI`}
                      className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#0F172A] mb-1">
                    Players (comma or newline separated — optional Roll No in parentheses)
                  </label>
                  <textarea
                    rows={3}
                    value={teamUploadPlayersText}
                    onChange={(e) => setTeamUploadPlayersText(e.target.value)}
                    placeholder={`Aman Verma (2026${activePlayerDeptCode.replace(/\./g, "")}014), Rohit Singh, ...`}
                    className="w-full p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isUploadingTeams}
                  className="px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isUploadingTeams ? "Uploading..." : "Upload Team"}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleUploadBulkDeptTeams} className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-bold text-[#0F172A]">
                    CSV Format: <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">Sport, Bracket, Team Name, Player1; Player2</code>
                  </label>
                  <label className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold cursor-pointer">
                    <span>Choose .CSV / .TXT File</span>
                    <input
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleBulkTeamsCsvFile}
                      className="hidden"
                    />
                  </label>
                </div>

                <textarea
                  rows={5}
                  value={bulkTeamsText}
                  onChange={(e) => setBulkTeamsText(e.target.value)}
                  placeholder={`Sport, Bracket, Team Name, Players\nCricket, Boys, ${activePlayerDeptCode} Strikers, Aman Verma (2026${activePlayerDeptCode.replace(/\./g, "")}014); Rohit Singh\nFootball, Girls, ${activePlayerDeptCode} United, Priya Sharma; Ananya Verma`}
                  className="w-full p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs"
                />

                <button
                  type="submit"
                  disabled={isUploadingTeams}
                  className="px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isUploadingTeams ? "Uploading..." : "Upload Bulk Teams"}</span>
                </button>
              </form>
            )}

            {/* Uploaded Teams List for activePlayerDeptCode */}
            {(() => {
              const deptTeams = uploadedDeptTeams.filter(
                (t) => t.department_code === activePlayerDeptCode
              );
              if (deptTeams.length === 0) return null;
              return (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                    Uploaded {activePlayerDeptCode} Teams ({deptTeams.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {deptTeams.map((team) => (
                      <div
                        key={team.id}
                        className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-xs text-[#0F172A]">
                              {team.team_name}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-[#1E3A8A] border border-blue-200">
                              {team.sport_name} • {team.bracket_gender === "boys" ? "Boys" : "Girls"}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 truncate">
                            {team.players.length > 0
                              ? `${team.players.length} players: ${team.players.join(", ")}`
                              : "No players listed"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteUploadedTeam(team.id)}
                          className="p-1.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 shrink-0"
                          title="Remove team"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </section>
        </div>
      )}

      {/* TAB: PRE-MATCH SQUADS & NOTIFICATIONS */}
      {activeTab === "notifications" && (() => {
        const upcomingFixtures = fixturesList.filter((f) => f.status === "scheduled");
        const visibleNotifs =
          currentUserRole === "admin"
            ? matchNotificationsList.filter(
                (n) =>
                  n.department_code === "ALL" ||
                  n.department_code.toUpperCase() === userDepartment.toUpperCase()
              )
            : matchNotificationsList;

        const selectedNotifFixture =
          upcomingFixtures.find((f) => f.id === notifMatchId) || upcomingFixtures[0] || null;

        const handleDispatchPreMatchReminder = async (e: React.FormEvent) => {
          e.preventDefault();
          if (!selectedNotifFixture || isSendingNotif) return;
          setIsSendingNotif(true);
          try {
            const title = `Pre-Match Reminder: ${selectedNotifFixture.sport_name} (${selectedNotifFixture.team_a_code} vs ${selectedNotifFixture.team_b_code})`;
            const scheduledLabel = new Date(selectedNotifFixture.scheduled_at).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            });
            const message =
              notifCustomMessage.trim() ||
              `Scheduled at ${selectedNotifFixture.venue} (${scheduledLabel}). Both departments must verify their playing squad ahead of match day.`;
            const createdA = await createPreMatchNotification({
              matchId: selectedNotifFixture.id,
              departmentCode: selectedNotifFixture.team_a_code,
              title,
              message,
              notificationType: "pre_match_reminder",
              scheduledFor: selectedNotifFixture.scheduled_at,
              createdBy: currentUserName,
            });
            const createdB = await createPreMatchNotification({
              matchId: selectedNotifFixture.id,
              departmentCode: selectedNotifFixture.team_b_code,
              title,
              message,
              notificationType: "pre_match_reminder",
              scheduledFor: selectedNotifFixture.scheduled_at,
              createdBy: currentUserName,
            });
            setMatchNotificationsList((prev) => [createdB, createdA, ...prev]);
            setNotifCustomMessage("");
            showSuccess(
              `Pre-match reminder dispatched to ${selectedNotifFixture.team_a_code} & ${selectedNotifFixture.team_b_code}!`
            );
          } finally {
            setIsSendingNotif(false);
          }
        };

        return (
          <div className="space-y-6">
            {(currentUserRole === "super_admin" || currentUserRole === "sports_coordinator") && (
              <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Send className="w-4 h-4 text-[#1E3A8A]" />
                  <h2 className="text-base font-extrabold text-[#0F172A]">
                    Send Pre-Match Day Reminder to Participating Departments
                  </h2>
                </div>

                {upcomingFixtures.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No upcoming scheduled matches available for pre-match reminders.
                  </p>
                ) : (
                  <form onSubmit={handleDispatchPreMatchReminder} className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-[#0F172A] mb-1">
                          Upcoming Match:
                        </label>
                        <select
                          value={selectedNotifFixture?.id || ""}
                          onChange={(e) => setNotifMatchId(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                        >
                          {upcomingFixtures.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.sport_name} ({f.bracket_gender.toUpperCase()}) • {f.team_a_code} vs {f.team_b_code} •{" "}
                              {new Date(f.scheduled_at).toLocaleString("en-IN", {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-[#0F172A] mb-1">
                          Custom Reminder Note (Optional):
                        </label>
                        <input
                          type="text"
                          value={notifCustomMessage}
                          onChange={(e) => setNotifCustomMessage(e.target.value)}
                          placeholder="e.g. Report 30 mins early with college IDs & playing XI"
                          className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSendingNotif}
                      className="px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>
                        {isSendingNotif
                          ? "Dispatching..."
                          : `Notify ${selectedNotifFixture?.team_a_code} & ${selectedNotifFixture?.team_b_code}`}
                      </span>
                    </button>
                  </form>
                )}
              </section>
            )}

            <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#D97706]" />
                  <h2 className="text-base font-extrabold text-[#0F172A]">
                    {currentUserRole === "admin"
                      ? `${userDepartment} Match Reminders & Squad Alerts`
                      : "Dispatched Pre-Match Notifications"}
                  </h2>
                </div>
                <span className="text-xs font-bold text-slate-500">
                  {visibleNotifs.length} Total
                </span>
              </div>

              {visibleNotifs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No match notifications recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visibleNotifs.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        n.is_read
                          ? "bg-[#F8FAFC] border-[#E2E8F0]"
                          : "bg-amber-50/60 border-amber-300"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-[#1E3A8A] text-white text-[10px] font-extrabold">
                            {n.department_code}
                          </span>
                          <span className="font-extrabold text-[#0F172A]">{n.title}</span>
                          {!n.is_read && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                              NEW
                            </span>
                          )}
                        </div>
                        <p className="text-[#475569]">{n.message}</p>
                      </div>

                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={async () => {
                            await markNotificationRead(n.id);
                            setMatchNotificationsList((prev) =>
                              prev.map((item) =>
                                item.id === n.id ? { ...item, is_read: true } : item
                              )
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-[#1E3A8A] text-[11px] font-bold text-[#0F172A] shrink-0"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        );
      })()}

      {/* TAB: OFFICIAL DIRECTIVES / ANNOUNCEMENTS */}
      {activeTab === "directives" && (
        <div className="space-y-6">
          {/* Post Official Directive Composer */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Megaphone className="w-4 h-4 text-amber-700" />
              <h2 className="text-base font-extrabold text-[#0F172A]">
                Post Official Directive
              </h2>
            </div>

            <form onSubmit={handleCreateDirective} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end text-xs">
              <div className="sm:col-span-7">
                <label className="block font-bold text-[#0F172A] mb-1">
                  Directive / Announcement Message *
                </label>
                <input
                  type="text"
                  required
                  value={newDirectiveMessage}
                  onChange={(e) => setNewDirectiveMessage(e.target.value)}
                  placeholder="e.g. Cricket Semifinal shifted to Main Ground at 2:30 PM."
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-medium text-[#0F172A]"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block font-bold text-[#0F172A] mb-1">
                  Badge / Tag
                </label>
                <select
                  value={newDirectiveTag}
                  onChange={(e) => setNewDirectiveTag(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold text-[#0F172A]"
                >
                  {DIRECTIVE_TAG_PRESETS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isSavingDirective}
                  className="w-full h-9 px-3 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 text-white font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isSavingDirective ? "Posting..." : "Publish"}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Existing Directives List */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#0F172A]">
                Published Directives ({directivesList.length})
              </h3>
            </div>

            {isLoadingDirectives ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading directives...
              </div>
            ) : directivesList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No directives published yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {directivesList.map((item) => {
                  const isEditing = editingDirectiveId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.is_active ? "bg-white" : "bg-slate-50/70 opacity-75"
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs">
                          <input
                            type="text"
                            value={editingDirectiveMsg}
                            onChange={(e) => setEditingDirectiveMsg(e.target.value)}
                            className="flex-1 h-8 px-2.5 rounded border border-blue-400 font-medium text-[#0F172A]"
                          />
                          <select
                            value={editingDirectiveTag}
                            onChange={(e) => setEditingDirectiveTag(e.target.value)}
                            className="h-8 px-2 rounded border border-[#E2E8F0] font-semibold"
                          >
                            {DIRECTIVE_TAG_PRESETS.map((tag) => (
                              <option key={tag} value={tag}>
                                {tag}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveDirectiveEdit(item.id)}
                              className="px-2.5 h-8 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDirectiveId(null);
                                setEditingDirectiveMsg("");
                              }}
                              className="px-2.5 h-8 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                  item.is_active
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                              >
                                {item.is_active ? "Active" : "Paused"}
                              </span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                                {item.tag}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-[#0F172A]">
                              {item.message}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 text-xs">
                            <button
                              type="button"
                              onClick={() => handleToggleDirectiveActive(item)}
                              className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
                                item.is_active
                                  ? "bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200"
                                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                              }`}
                            >
                              {item.is_active ? "Pause" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDirectiveId(item.id);
                                setEditingDirectiveMsg(item.message);
                                setEditingDirectiveTag(item.tag || "Update");
                              }}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                              title="Edit directive"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDirective(item)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                              title="Delete directive"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: SPORTS & BRACKET RULES + ADD SPORT EVENT */}
      {activeTab === "add_sport" && (
        <div className="space-y-6">
          {/* Sport Bracket Placement Control Panel */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                  Bracket Placement Manager
                </h2>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  Boys Enabled: {sportsList.filter((s) => isSportEnabledForBracket(s, "boys")).length}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  Girls Enabled: {sportsList.filter((s) => isSportEnabledForBracket(s, "girls")).length}
                </span>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {(
                [
                  { id: "all", label: "All Events" },
                  { id: "outdoor", label: "Outdoor" },
                  { id: "indoor", label: "Indoor" },
                  { id: "track", label: "Track" },
                  { id: "field", label: "Field" },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSportBracketFilterCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    sportBracketFilterCategory === cat.id
                      ? "bg-[#1E3A8A] text-white shadow-xs"
                      : "bg-[#F8FAFC] text-[#475569] hover:bg-slate-100 border border-[#E2E8F0]"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Sports Bracket Matrix */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sportsList
                .filter(
                  (s) =>
                    sportBracketFilterCategory === "all" ||
                    s.category_group === sportBracketFilterCategory
                )
                .map((sp) => {
                  const isUpdating = updatingSportBracketId === sp.id;
                  return (
                    <div
                      key={sp.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#0F172A] truncate">
                          {sp.name}
                        </div>
                        <div className="text-[11px] text-[#475569] uppercase tracking-wide">
                          {sp.category_group} •{" "}
                          {sp.format_type === "podium_heat" ? "Podium Heat" : "Knockout"}
                        </div>
                      </div>

                      <div className="inline-flex p-1 bg-white border border-[#E2E8F0] rounded-lg shrink-0 self-start sm:self-center">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => updateSportBracket(sp.id, "boys")}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                            sp.gender_category === "boys"
                              ? "bg-blue-600 text-white shadow-xs"
                              : "text-[#475569] hover:text-[#0F172A]"
                          }`}
                        >
                          Boys Bracket
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => updateSportBracket(sp.id, "both")}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                            sp.gender_category === "both"
                              ? "bg-[#1E3A8A] text-white shadow-xs"
                              : "text-[#475569] hover:text-[#0F172A]"
                          }`}
                        >
                          Both / Common
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => updateSportBracket(sp.id, "girls")}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                            sp.gender_category === "girls"
                              ? "bg-rose-600 text-white shadow-xs"
                              : "text-[#475569] hover:text-[#0F172A]"
                          }`}
                        >
                          Girls Bracket
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>

          {/* Register New Sport Form */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs space-y-6">
            <div className="pb-4 border-b border-slate-100">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
                Register New Sport / Event
              </h2>
            </div>

          <form onSubmit={handleAddSport} className="space-y-6 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Sport / Event Name:</label>
                <input
                  type="text"
                  required
                  value={newSportName}
                  onChange={(e) => setNewSportName(e.target.value)}
                  placeholder="e.g. Lawn Tennis"
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Category Group:</label>
                <select
                  value={newSportCategory}
                  onChange={(e) => setNewSportCategory(e.target.value as any)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                >
                  <option value="outdoor">Outdoor</option>
                  <option value="indoor">Indoor</option>
                  <option value="track">Track (Athletics)</option>
                  <option value="field">Field (Athletics)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Gender Bracket Category:</label>
                <select
                  value={newSportGender}
                  onChange={(e) => setNewSportGender(e.target.value as any)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                >
                  <option value="both">Both / Common (Boys &amp; Girls Brackets)</option>
                  <option value="boys">Boys Bracket Only</option>
                  <option value="girls">Girls Bracket Only</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Tournament Format:</label>
                <select
                  value={newSportFormat}
                  onChange={(e) => setNewSportFormat(e.target.value as any)}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                >
                  <option value="team_match">Team Match (Pure Knockout)</option>
                  <option value="singles_doubles">Singles / Doubles</option>
                  <option value="podium_heat">Podium Heat (Track / Field)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Scoring Unit:</label>
                <input
                  type="text"
                  value={newSportScoringUnit}
                  onChange={(e) => setNewSportScoringUnit(e.target.value)}
                  placeholder="goals / points / seconds"
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Win / Draw / Loss Pts:</label>
                <div className="grid grid-cols-3 gap-1">
                  <input
                    type="number"
                    value={newSportWinPts}
                    onChange={(e) => setNewSportWinPts(Number(e.target.value))}
                    className="h-9 px-2 text-center rounded bg-[#F8FAFC] border border-[#E2E8F0]"
                    title="Win Points"
                  />
                  <input
                    type="number"
                    value={newSportDrawPts}
                    onChange={(e) => setNewSportDrawPts(Number(e.target.value))}
                    className="h-9 px-2 text-center rounded bg-[#F8FAFC] border border-[#E2E8F0]"
                    title="Draw Points"
                  />
                  <input
                    type="number"
                    value={newSportLossPts}
                    onChange={(e) => setNewSportLossPts(Number(e.target.value))}
                    className="h-9 px-2 text-center rounded bg-[#F8FAFC] border border-[#E2E8F0]"
                    title="Loss Points"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Squad Sizes (Playing / Bench):</label>
                <div className="grid grid-cols-2 gap-1">
                  <input
                    type="number"
                    value={newSportSquadSize}
                    onChange={(e) => setNewSportSquadSize(Number(e.target.value))}
                    className="h-9 px-2 text-center rounded bg-[#F8FAFC] border border-[#E2E8F0]"
                    title="Playing Squad Size"
                  />
                  <input
                    type="number"
                    value={newSportBenchSize}
                    onChange={(e) => setNewSportBenchSize(Number(e.target.value))}
                    className="h-9 px-2 text-center rounded bg-[#F8FAFC] border border-[#E2E8F0]"
                    title="Bench Squad Size"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Reporting Time Mins:</label>
                <select
                  value={newSportReportingMins}
                  onChange={(e) => setNewSportReportingMins(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                >
                  <option value={15}>15 Mins Prior (Games)</option>
                  <option value={30}>30 Mins Prior (Track & Field)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#0F172A] mb-1">Rules Summary / Directives:</label>
              <textarea
                rows={3}
                value={newSportRulesSummary}
                onChange={(e) => setNewSportRulesSummary(e.target.value)}
                placeholder="Specific rules, sets, overs, or equipment requirements..."
                className="w-full p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
              />
            </div>

            <button
              type="submit"
              className="py-2.5 px-6 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white font-bold transition-colors flex items-center gap-2 shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>Save & Register Sport Event</span>
            </button>
          </form>
        </section>
        </div>
      )}

      {/* TAB 3: PODIUM RESULTS ENTRY */}
      {activeTab === "podium" && (() => {
        const isIndividualPodiumEvent = (sp: Sport) =>
          sp.format_type === "podium_heat" ||
          sp.category_group === "track" ||
          sp.category_group === "field";
        const allPodiumSports = sportsList.filter(isIndividualPodiumEvent);
        const podiumBracketSports = allPodiumSports.filter((sp) =>
          isSportEnabledForBracket(sp, podiumGender)
        );
        const eventOptions =
          podiumBracketSports.length > 0 ? podiumBracketSports : allPodiumSports;

        const scopedFixtures = fixturesList.filter(
          (f) =>
            f.sport_name.toLowerCase() === podiumSport.toLowerCase() &&
            f.bracket_gender === podiumGender
        );
        const participatingCodes = new Set<string>();
        for (const f of scopedFixtures) {
          if (f.team_a_code && f.team_a_code !== "TBD") participatingCodes.add(f.team_a_code);
          if (f.team_b_code && f.team_b_code !== "TBD") participatingCodes.add(f.team_b_code);
        }
        const podiumDeptOptions =
          participatingCodes.size > 0
            ? AITM_DEPARTMENTS.filter((d) => participatingCodes.has(d.code))
            : AITM_DEPARTMENTS;

        return (
        <section className="bg-white rounded-xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs space-y-6">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A]">
              Record Podium Winners &amp; Medal Positions
            </h2>
          </div>

          <form onSubmit={handleSavePodium} className="space-y-6 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Select Event / Sport:</label>
                <select
                  value={podiumSport}
                  onChange={(e) => {
                    setPodiumSport(e.target.value);
                    setGoldDept("");
                    setSilverDept("");
                    setBronzeDept("");
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                >
                  {eventOptions.map((sp) => (
                    <option key={sp.id} value={sp.name}>
                      {sp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#0F172A] mb-1">Gender Bracket:</label>
                <select
                  value={podiumGender}
                  onChange={(e) => {
                    const nextGender = e.target.value as "boys" | "girls";
                    setPodiumGender(nextGender);
                    setGoldDept("");
                    setSilverDept("");
                    setBronzeDept("");
                    const nextSports = allPodiumSports.filter((sp) =>
                      isSportEnabledForBracket(sp, nextGender)
                    );
                    if (
                      nextSports.length > 0 &&
                      !nextSports.some((sp) => sp.name === podiumSport)
                    ) {
                      setPodiumSport(nextSports[0].name);
                    }
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-bold"
                >
                  <option value="boys">Boys Bracket</option>
                  <option value="girls">Girls Bracket</option>
                </select>
              </div>
            </div>

            {/* 3 Positions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* 1st Gold */}
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-300 space-y-3">
                <div className="font-extrabold text-sm text-amber-900">
                  <span>1st Place (Gold Medal)</span>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Winning Department:</label>
                  <select
                    required
                    value={goldDept}
                    onChange={(e) => setGoldDept(e.target.value)}
                    className="w-full h-8 px-2 rounded bg-white border border-amber-300 font-bold"
                  >
                    <option value="">Select Department</option>
                    {podiumDeptOptions.map((d) => (
                      <option key={d.code} value={d.code}>{d.code} — {d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Student Athlete Name:</label>
                  <input
                    type="text"
                    required
                    value={goldAthlete}
                    onChange={(e) => setGoldAthlete(e.target.value)}
                    placeholder="e.g. Aman Verma"
                    className="w-full h-8 px-2 rounded bg-white border border-amber-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Performance Mark:</label>
                  <input
                    type="text"
                    required
                    value={goldMark}
                    onChange={(e) => setGoldMark(e.target.value)}
                    placeholder="e.g. 10.82 seconds"
                    className="w-full h-8 px-2 rounded bg-white border border-amber-300 font-mono"
                  />
                </div>
              </div>

              {/* 2nd Silver */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-300 space-y-3">
                <div className="font-extrabold text-sm text-slate-800">
                  <span>2nd Place (Silver Medal)</span>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Winning Department:</label>
                  <select
                    required
                    value={silverDept}
                    onChange={(e) => setSilverDept(e.target.value)}
                    className="w-full h-8 px-2 rounded bg-white border border-slate-300 font-bold"
                  >
                    <option value="">Select Department</option>
                    {podiumDeptOptions.map((d) => (
                      <option key={d.code} value={d.code}>{d.code} — {d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Student Athlete Name:</label>
                  <input
                    type="text"
                    required
                    value={silverAthlete}
                    onChange={(e) => setSilverAthlete(e.target.value)}
                    placeholder="e.g. Rahul Vishwakarma"
                    className="w-full h-8 px-2 rounded bg-white border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Performance Mark:</label>
                  <input
                    type="text"
                    required
                    value={silverMark}
                    onChange={(e) => setSilverMark(e.target.value)}
                    placeholder="e.g. 11.05 seconds"
                    className="w-full h-8 px-2 rounded bg-white border border-slate-300 font-mono"
                  />
                </div>
              </div>

              {/* 3rd Bronze */}
              <div className="p-4 rounded-xl bg-amber-50/20 border border-amber-200 space-y-3">
                <div className="font-extrabold text-sm text-amber-950">
                  <span>3rd Place (Bronze Medal)</span>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Winning Department:</label>
                  <select
                    required
                    value={bronzeDept}
                    onChange={(e) => setBronzeDept(e.target.value)}
                    className="w-full h-8 px-2 rounded bg-white border border-amber-200 font-bold"
                  >
                    <option value="">Select Department</option>
                    {podiumDeptOptions.map((d) => (
                      <option key={d.code} value={d.code}>{d.code} — {d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Student Athlete Name:</label>
                  <input
                    type="text"
                    required
                    value={bronzeAthlete}
                    onChange={(e) => setBronzeAthlete(e.target.value)}
                    placeholder="e.g. Aditya Singh"
                    className="w-full h-8 px-2 rounded bg-white border border-amber-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Performance Mark:</label>
                  <input
                    type="text"
                    required
                    value={bronzeMark}
                    onChange={(e) => setBronzeMark(e.target.value)}
                    placeholder="e.g. 11.31 seconds"
                    className="w-full h-8 px-2 rounded bg-white border border-amber-200 font-mono"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="py-2.5 px-6 rounded-lg bg-[#059669] hover:bg-[#059669]/90 text-white font-bold transition-colors flex items-center gap-2 shadow-sm"
            >
              <Award className="w-4 h-4" />
              <span>Record Podium &amp; Update Department Points</span>
            </button>
          </form>
        </section>
        );
      })()}

      {/* TAB 5: ACCESS APPROVALS & TEAM ROLES */}
      {activeTab === "approvals" && (
        <div className="space-y-8">
          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
              <div className="text-xs font-semibold text-[#475569]">Active Officials</div>
              <div className="text-2xl font-extrabold text-[#0F172A] mt-1">
                {approvedOfficials.length}
              </div>
              <div className="text-[11px] text-emerald-600 font-medium mt-0.5">
                ● Approved & Authorized
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
              <div className="text-xs font-semibold text-[#475569]">Pending Admin Requests</div>
              <div className="text-2xl font-extrabold text-[#D97706] mt-1">
                {pendingAdminCount}
              </div>
              <div className="text-[11px] text-amber-700 font-medium mt-0.5">
                Requires Super Admin Ratification
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
              <div className="text-xs font-semibold text-[#475569]">Pending Scorer Requests</div>
              <div className="text-2xl font-extrabold text-[#1E3A8A] mt-1">
                {pendingScorerCount}
              </div>
              <div className="text-[11px] text-blue-700 font-medium mt-0.5">
                Ground Volunteers in Queue
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
              <div className="text-xs font-semibold text-[#475569]">Current Operator Tier</div>
              <div className="text-lg font-extrabold text-[#0F172A] mt-1 truncate">
                {currentUserRole === "super_admin" ? "SUPER ADMIN" : "DEPT ADMIN"}
              </div>
              <div className="text-[11px] text-[#475569] font-medium mt-0.5 truncate">
                {currentUserRole === "super_admin"
                  ? "Full 3-Tier Governance"
                  : "Scorer Approval Rights"}
              </div>
            </div>
          </div>

          {/* SECTION 0: DIRECT ROLE ASSIGNMENT (SUPER ADMIN ONLY) */}
          {currentUserRole === "super_admin" && (
            <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#1E3A8A]" />
                    <h3 className="font-extrabold text-base text-[#0F172A]">
                      Assign Official Role &amp; Credential Hint
                    </h3>
                  </div>
                </div>
              </div>
              <form onSubmit={handleDirectAssignOfficial} className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={newOfficialName}
                    onChange={(e) => setNewOfficialName(e.target.value)}
                    placeholder="e.g. Rahul Verma"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1">
                    Official Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={newOfficialEmail}
                    onChange={(e) => setNewOfficialEmail(e.target.value)}
                    placeholder="official@ashoka.edu.in"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1">
                    Role & Dept
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={newOfficialRole}
                      onChange={(e) =>
                        setNewOfficialRole(
                          e.target.value as "admin" | "sports_coordinator" | "scorer"
                        )
                      }
                      className="w-1/2 px-2 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    >
                      <option value="scorer">Ground Scorer</option>
                      <option value="admin">Department Coordinator</option>
                      <option value="sports_coordinator">Sports Coordinator</option>
                    </select>
                    <select
                      value={newOfficialDept}
                      onChange={(e) => setNewOfficialDept(e.target.value)}
                      className="w-1/2 px-2 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    >
                      {AITM_DEPARTMENTS.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1">
                    Initial Password / Access PIN (Saved to Notes)
                  </label>
                  <input
                    type="text"
                    value={newOfficialNotes}
                    onChange={(e) => setNewOfficialNotes(e.target.value)}
                    placeholder="e.g. AITM@2026"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={isAssigningOfficial}
                    className="w-full py-2 px-3 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-60 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAssigningOfficial ? "Saving..." : "Assign Role"}</span>
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* SECTION 1: PENDING ROLE ACCESS REQUESTS */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#D97706]" />
                  <h3 className="font-extrabold text-base text-[#0F172A]">
                    Pending Access Approvals ({pendingRequests.length})
                  </h3>
                </div>
              </div>

              {currentUserRole === "admin" && (
                <div className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900 font-medium">
                  Notice: As a Department Admin, you can approve Scorer requests only.
                </div>
              )}
            </div>

            {isLoadingOfficials ? (
              <div className="p-8 text-center space-y-2">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[#1E3A8A] border-r-transparent mb-2"></div>
                <div className="text-xs font-semibold text-[#475569]">Loading pending access requests from database...</div>
              </div>
            ) : pendingRequests.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <Check className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-[#0F172A]">Queue Is Clear</h4>
                <p className="text-xs text-[#475569]">
                  No pending access requests in the verification queue.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      <th className="py-3 px-4">Applicant Name</th>
                      <th className="py-3 px-4">Official Email</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3">Requested Role</th>
                      <th className="py-3 px-3">Submitted At</th>
                      {currentUserRole === "super_admin" && (
                        <th className="py-3 px-3">Initial Password / Access PIN (Saved to Notes)</th>
                      )}
                      <th className="py-3 px-4 text-right">Approval Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {pendingRequests.map((req) => {
                      const requiresSuperAdmin =
                        req.role === "admin" || req.role === "sports_coordinator";
                      const canApprove =
                        currentUserRole === "super_admin" ||
                        (!requiresSuperAdmin && currentUserRole === "admin");

                      return (
                        <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-[#0F172A]">
                            {req.full_name}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#475569]">
                            {req.email}
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="px-2 py-0.5 rounded text-xs font-extrabold bg-slate-100 text-slate-800">
                              {req.department_id}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-extrabold uppercase ${
                                req.role === "sports_coordinator"
                                  ? "bg-emerald-100 text-emerald-900 border border-emerald-200"
                                  : req.role === "admin"
                                  ? "bg-blue-100 text-blue-900 border border-blue-200"
                                  : "bg-red-100 text-red-900 border border-red-200"
                              }`}
                            >
                              {req.role === "sports_coordinator"
                                ? "Sports Coordinator"
                                : req.role === "admin"
                                ? "Department Coordinator"
                                : "Ground Scorer"}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-xs text-slate-500 font-mono">
                            {req.created_at}
                          </td>
                          {currentUserRole === "super_admin" && (
                            <td className="py-3.5 px-3">
                              <input
                                type="text"
                                value={pendingNotesById[req.id] ?? req.notes ?? ""}
                                onChange={(e) =>
                                  setPendingNotesById((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional PIN / Password hint"
                                className="w-40 px-2 py-1 rounded border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                              />
                            </td>
                          )}
                          <td className="py-3.5 px-4 text-right">
                            {canApprove ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleApproveRole(req.id, req.role)}
                                  className="py-1 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRejectRole(req.id, req.role)}
                                  className="py-1 px-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors flex items-center gap-1"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 py-1 px-2.5 rounded-md border border-amber-200">
                                <Lock className="w-3 h-3 shrink-0" />
                                <span>Super Admin Required</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* SECTION 2: ACTIVE OFFICIALS ROSTER & GOVERNANCE */}
          <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1E3A8A]" />
                <h3 className="font-extrabold text-base text-[#0F172A]">
                  Active Officials Roster &amp; Governance
                </h3>
              </div>
            </div>

            {isLoadingOfficials ? (
              <div className="p-8 text-center space-y-2">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[#1E3A8A] border-r-transparent mb-2"></div>
                <div className="text-xs font-semibold text-[#475569]">Loading active officials roster from database...</div>
              </div>
            ) : approvedOfficials.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Users className="w-5 h-5" />
                </div>
                <h4 className="text-sm font-bold text-[#0F172A]">No Active Officials Recorded</h4>
                <p className="text-xs text-[#475569] max-w-md mx-auto">
                  Ratified Super Admins, department coordinators, and volunteer scorers will appear here once approved from the queue or registered in Supabase.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                      <th className="py-3 px-4">Official Name</th>
                      <th className="py-3 px-4">Official Email</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3">Role Tier</th>
                      <th className="py-3 px-3">Status</th>
                      {currentUserRole === "super_admin" && (
                        <th className="py-3 px-3">Credentials</th>
                      )}
                      <th className="py-3 px-4 text-right">Access Governance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {approvedOfficials.map((off) => {
                      const isSuperAdmin = off.role === "super_admin";
                      const isSelf = off.email === "convenor.sac@ashoka.edu.in" || off.full_name === currentUserName;
                      const canRevoke =
                        !isSuperAdmin &&
                        !isSelf &&
                        (currentUserRole === "super_admin" || (currentUserRole === "admin" && off.role === "scorer"));

                      return (
                        <tr key={off.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-[#0F172A]">
                            {off.full_name}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#475569]">
                            {off.email}
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-800">
                              {off.department_id}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                off.role === "super_admin"
                                  ? "bg-amber-100 text-amber-900 border border-amber-300"
                                  : off.role === "sports_coordinator"
                                  ? "bg-emerald-100 text-emerald-900 border border-emerald-200"
                                  : off.role === "admin"
                                  ? "bg-blue-100 text-blue-900 border border-blue-200"
                                  : "bg-red-100 text-red-900 border border-red-200"
                              }`}
                            >
                              {off.role === "super_admin"
                                ? "Super Admin"
                                : off.role === "sports_coordinator"
                                ? "Sports Coordinator"
                                : off.role === "admin"
                                ? "Department Coordinator"
                                : "Ground Scorer"}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              Active
                            </span>
                          </td>
                          {/* Credentials column — only Super Admin can see this */}
                          {currentUserRole === "super_admin" && (
                            <td className="py-3.5 px-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {/* Email copy */}
                                <button
                                  type="button"
                                  title="Copy email"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(off.email).catch(() => {});
                                    setNotification(`Copied email: ${off.email}`);
                                    setTimeout(() => setNotification(null), 2500);
                                  }}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-mono border border-slate-200 transition-colors"
                                >
                                  <span className="truncate max-w-[100px]">{off.email.split("@")[0]}</span>
                                  <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                                </button>
                                {/* Access key / notes — view, copy, or inline-edit */}
                                {editingCredId === off.id ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="text"
                                      value={editingCredValue}
                                      onChange={(e) => setEditingCredValue(e.target.value)}
                                      placeholder="PIN / Password hint"
                                      className="w-28 px-1.5 py-0.5 rounded border border-blue-400 text-[11px] font-mono text-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#1E3A8A]"
                                    />
                                    <button
                                      type="button"
                                      disabled={isSavingCredId === off.id}
                                      onClick={() => handleUpdateOfficialNotes(off, editingCredValue)}
                                      title="Save credential hint"
                                      className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[10px] font-bold transition-colors"
                                    >
                                      {isSavingCredId === off.id ? "..." : "Save"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCredId(null);
                                        setEditingCredValue("");
                                      }}
                                      title="Cancel"
                                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold transition-colors"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1">
                                    {off.notes ? (
                                      <>
                                        {revealedCredIds.has(off.id) ? (
                                          <span className="font-mono text-[10px] bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-amber-900 max-w-[90px] truncate">
                                            {off.notes}
                                          </span>
                                        ) : (
                                          <span className="font-mono text-[10px] text-slate-400 tracking-widest">••••••</span>
                                        )}
                                        <button
                                          type="button"
                                          title={revealedCredIds.has(off.id) ? "Hide access key" : "Show access key"}
                                          onClick={() =>
                                            setRevealedCredIds((prev) => {
                                              const next = new Set(prev);
                                              if (next.has(off.id)) next.delete(off.id);
                                              else next.add(off.id);
                                              return next;
                                            })
                                          }
                                          className="text-slate-500 hover:text-slate-800 transition-colors"
                                        >
                                          {revealedCredIds.has(off.id) ? (
                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19M1 1l22 22"/></svg>
                                          ) : (
                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                          )}
                                        </button>
                                        {revealedCredIds.has(off.id) && (
                                          <button
                                            type="button"
                                            title="Copy access key"
                                            onClick={() => {
                                              navigator.clipboard?.writeText(off.notes!).catch(() => {});
                                              setNotification("Copied access key.");
                                              setTimeout(() => setNotification(null), 2500);
                                            }}
                                            className="text-slate-400 hover:text-slate-700 transition-colors"
                                          >
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                                          </button>
                                        )}
                                      </>
                                    ) : (
                                      <span className="text-[10px] text-slate-400 italic">No PIN set</span>
                                    )}
                                    {(off.role === "admin" || off.role === "scorer") && (
                                      <button
                                        type="button"
                                        title="Edit credential hint (notes)"
                                        onClick={() => {
                                          setEditingCredId(off.id);
                                          setEditingCredValue(off.notes || "");
                                        }}
                                        className="ml-0.5 p-0.5 rounded text-slate-400 hover:text-[#1E3A8A] hover:bg-blue-50 transition-colors"
                                      >
                                        <Edit className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          )}
                          <td className="py-3.5 px-4 text-right">
                            {isSuperAdmin ? (
                              <span className="text-[11px] font-semibold text-slate-400 italic">
                                Super Admin
                              </span>
                            ) : canRevoke ? (
                              <button
                                type="button"
                                onClick={() => handleRevokeRole(off)}
                                className="py-1 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors flex items-center gap-1 ml-auto"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                <span>Dismiss</span>
                              </button>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-400">
                                {off.role === "admin" ? "Peer Admin (Protected)" : "Active"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: AUDIT LOGS */}
      {activeTab === "audit" && (
        <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-[#E2E8F0]">
            <h3 className="font-extrabold text-base text-[#0F172A]">
              System Audit Logs & Ratified Actions
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Permanent chronological record of critical score commits, match locking, and roster changes.
            </p>
          </div>

          {auditLogs.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <History className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-[#0F172A]">No Audit Logs Recorded</h4>
              <p className="text-xs text-[#475569] max-w-md mx-auto">
                Administrative actions, score commits, and match locking operations will appear here as they are performed.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3">Action</th>
                    <th className="py-3 px-3">Target Table</th>
                    <th className="py-3 px-4">Performed By</th>
                    <th className="py-3 px-4">Details / Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                            log.action === "LOCK"
                              ? "bg-red-100 text-red-800"
                              : log.action === "INSERT"
                              ? "bg-blue-100 text-blue-800"
                              : log.action === "VERIFY"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600">
                        {log.table_name}
                      </td>
                      <td className="py-3 px-4 font-semibold text-xs text-[#0F172A]">
                        {log.performed_by}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569]">
                        {log.details}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      {/* CRICKET PLAYING XI & CAPTAIN/WK MANAGER MODAL */}
      {squadEditorMatchId && (() => {
        const target = fixturesList.find((m) => m.id === squadEditorMatchId);
        if (!target) return null;
        const metaA = AITM_DEPARTMENTS.find((d) => d.code === target.team_a_code);
        const metaB = AITM_DEPARTMENTS.find((d) => d.code === target.team_b_code);
        const cState = parseCricketState(target.match_state, undefined, undefined, target.total_overs);
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 max-w-4xl w-full shadow-2xl space-y-5 my-8">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-base text-[#0F172A]">
                    Cricket Playing XI, (c)/(wk) &amp; Batting Order — {target.team_a_code} vs{" "}
                    {target.team_b_code}
                  </h3>
                  <p className="text-xs text-[#475569] mt-0.5">
                    {target.stage_label} • {cState.totalOvers} Overs Match • Changes sync live to Scorer &amp; Scorecard.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSquadEditorMatchId(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F172A]"
                >
                  Done
                </button>
              </div>

              <CricketSquadManager
                teamACode={target.team_a_code}
                teamAName={metaA?.name || target.team_a_code}
                teamAColor={metaA?.color || "#1E3A8A"}
                teamBCode={target.team_b_code}
                teamBName={metaB?.name || target.team_b_code}
                teamBColor={metaB?.color || "#DC2626"}
                state={cState}
                isLocked={target.is_locked}
                onChangeState={(nextState, detail) =>
                  handleAdminCricketSquadUpdate(target.id, nextState, detail)
                }
              />
            </div>
          </div>
        );
      })()}
    </div>
  );
}
