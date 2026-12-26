"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  createClient as createSupabaseClient,
  hasBrowserDatabaseConfig,
} from "@/lib/database/browser";
import { useT } from "@/i18n/useT";
import { notificationToastApi } from "@/lib/ui/notification-toast";
import { openChatEvent } from "@/lib/chat/open-chat-event";
import {
  LIVE_NOTIFICATION_POLL_INTERVAL_MS,
  LIVE_NOTIFICATION_SYNC_EVENT,
  NOTIFICATION_SOURCE,
  OPEN_ATLAS_EVENT,
  diffNewNotifications,
  filterRememberedLiveRows,
  groupLiveToastBursts,
  shouldDispatchLiveNotificationSync,
  toastTypeForCategory,
  type LiveNotificationRow,
} from "@/lib/notifications/live-notification-diff";
import { wasToastSourceRemembered } from "@/lib/notifications/live-toast-dedupe";
import { resolveFinanceSteeringLiveToastBody } from "@/lib/finance/finance-steering-notification-list";

const WATCH_SELECT = "id, category, title, body, link, source_type, source_id, payload";

export function LiveNotificationWatcher() {
  const t = useT();
  const router = useRouter();
  const baselineRef = useRef<Set<string> | null>(null);
  const supabaseRef = useRef<ReturnType<typeof createSupabaseClient> | null>(null);

  useEffect(() => {
    if (!hasBrowserDatabaseConfig()) return;
    try {
      supabaseRef.current = createSupabaseClient();
    } catch {
      return;
    }

    async function poll() {
      const supabase = supabaseRef.current;
      if (!supabase) return;
      const { data, error } = await supabase
        .from("hr_core_notifications")
        .select(WATCH_SELECT)
        .eq("is_archived", false)
        .eq("is_read", false)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) return;
      const incoming = (data ?? []) as LiveNotificationRow[];
      const baseline = baselineRef.current;
      if (!baseline) {
        baselineRef.current = new Set(incoming.map((row) => row.id));
        return;
      }
      const newRows = diffNewNotifications(baseline, incoming);
      if (shouldDispatchLiveNotificationSync(true, newRows.length)) {
        window.dispatchEvent(new Event(LIVE_NOTIFICATION_SYNC_EVENT));
      }
      const fresh = filterRememberedLiveRows(newRows, wasToastSourceRemembered);
      for (const row of incoming) baseline.add(row.id);
      if (fresh.length === 0) return;

      for (const group of groupLiveToastBursts(fresh)) {
        const first = group.rows[0];
        if (!first) continue;
        const type = toastTypeForCategory(first.category);
        const show = notificationToastApi[type];
        if (group.kind === "burst" && group.sourceType === NOTIFICATION_SOURCE.MAIL_EMAIL_RECEIVED) {
          show(t("dashboard.notifications.live.mailReceivedBurst", { count: group.rows.length }), {
            description: t("dashboard.notifications.live.mailReceivedBurstBody"),
            action: {
              label: t("dashboard.notifications.live.open"),
              onClick: () => router.push(first.link || "/dashboard/mail"),
            },
          });
          continue;
        }
        if (group.kind === "burst" && group.sourceType === NOTIFICATION_SOURCE.CALENDAR_INVITE_RECEIVED) {
          show(t("dashboard.notifications.live.calendarInviteBurst", { count: group.rows.length }), {
            description: t("dashboard.notifications.live.calendarInviteBurstBody"),
            action: {
              label: t("dashboard.notifications.live.open"),
              onClick: () => router.push(first.link || "/dashboard/mail/calendar"),
            },
          });
          continue;
        }
        if (group.kind === "burst") {
          show(first.title, {
            description: t("dashboard.notifications.live.burstBody", { count: group.rows.length }),
            action: first.link
              ? {
                  label: t("dashboard.notifications.live.open"),
                  onClick: () => router.push(first.link as string),
                }
              : undefined,
          });
          continue;
        }
        const openChat = group.sourceType === NOTIFICATION_SOURCE.CHAT_MESSAGE;
        const openAtlas = group.sourceType === NOTIFICATION_SOURCE.ATLAS_RESEARCH;
        show(first.title, {
          description: resolveFinanceSteeringLiveToastBody(t, first) ?? first.body ?? undefined,
          action:
            openChat || openAtlas || first.link
              ? {
                  label: t("dashboard.notifications.live.open"),
                  onClick: () => {
                    if (openChat) {
                      window.dispatchEvent(openChatEvent(first.source_id ?? ""));
                      return;
                    }
                    if (openAtlas) {
                      window.dispatchEvent(new Event(OPEN_ATLAS_EVENT));
                      return;
                    }
                    if (first.link) router.push(first.link);
                  },
                }
              : undefined,
        });
      }
    }

    void poll();
    const interval = window.setInterval(() => void poll(), LIVE_NOTIFICATION_POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [router, t]);

  return null;
}
