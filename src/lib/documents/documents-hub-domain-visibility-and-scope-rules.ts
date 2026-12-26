/**
 * DHDVSR: Begriffe und **Ist-Zustand** zu Hub-Scope und Sichtbarkeit — **keine** Enforcement-Logik,
 * keine Viewer-/Preview-/Download-Logik, keine Attachment-URLs.
 *
 * Domänen-spezifische Sichtbarkeit (z. B. nur HR-Dokumente für HR-Rollen) ist im Produkt **nicht**
 * durch eine von hier aus belastbare Regel abbildbar; siehe Audit-Report.
 *
 * @see docs/audit/DOCUMENTS_HUB_DOMAIN_VISIBILITY_AND_SCOPE_RULES_REPORT.md
 */

/**
 * Wirksames Modell **heute** (globale Hub-Grundmenge innerhalb des Tenants):
 * Zeilen aus `core.documents`, die RLS + `documents.platform.read` passieren;
 * Seitenzugang zusätzlich App-Guard mit `documents.platform.read` **oder** `.manage`.
 */
export type DocumentsHubImplementedScopeModel = {
  kind: "global_within_tenant_platform_rls";
  /** Rein dokumentarisch: unterscheidet echte Sichtbarkeit von bloßem UI-Filter (siehe Report). */
  visibilityIsServerEnforcedRowSet: true;
};

/**
 * Produkt-/Architektur-Konzepte **ohne** Laufzeit-Umsetzung als Sichtbarkeitsgrenze.
 * `primary_entity_type` allein ist **kein** Ersatz für Domänen-Mandate (HR/Finance/Projects).
 */
export type DocumentsHubScopeModelConcept =
  | DocumentsHubImplementedScopeModel
  | {
      kind: "domain_row_visibility_mandate";
      /** Nicht umgesetzt: benötigt Produktentscheid + RBAC/Schema, nicht erfunden in diesem Block. */
      implemented: false;
    };

/** Referenz für Diskussion (Produkt), **kein** Mapping implementiert. */
export type DocumentsHubProductDomainLabel = "hr" | "finance" | "projects" | "general";
