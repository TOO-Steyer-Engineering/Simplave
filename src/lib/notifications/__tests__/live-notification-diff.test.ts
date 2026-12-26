import { describe, expect, it } from "vitest";
import {
  LIVE_NOTIFICATION_POLL_INTERVAL_MS,
  NOTIFICATION_BELL_FALLBACK_POLL_MS,
  NOTIFICATION_SOURCE,
  OPEN_CHAT_EVENT,
  shouldDispatchLiveNotificationSync,
  diffNewNotifications,
  filterRememberedLiveRows,
  groupLiveToastBursts,
  toastTypeForCategory,
  type LiveNotificationRow,
} from "@/lib/notifications/live-notification-diff";

function row(partial: Partial<LiveNotificationRow> & Pick<LiveNotificationRow, "id">): LiveNotificationRow {
  return {
    category: "INFO",
    title: "T",
    body: null,
    link: null,
    source_type: null,
    source_id: null,
    ...partial,
  };
}

describe("live-notification-diff", () => {
  it("pollt alle 5 Sekunden", () => {
    expect(LIVE_NOTIFICATION_POLL_INTERVAL_MS).toBe(5000);
  });

  it("Glocke pollt nur noch als 60s-Fallback", () => {
    expect(NOTIFICATION_BELL_FALLBACK_POLL_MS).toBe(60_000);
  });

  it("definiert Chat-Glockenquelle und open-chat Event", () => {
    expect(NOTIFICATION_SOURCE.CHAT_MESSAGE).toBe("CHAT_MESSAGE");
    expect(OPEN_CHAT_EVENT).toBe("easyerp:open-chat");
  });

  it("definiert das Event zum Öffnen der globalen Suche", async () => {
    const { OPEN_GLOBAL_SEARCH_EVENT } = await import("@/lib/notifications/live-notification-diff");
    expect(OPEN_GLOBAL_SEARCH_EVENT).toBe("easyerp:open-global-search");
  });

  it("dispatcht Sync nur bei etabliertem Baseline und neuen IDs", () => {
    expect(shouldDispatchLiveNotificationSync(false, 3)).toBe(false);
    expect(shouldDispatchLiveNotificationSync(true, 0)).toBe(false);
    expect(shouldDispatchLiveNotificationSync(true, 1)).toBe(true);
  });

  it("mappt Kategorien auf Toast-Typen", () => {
    expect(toastTypeForCategory("INFO")).toBe("info");
    expect(toastTypeForCategory("SUPPORT")).toBe("info");
    expect(toastTypeForCategory("WARNING")).toBe("warning");
    expect(toastTypeForCategory("ACTION")).toBe("warning");
    expect(toastTypeForCategory("APPROVAL")).toBe("warning");
  });

  it("liefert nur IDs, die nicht in der Baseline sind", () => {
    const baseline = new Set(["a"]);
    const incoming = [row({ id: "a" }), row({ id: "b", title: "Neu" })];
    expect(diffNewNotifications(baseline, incoming).map((n) => n.id)).toEqual(["b"]);
  });

  it("bündelt mehrere Zeilen desselben source_type", () => {
    const incoming = [
      row({ id: "1", source_type: "MAIL_EMAIL_RECEIVED", title: "A" }),
      row({ id: "2", source_type: "MAIL_EMAIL_RECEIVED", title: "B" }),
      row({ id: "3", source_type: "FINANCE_PAYMENT_BOOKED", title: "Z" }),
    ];
    const groups = groupLiveToastBursts(incoming);
    const mail = groups.find((g) => g.sourceType === "MAIL_EMAIL_RECEIVED");
    const pay = groups.find((g) => g.sourceType === "FINANCE_PAYMENT_BOOKED");
    expect(mail).toEqual({
      kind: "burst",
      sourceType: "MAIL_EMAIL_RECEIVED",
      rows: [incoming[0], incoming[1]],
    });
    expect(pay?.kind).toBe("single");
    expect(pay?.rows).toHaveLength(1);
  });

  it("filtert lokal bereits getoastete Quellen", () => {
    const incoming = [
      row({ id: "1", source_type: "FINANCE_PAYMENT_BOOKED", source_id: "pay-1" }),
      row({ id: "2", source_type: "FINANCE_PAYMENT_BOOKED", source_id: "pay-2" }),
    ];
    const filtered = filterRememberedLiveRows(incoming, (type, id) => type === "FINANCE_PAYMENT_BOOKED" && id === "pay-1");
    expect(filtered.map((n) => n.id)).toEqual(["2"]);
  });

  it("bündelt Kalender-Einladungen als Burst", () => {
    const incoming = [
      row({ id: "1", source_type: "CALENDAR_INVITE_RECEIVED", title: "A" }),
      row({ id: "2", source_type: "CALENDAR_INVITE_RECEIVED", title: "B" }),
    ];
    const groups = groupLiveToastBursts(incoming);
    expect(groups).toEqual([
      {
        kind: "burst",
        sourceType: "CALENDAR_INVITE_RECEIVED",
        rows: incoming,
      },
    ]);
  });
});
