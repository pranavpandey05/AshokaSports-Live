import { supabase } from "@/lib/supabase/client";

export interface MatchNotificationItem {
  id: string;
  match_id: string | null;
  department_code: string;
  title: string;
  message: string;
  notification_type: "pre_match_reminder" | "squad_alert" | "schedule_update" | string;
  scheduled_for?: string | null;
  is_read: boolean;
  webhook_dispatched?: boolean;
  created_by?: string | null;
  created_at: string;
}

const LOCAL_NOTIF_KEY = "ashoka_match_notifications_v1";

export function readLocalMatchNotifications(): MatchNotificationItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LOCAL_NOTIF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalMatchNotifications(items: MatchNotificationItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_NOTIF_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {}
}

/**
 * Optional external push/email/webhook dispatch hook.
 * Triggers cleanly if NEXT_PUBLIC_MATCH_WEBHOOK_URL is configured; never blocks UI.
 */
async function dispatchExternalMatchWebhook(payload: Record<string, unknown>): Promise<boolean> {
  const webhookUrl = process.env.NEXT_PUBLIC_MATCH_WEBHOOK_URL;
  if (!webhookUrl || !webhookUrl.startsWith("http")) return false;
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchMatchNotifications(
  departmentFilter?: string | null
): Promise<MatchNotificationItem[]> {
  const local = readLocalMatchNotifications();
  const hasSupabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

  if (!hasSupabaseUrl) {
    return filterNotificationsByDept(local, departmentFilter);
  }

  try {
    const { data, error } = await (supabase as any)
      .from("match_notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error && Array.isArray(data)) {
      const merged = data as MatchNotificationItem[];
      writeLocalMatchNotifications(merged);
      return filterNotificationsByDept(merged, departmentFilter);
    }
  } catch {
    // Fall back to local cache
  }

  return filterNotificationsByDept(local, departmentFilter);
}

export function filterNotificationsByDept(
  items: MatchNotificationItem[],
  departmentFilter?: string | null
): MatchNotificationItem[] {
  if (!departmentFilter) return items;
  const code = departmentFilter.toUpperCase();
  return items.filter(
    (n) => n.department_code === "ALL" || n.department_code.toUpperCase() === code
  );
}

export async function createPreMatchNotification(input: {
  matchId: string | null;
  departmentCode: string;
  title: string;
  message: string;
  notificationType?: "pre_match_reminder" | "squad_alert" | "schedule_update";
  scheduledFor?: string | null;
  createdBy?: string | null;
}): Promise<MatchNotificationItem> {
  const webhookSent = await dispatchExternalMatchWebhook({
    event: input.notificationType || "pre_match_reminder",
    matchId: input.matchId,
    departmentCode: input.departmentCode,
    title: input.title,
    message: input.message,
    scheduledFor: input.scheduledFor || null,
    timestamp: new Date().toISOString(),
  });

  const fallbackItem: MatchNotificationItem = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    match_id: input.matchId,
    department_code: input.departmentCode.toUpperCase(),
    title: input.title,
    message: input.message,
    notification_type: input.notificationType || "pre_match_reminder",
    scheduled_for: input.scheduledFor || null,
    is_read: false,
    webhook_dispatched: webhookSent,
    created_by: input.createdBy || "Sports Coordinator",
    created_at: new Date().toISOString(),
  };

  const hasSupabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

  if (hasSupabaseUrl) {
    try {
      const { data, error } = await (supabase as any)
        .from("match_notifications")
        .insert({
          match_id: input.matchId,
          department_code: input.departmentCode.toUpperCase(),
          title: input.title,
          message: input.message,
          notification_type: input.notificationType || "pre_match_reminder",
          scheduled_for: input.scheduledFor || null,
          is_read: false,
          webhook_dispatched: webhookSent,
          created_by: input.createdBy || "Sports Coordinator",
        })
        .select("*")
        .single();

      if (!error && data) {
        const current = readLocalMatchNotifications();
        writeLocalMatchNotifications([data as MatchNotificationItem, ...current]);
        return data as MatchNotificationItem;
      }
    } catch {
      // Fall back to local cache
    }
  }

  const current = readLocalMatchNotifications();
  writeLocalMatchNotifications([fallbackItem, ...current]);
  return fallbackItem;
}

export async function markNotificationRead(id: string): Promise<void> {
  const updatedLocal = readLocalMatchNotifications().map((n) =>
    n.id === id ? { ...n, is_read: true } : n
  );
  writeLocalMatchNotifications(updatedLocal);

  const hasSupabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("http");

  if (hasSupabaseUrl && !id.startsWith("notif-")) {
    try {
      await (supabase as any)
        .from("match_notifications")
        .update({ is_read: true })
        .eq("id", id);
    } catch {}
  }
}
