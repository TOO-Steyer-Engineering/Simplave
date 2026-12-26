import type { InAppNotificationCategory } from "@/lib/notifications/create-in-app-notifications";

export type ReceiptScanNotifyStatus = "ready" | "needs_review" | "failed";

export function receiptScanNotificationCopy(status: ReceiptScanNotifyStatus): {
  title: string;
  body: string;
  category: InAppNotificationCategory;
} {
  if (status === "ready") {
    return {
      category: "INFO",
      title: "Belegscan fertig",
      body: "Die Extraktion ist abgeschlossen.",
    };
  }
  if (status === "needs_review") {
    return {
      category: "ACTION",
      title: "Belegscan prüfen",
      body: "Der Scan braucht eine kurze Prüfung.",
    };
  }
  return {
    category: "WARNING",
    title: "Belegscan fehlgeschlagen",
    body: "Die Extraktion ist fehlgeschlagen.",
  };
}
