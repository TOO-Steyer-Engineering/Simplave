/**
 * DHVFTF: Foundation-Typen für Sichtbarkeits-, Filter- und Taxonomie-Regeln im Documents-Hub.
 *
 * - Keine Viewer-/Preview-/Download-Logik, keine Attachment-URLs.
 * - Hauptklassifikation im Datenmodell: `core.documents.primary_entity_type` (CHECK in Migration).
 * - Keine zweite kanonische Wahrheit neben bestehenden Dokument-/Attachment-Pfaden.
 *
 * @see docs/audit/DOCUMENTS_HUB_VISIBILITY_FILTER_TAXONOMY_FOUNDATION_REPORT.md
 */

/** Werte müssen mit `documents_primary_entity_type_check` (core.documents) übereinstimmen. */
export const DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES = [
  "none",
  "invoice",
  "offer",
  "order",
  "project",
  "employee",
  "vendor",
  "customer",
  "legal_entity",
  "site",
] as const;

export type DocumentsHubPrimaryEntityType = (typeof DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES)[number];

/**
 * Minimales Filtermodell für den Hub (konzeptionell; keine erzwungene UI).
 * Freitext würde i. d. R. `title` (und ggf. später weitere Spalten) treffen — nicht in diesem Modul ausgeführt.
 */
export type DocumentsHubFilterModel = {
  /** Freitext — semantisch: serverseitige Anwendung auf Felder ist separat zu spezifizieren. */
  queryText?: string;
  /** Grobklassifikation über Primärbezug; entspricht DB-Spalte `primary_entity_type`. */
  primaryEntityType?: DocumentsHubPrimaryEntityType | null;
  /** Datumsfilter — welche Zeitachse gilt, steuert `dateStrategy`. */
  dateFrom?: string;
  dateTo?: string;
  dateStrategy?: DocumentsHubDateStrategy;
};

/**
 * Welche Zeitachse für Anzeige/Sortierung/Filter im Hub maßgeblich sein soll.
 *
 * - `hub_list_created_at`: einzige Zeitspalte, die der aktuelle Hub-Read-Model-Pfad lädt (`created_at`).
 * - `validated_at` / `updated_at`: in `core.documents` vorhanden, aber **nicht** Teil des schmalen Hub-Selects — Nutzung nur nach Query-Erweiterung und Produktfreigabe.
 */
export type DocumentsHubDateStrategy =
  | "hub_list_created_at"
  | "hub_list_validated_at"
  | "hub_list_updated_at";
