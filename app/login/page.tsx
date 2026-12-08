"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  KeyRound,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  UserPlus,
  Clock,
  User,
  Info,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { AITM_DEPARTMENTS } from "@/lib/constants/departments";

export default function LoginPage() {
  const router = useRouter();

  // Active top tab: "signin" | "request"
  const [activeTab, setActiveTab] = useState<"signin" | "request">("signin");

  // Sign In state
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");

  // Request Access state
  const [reqFullName, setReqFullName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqPassword, setReqPassword] = useState("");
  const [reqDept, setReqDept] = useState("CSE");
  const [reqRole, setReqRole] = useState<"admin" | "sports_coordinator" | "scorer">("scorer");

  // Forgot Password state
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  // UI status
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);

  // Handle Official Sign In
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setWarningMsg(null);
    setSuccessMsg(null);

    const email = signInEmail.trim().toLowerCase();
    const password = signInPassword;

    if (!email || !password) {
      setErrorMsg("Please enter both email and password.");
      setIsLoading(false);
      return;
    }

    if (!isValidEmail(email)) {
      setErrorMsg("Please enter a valid registered email address.");
      setIsLoading(false);
      return;
    }

    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (!hasSupabaseUrl) {
        throw new Error("Database service is not configured. Please check connection settings.");
      }

      // 1. Supabase Auth Sign In
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error("Unable to retrieve user session.");
      }

      const resolvedEmail = (authData.user.email || email).trim().toLowerCase();

      // 2. Query 3-tier user_roles record by user_id OR case-insensitive email
      const { data: roleRows, error: roleError } = await (supabase as any)
        .from("user_roles")
        .select("id, user_id, role, approval_status, full_name, department_id, email")
        .or(`user_id.eq.${authData.user.id},email.ilike.${resolvedEmail}`)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (roleError) {
        console.error("Error querying user roles:", roleError);
      }

      // 3. Evaluate Approval Status & Role Binding
      const allowedRoles = ["super_admin", "sports_coordinator", "admin", "scorer"];
      if (!roleRows || !allowedRoles.includes(roleRows.role)) {
        await supabase.auth.signOut();
        setWarningMsg(
          "Account authenticated, but this email is not registered with an active official role. Please submit an Access Request or contact the SAC Convenor."
        );
        setIsLoading(false);
        return;
      }

      if (roleRows.approval_status === "pending") {
        await supabase.auth.signOut();
        setWarningMsg(
          `Your access request as "${roleRows.role.toUpperCase()}" is currently PENDING approval from the Super Admin / Sports Council. Please check back after approval.`
        );
        setIsLoading(false);
        return;
      }

      if (roleRows.approval_status === "rejected") {
        await supabase.auth.signOut();
        setErrorMsg(
          `Your access request for role "${roleRows.role.toUpperCase()}" was REJECTED by college administration. Contact the Super Admin if this is an error.`
        );
        setIsLoading(false);
        return;
      }

      // Link auth.uid() to email-preassigned role row on first sign-in
      if (!roleRows.user_id && roleRows.id) {
        try {
          await (supabase as any)
            .from("user_roles")
            .update({ user_id: authData.user.id })
            .eq("id", roleRows.id);
        } catch {}
      }

      // Approved! Save session role in local storage
      if (typeof window !== "undefined") {
        localStorage.setItem("ashoka_auth_role", roleRows.role);
        localStorage.setItem("ashoka_auth_user", resolvedEmail);
        localStorage.setItem("ashoka_auth_name", roleRows.full_name || "");
        localStorage.setItem("ashoka_auth_dept", roleRows.department_id || "");
      }

      if (roleRows.role === "scorer") {
        router.push("/scorer");
      } else {
        router.push("/admin");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Forgot Password Email Dispatch
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setWarningMsg(null);
    setSuccessMsg(null);

    const email = resetEmail.trim().toLowerCase();
    if (!email || !isValidEmail(email)) {
      setErrorMsg("Please enter a valid registered email address to receive the reset link.");
      setIsLoading(false);
      return;
    }

    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (!hasSupabaseUrl) {
        throw new Error("Database service is not configured. Please check connection settings.");
      }

      const redirectTo = `${window.location.origin}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;

      setSuccessMsg(
        `Password reset link sent to ${email}. Please check your inbox and spam/junk folder.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || "Unable to send password reset email. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Request Access (Sign Up + Pending user_roles row)
  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setWarningMsg(null);
    setSuccessMsg(null);

    const fullName = reqFullName.trim();
    const email = reqEmail.trim();
    const password = reqPassword;

    if (!fullName || !email || !password) {
      setErrorMsg("Please complete all required fields.");
      setIsLoading(false);
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      setIsLoading(false);
      return;
    }

    try {
      const hasSupabaseUrl =
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

      if (!hasSupabaseUrl) {
        throw new Error("Database service is not configured. Please check connection settings.");
      }

      // Resolve canonical department_id from departments table (fallback to dept-<code>)
      let resolvedDeptId = `dept-${reqDept.toLowerCase().replace(/\./g, "")}`;
      try {
        const { data: deptRow } = await (supabase as any)
          .from("departments")
          .select("id")
          .eq("short_code", reqDept)
          .maybeSingle();
        if (deptRow?.id) {
          resolvedDeptId = deptRow.id;
        }
      } catch {
        // Use fallback resolvedDeptId
      }

      // 1. Create auth user in Supabase
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            department_id: resolvedDeptId,
            department_code: reqDept,
          },
        },
      });

      if (signUpError) throw signUpError;

      const userId = authData.user?.id;

      // 2. Insert pending row into user_roles
      if (userId) {
        const { error: roleInsertError } = await (supabase as any).from("user_roles").insert({
          user_id: userId,
          email,
          full_name: fullName,
          role: reqRole,
          approval_status: "pending",
          department_id: resolvedDeptId,
          assigned_by: "Self Registered",
        });

        if (roleInsertError) {
          console.warn("Notice: user_roles insert through RLS:", roleInsertError);
        }
      }

      setSuccessMsg(
        `Access request submitted! Your account (${email}) is awaiting approval from the Sports Council. An Admin or Super Admin will review your "${reqRole.toUpperCase()}" role.`
      );
      // Reset form
      setReqFullName("");
      setReqEmail("");
      setReqPassword("");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to submit access request. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8 bg-[#F8FAFC]">
      <div className="max-w-md w-full space-y-5">
        {/* Header */}
        <div className="text-center space-y-1.5">
          <div className="relative w-14 h-14 rounded-2xl bg-white border border-[#E2E8F0] p-1 flex items-center justify-center mx-auto shadow-sm">
            <Image
              src="/images/ashoka-logo.png"
              alt="Ashoka Institute of Technology and Management"
              width={52}
              height={52}
              className="w-full h-full object-contain"
              priority
            />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] tracking-tight">
            AshokaSports Live
          </h1>
        </div>

        {/* Public Notice Banner */}
        <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-[#1E3A8A] flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1E3A8A]" />
          <div>
            <span className="font-bold">Students & Public Spectators:</span> No login is required!
            All match live scores, standings, and athlete rosters are publicly accessible on the{" "}
            <Link href="/" className="font-bold underline hover:text-blue-900">
              Live Home Portal
            </Link>
            .
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-7 shadow-xs space-y-5">
          {/* Top 2-Tab Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setActiveTab("signin");
                setErrorMsg(null);
                setWarningMsg(null);
                setSuccessMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === "signin"
                  ? "bg-white text-[#1E3A8A] shadow-xs border border-slate-200"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Official Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("request");
                setErrorMsg(null);
                setWarningMsg(null);
                setSuccessMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === "request"
                  ? "bg-white text-[#1E3A8A] shadow-xs border border-slate-200"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Request Access</span>
            </button>
          </div>

          {/* Feedback Messages */}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {warningMsg && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-start gap-2">
              <Clock className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <span className="font-bold">Pending Approval: </span>
                <span>{warningMsg}</span>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: OFFICIAL SIGN IN OR FORGOT PASSWORD */}
          {activeTab === "signin" && !showForgotPassword && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="official.name@ashoka.edu.in"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(signInEmail.trim().toLowerCase());
                      setShowForgotPassword(true);
                      setErrorMsg(null);
                      setWarningMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-[11px] font-bold text-[#1E3A8A] hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
              >
                <span>{isLoading ? "Signing In..." : "Sign In to Official Console"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {activeTab === "signin" && showForgotPassword && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-extrabold text-[#0F172A]">Reset Your Password</h2>
                <p className="text-xs text-[#475569]">
                  Enter your registered email address and we will send you a secure password reset link.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="official.name@ashoka.edu.in"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
              >
                <span>{isLoading ? "Sending Reset Link..." : "Send Password Reset Link"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForgotPassword(false);
                  setErrorMsg(null);
                  setWarningMsg(null);
                  setSuccessMsg(null);
                }}
                className="w-full text-center text-xs font-bold text-[#475569] hover:text-[#1E3A8A]"
              >
                ← Back to Official Sign In
              </button>
            </form>
          )}

          {/* TAB 2: REQUEST ACCESS */}
          {activeTab === "request" && (
            <form onSubmit={handleRequestAccess} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={reqFullName}
                    onChange={(e) => setReqFullName(e.target.value)}
                    placeholder="e.g. Dr. Rajesh Sharma / Volunteer Name"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  College Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="official.name@ashoka.edu.in"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Choose Password
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={reqPassword}
                    onChange={(e) => setReqPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {reqRole === "admin" ? "Department (Coordinator)" : "Department"}
                  </label>
                  <select
                    required
                    value={reqDept}
                    onChange={(e) => setReqDept(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  >
                    {AITM_DEPARTMENTS.map((dept) => (
                      <option key={dept.code} value={dept.code}>
                        {dept.code} ({dept.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    Requested Role
                  </label>
                  <select
                    value={reqRole}
                    onChange={(e) => setReqRole(e.target.value as "admin" | "sports_coordinator" | "scorer")}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]"
                  >
                    <option value="scorer">Ground Scorer</option>
                    <option value="admin">Department Coordinator</option>
                    <option value="sports_coordinator">Sports Coordinator</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1E3A8A] hover:bg-[#1E3A8A]/90 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
              >
                <span>{isLoading ? "Submitting Request..." : "Submit Access Request"}</span>
                <UserPlus className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>

        {/* Back Link */}
        <div className="text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-[#1E3A8A] hover:underline"
          >
            ← Return to Public Live Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
