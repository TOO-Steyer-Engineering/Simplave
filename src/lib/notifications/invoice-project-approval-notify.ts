import type { InAppNotificationCategory } from "@/lib/notifications/create-in-app-notifications";

export type InvoiceProjectApprovalNotifyState = "pending" | "approved" | "rejected";

export function invoiceProjectApprovalCopy(state: InvoiceProjectApprovalNotifyState): {
  title: string;
  body: string;
  category: InAppNotificationCategory;
} {
  if (state === "pending") {
    return {
      category: "APPROVAL",
      title: "Projektfreigabe nötig",
      body: "Eine Rechnung wartet auf die Projektfreigabe.",
    };
  }
  if (state === "approved") {
    return {
      category: "INFO",
      title: "Projektfreigabe erteilt",
      body: "Die Rechnung darf weiterverarbeitet werden.",
    };
  }
  return {
    category: "WARNING",
    title: "Projektfreigabe abgelehnt",
    body: "Die Projektfreigabe zur Rechnung wurde abgelehnt.",
  };
}
