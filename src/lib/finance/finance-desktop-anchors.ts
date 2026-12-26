/**
 * Anker-IDs für das Finanz-Desktop One-Pager (kein view-Routing).
 */

export const FINANCE_DESKTOP_ANCHORS = [
  { id: "analyse", labelKey: "finance.steeringView.analysis" },
  { id: "cash", labelKey: "finance.steeringView.soonDue" },
  { id: "bestand", labelKey: "finance.steeringView.stock" },
  { id: "bewegung", labelKey: "finance.steeringView.movement" },
] as const;

export type FinanceDesktopAnchorId = (typeof FINANCE_DESKTOP_ANCHORS)[number]["id"];
