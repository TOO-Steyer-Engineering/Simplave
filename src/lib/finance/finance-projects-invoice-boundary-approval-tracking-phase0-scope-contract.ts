/**
 * FPIBAT0 — Phase-0-Alignment „Invoice Boundary, Approval and Tracking“ (Finance + Projects).
 * Nur Konstanten/IDs für Doku, Folge-JSONs oder Tests; keine Laufzeitlogik.
 *
 * @see docs/finance/FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md
 */

export const FPIBAT0_ALIGNMENT_CONTRACT_ID = "finance_projects_invoice_boundary_approval_tracking_phase0" as const;

export const FPIBAT0_ALIGNMENT_DOC_PATH =
  "docs/finance/FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md" as const;

/** Bewertete Optionen aus dem Alignment (A bevorzugt). */
export const FPIBAT0_BOUNDARY_OPTIONS = ["A", "B", "C"] as const;

export type FpiBat0BoundaryOptionId = (typeof FPIBAT0_BOUNDARY_OPTIONS)[number];

export const FPIBAT0_PREFERRED_BOUNDARY_OPTION: FpiBat0BoundaryOptionId = "A";

/** Out-of-Scope-Kern (Alignment-Text), nicht als Logik ausführbar. */
export const FPIBAT0_OUT_OF_SCOPE_ALIGNMENT_SESSION = [
  "payment_processing_in_projects",
  "dunning_in_projects",
  "second_invoice_world_in_projects",
  "full_commercials_platform",
  "budget_vs_actual_implementation",
  "plan_budget_foundation_implementation",
  "migration",
  "new_route",
  "ui",
  "approval_flow_implementation",
  "implementation_json_same_session",
] as const;
