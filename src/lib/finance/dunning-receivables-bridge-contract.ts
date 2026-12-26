/**
 * Dunning ↔ Receivables-Brücke: Typ-Verträge (keine Heuristik).
 *
 * @see docs/finance/DUNNING_RECEIVABLES_MAPPING.md §8–§9
 */

/** Phase 0 (Alignment) abgeschlossen; Phase 1+ technische Brücke aktiv (Mapping-Tabelle). */
export const DUNNING_RECEIVABLES_BRIDGE_PHASE = "phase1_mapping_table" as const;

export type DunningReceivablesBridgePhase = typeof DUNNING_RECEIVABLES_BRIDGE_PHASE;

/**
 * Brückenmodelle aus Audit/Alignment (Entscheidungstabelle im Doc).
 * Keine implizite Priorität durch Code — Priorität nur in der Doku.
 */
export type BridgeModel =
  | "mapping_table"
  | "optional_fk_field"
  | "read_bridge_after_mapping"
  | "one_way_consolidation"
  | "status_quo";

/**
 * Produkt-/Schema-Entscheidungszustände (Dokumentation spiegelt den Ist-/Ziel-Stand wider).
 */
export type BridgeDecision =
  | "mapping_or_fk_decision_pending"
  | "anchor_defined"
  | "read_only_display_allowed_after_anchor"
  | "prefill_only_with_proven_link"
  | "consolidation_deferred"
  | "heuristic_invoice_number_forbidden_without_uniqueness_proof";

// --- Platzhalter für spätere Service-Kontrakte (nicht implementiert) ---
//
// resolvePublicInvoiceToLegacyInvoice(publicInvoiceId: string): Promise<LegacyInvoiceId | null>
// resolvePublicCustomerToFinanceCustomer(publicCustomerId: string): Promise<FinanceCustomerId | null>
//
