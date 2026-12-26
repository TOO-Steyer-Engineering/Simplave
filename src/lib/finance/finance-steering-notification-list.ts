import type { SupabaseClient } from "@supabase/supabase-js";
import { FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE } from "./finance-steering-notification-model";
import type { FinanceSteeringNotificationPayloadV1 } from "./finance-steering-notification-model";

export type FinanceSteeringInAppNotificationRow = {
  id: string;
  category: string;
  title: string;
  body: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
  payload: unknown;
};

/** Toast copy for finance steering: the sentence from the catalog, without the stored audit appendix. */
export function resolveFinanceSteeringLiveToastBody(
  t: (key: string, vars?: Record<string, string | number>) => string,
  row: { source_type: string | null; body: string | null; payload?: unknown }
): string | null {
  if (row.source_type !== FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE) return null;
  const payload = parseFinanceSteeringNotificationPayload(row.payload);
  if (payload) {
    const sentence = t(payload.bodyKey, payload.bodyParams).trim();
    return sentence.length > 0 ? sentence : null;
  }
  const first = row.body?.split(/\n\s*\n/)[0]?.trim();
  return first && first.length > 0 ? first : null;
}

export function parseFinanceSteeringNotificationPayload(
  raw: unknown
): FinanceSteeringNotificationPayloadV1 | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.v !== 1) return null;
  if (typeof o.ruleId !== "string" || typeof o.contextKey !== "string") return null;
  if (o.context !== "overview" && o.context !== "steering") return null;
  if (o.kind !== "info" && o.kind !== "reminder" && o.kind !== "escalation" && o.kind !== "action_required") {
    return null;
  }
  if (typeof o.titleKey !== "string" || typeof o.bodyKey !== "string") return null;
  return o as unknown as FinanceSteeringNotificationPayloadV1;
}

export async function listRecentFinanceSteeringInAppNotifications(
  supabase: SupabaseClient,
  limit = 5
): Promise<FinanceSteeringInAppNotificationRow[]> {
  const { data, error } = await supabase
    .from("hr_core_notifications")
    .select("id, category, title, body, link, is_read, created_at, payload")
    .eq("source_type", FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE)
    .eq("is_archived", false)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as FinanceSteeringInAppNotificationRow[];
}
