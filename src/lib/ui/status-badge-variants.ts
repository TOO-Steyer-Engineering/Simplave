import type { VariantProps } from "class-variance-authority";

import { badgeVariants } from "@/components/ui/badge";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/*
 * Fünf Statustöne (Inhaber Okt. 2026), dargestellt als Punkt mit Icon (ui-status):
 * success = erledigt, warning = offen/wartet, danger = Fehler/abgelehnt,
 * info = läuft/versendet (Firmenfarbe), neutral = Entwurf/inaktiv.
 */

export function entityStatusBadgeVariant(status: string): BadgeVariant {
  if (status === "active") return "success";
  if (status === "blocked") return "danger";
  return "neutral";
}

export function paymentStatusBadgeVariant(status: string): BadgeVariant {
  if (status === "succeeded") return "success";
  if (status === "failed") return "danger";
  if (status === "pending") return "warning";
  return "neutral";
}

export function projectStatusBadgeVariant(status: string): BadgeVariant {
  if (status === "ACTIVE") return "info";
  if (status === "COMPLETED") return "success";
  if (status === "CANCELLED") return "danger";
  return "neutral";
}

/** HR-Core Mitarbeiterstatus (ACTIVE, ONBOARDING, …). */
export function employeeStatusBadgeVariant(status: string): BadgeVariant {
  const normalized = status.trim().toUpperCase();
  if (normalized === "ACTIVE") return "success";
  if (normalized === "ONBOARDING") return "info";
  if (normalized === "OFFBOARDING") return "warning";
  return "neutral";
}

/** Finance-Core-Dokumente (Angebot, Bestellung, Rechnung, Gutschrift, Mahnung). */
export function financeDocumentStatusBadgeVariant(status: string): BadgeVariant {
  if (["paid", "accepted", "completed", "finalized", "confirmed", "approved"].includes(status)) return "success";
  if (["rejected", "cancelled", "void"].includes(status)) return "danger";
  if (["sent", "negotiation", "submitted"].includes(status)) return "info";
  if (["open", "partial"].includes(status)) return "warning";
  return "neutral";
}

/** Expected-Cash-Flows Stufen (Referenz: FinanceOffersClient Status-Badge). */
export function expectedCashFlowTierBadgeVariant(
  tier: "reference" | "expected" | "limited",
): BadgeVariant {
  if (tier === "reference") return "neutral";
  if (tier === "limited") return "warning";
  return "info";
}

export function taskPriorityBadgeVariant(priority: string): BadgeVariant {
  if (priority === "high") return "danger";
  if (priority === "low") return "neutral";
  return "info";
}

export function taskStatusBadgeVariant(status: string): BadgeVariant {
  if (status === "done") return "success";
  if (status === "cancelled" || status === "deferred") return "neutral";
  if (status === "in_progress") return "info";
  if (status === "open" || status === "question" || status === "waiting") return "warning";
  return "neutral";
}

export function payrollPeriodStatusBadgeVariant(status: string): BadgeVariant {
  if (status === "APPROVED" || status === "EXPORTED") return "success";
  if (status === "REVIEW") return "warning";
  if (status === "OPEN") return "info";
  return "neutral";
}

export function payrollExportRunStatusBadgeVariant(status: string): BadgeVariant {
  if (status === "GENERATED" || status === "DELIVERED") return "success";
  if (status === "FAILED") return "danger";
  return "neutral";
}

export function payrollInputStateBadgeVariant(state: string): BadgeVariant {
  if (state === "APPROVED") return "success";
  if (state === "SUBMITTED") return "info";
  if (state === "LOCKED") return "neutral";
  return "warning";
}
