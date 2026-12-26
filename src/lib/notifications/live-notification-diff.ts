export function shouldDispatchLiveNotificationSync(
  baselineEstablished: boolean,
  newIdCount: number,
): boolean {
  return baselineEstablished && newIdCount > 0;
}

export const LIVE_NOTIFICATION_POLL_INTERVAL_MS = 5000;
export const NOTIFICATION_BELL_FALLBACK_POLL_MS = 60_000;

export const LIVE_NOTIFICATION_SYNC_EVENT = "easyerp:notifications-changed";

export const OPEN_ATLAS_EVENT = "easyerp:open-atlas";

export const OPEN_CHAT_EVENT = "easyerp:open-chat";

export const OPEN_GLOBAL_SEARCH_EVENT = "easyerp:open-global-search";

export const NOTIFICATION_SOURCE = {
  MAIL_EMAIL_RECEIVED: "MAIL_EMAIL_RECEIVED",
  FINANCE_PAYMENT_BOOKED: "FINANCE_PAYMENT_BOOKED",
  ATLAS_RESEARCH: "ATLAS_RESEARCH",
  TASK_ASSIGNED: "TASK_ASSIGNED",
  HR_LEAVE_SUBMITTED: "HR_LEAVE_SUBMITTED",
  HR_FLEXTIME_SUBMITTED: "HR_FLEXTIME_SUBMITTED",
  HR_LEAVE_DECIDED: "HR_LEAVE_DECIDED",
  HR_FLEXTIME_DECIDED: "HR_FLEXTIME_DECIDED",
  CRM_LEAD_ASSIGNED: "CRM_LEAD_ASSIGNED",
  FINANCE_RECEIPT_SCAN_READY: "FINANCE_RECEIPT_SCAN_READY",
  FINANCE_INVOICE_PROJECT_APPROVAL: "FINANCE_INVOICE_PROJECT_APPROVAL",
  FILES_ITEM_SHARED: "FILES_ITEM_SHARED",
  CALENDAR_INVITE_RECEIVED: "CALENDAR_INVITE_RECEIVED",
  INTERNAL_ANNOUNCEMENT: "INTERNAL_ANNOUNCEMENT",
  TENANT_JOIN_REQUEST: "TENANT_JOIN_REQUEST",
  CHAT_MESSAGE: "CHAT_MESSAGE",
} as const;

export type LiveToastType = "success" | "error" | "warning" | "info";

export type LiveNotificationRow = {
  id: string;
  category: string;
  title: string;
  body: string | null;
  link: string | null;
  source_type: string | null;
  source_id: string | null;
  payload?: unknown;
};

export type LiveToastBurst = {
  kind: "single" | "burst";
  sourceType: string | null;
  rows: LiveNotificationRow[];
};

export function toastTypeForCategory(category: string): LiveToastType {
  if (category === "WARNING" || category === "ACTION" || category === "APPROVAL") return "warning";
  return "info";
}

export function diffNewNotifications(
  baselineIds: ReadonlySet<string>,
  incoming: LiveNotificationRow[],
): LiveNotificationRow[] {
  return incoming.filter((row) => !baselineIds.has(row.id));
}

export function filterRememberedLiveRows(
  rows: LiveNotificationRow[],
  remembered: (sourceType: string, sourceId: string) => boolean,
): LiveNotificationRow[] {
  return rows.filter((row) => {
    if (!row.source_type || !row.source_id) return true;
    return !remembered(row.source_type, row.source_id);
  });
}

export function groupLiveToastBursts(rows: LiveNotificationRow[]): LiveToastBurst[] {
  const byType = new Map<string, LiveNotificationRow[]>();
  const untyped: LiveNotificationRow[] = [];
  for (const row of rows) {
    if (!row.source_type) {
      untyped.push(row);
      continue;
    }
    const list = byType.get(row.source_type) ?? [];
    list.push(row);
    byType.set(row.source_type, list);
  }
  const groups: LiveToastBurst[] = [];
  for (const [sourceType, list] of byType) {
    groups.push({
      kind: list.length > 1 ? "burst" : "single",
      sourceType,
      rows: list,
    });
  }
  for (const row of untyped) {
    groups.push({ kind: "single", sourceType: null, rows: [row] });
  }
  return groups;
}
