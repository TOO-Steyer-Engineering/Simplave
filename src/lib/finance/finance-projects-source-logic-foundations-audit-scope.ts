/**
 * FPSL0 — typisierte Bereichs- und Status-IDs für das Gap-Audit „Source Logic Foundations“.
 * Keine Laufzeitlogik; nur Konstanten für Doku, Tests oder Folge-JSONs.
 *
 * @see docs/finance/FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md
 */

/** Prüfbereiche A–G aus FPSL0 */
export const FPSL0_AUDIT_AREA_IDS = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
] as const;

export type Fpsl0AuditAreaId = (typeof FPSL0_AUDIT_AREA_IDS)[number];

/** Bewertungsmatrix — Status-Stufen */
export const FPSL0_SOURCE_LOGIC_STATUS_IDS = [
  "vorhanden_und_belastbar",
  "teilweise_vorhanden",
  "nur_vorbereitet_oder_bridge",
  "fehlt_als_quelllogik",
] as const;

export type Fpsl0SourceLogicStatusId = (typeof FPSL0_SOURCE_LOGIC_STATUS_IDS)[number];

export const FPSL0_AUDIT_DOC_PATH =
  "docs/finance/FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md" as const;
