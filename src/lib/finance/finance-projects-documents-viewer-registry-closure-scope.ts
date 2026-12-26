/**
 * Closure 08/13 — Finance Documents / Viewer / Registry: typisierte Baustein-Registry.
 * Quelle: `finance_projects_closure_08_of_13_documents_viewer_registry_closure.json` (DVR-08-03).
 */

export type DvrClosureReadiness = "high" | "medium" | "low";

export type DvrExecuteNowOrLater = "execute_now" | "later";

export type DvrDecisionVocab =
  | "close_now"
  | "execute_now"
  | "stabilize_now"
  | "defer_with_scope_label"
  | "needs_product_decision"
  | "not_in_current_scope";

export type DocumentsViewerRegistryBuildingBlock = {
  readonly id: string;
  readonly buildingBlock: string;
  readonly repoPathOrSurface: string;
  readonly currentState: string;
  readonly currentUserValue: string;
  readonly closureReadiness: DvrClosureReadiness;
  readonly executeNowOrLater: DvrExecuteNowOrLater;
  readonly decision: DvrDecisionVocab;
  readonly rationale: string;
  readonly repoAction: string;
  readonly evidencePaths: readonly string[];
};

export const FINANCE_DOCUMENTS_VIEWER_REGISTRY_BUILDING_BLOCKS: readonly DocumentsViewerRegistryBuildingBlock[] = [
  {
    id: "finance-documents-hub",
    buildingBlock: "Finance Documents Hub (`/dashboard/finance/documents`)",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/documents/page.tsx",
    currentState: "Vor Closure 08 nur Kurzbeschreibung (`groupDescs`); ohne Gate und ohne Navigation.",
    currentUserValue: "Einstieg Finance-Dokumente aus Navigation war semantisch leer.",
    closureReadiness: "high",
    executeNowOrLater: "execute_now",
    decision: "stabilize_now",
    rationale: "Klare technische Verbesserung ohne neue Architektur: Hub mit CTAs und Read-only-Klarstellung.",
    repoAction: "Seite mit `requireFinanceRead`, Navigations-Kacheln, Callouts und i18n `finance.documentsHub.*` umgesetzt.",
    evidencePaths: ["src/app/(main)/dashboard/finance/documents/page.tsx", "src/i18n/messages/en.ts"],
  },
  {
    id: "documents-inbox",
    buildingBlock: "Document Inbox",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/documents/inbox/page.tsx",
    currentState: "Implementiert mit `requireFinanceRead`, Client-Inbox, leere Kontexte möglich.",
    currentUserValue: "Triage-Oberfläche für dokumentnahe Ausnahmen.",
    closureReadiness: "medium",
    executeNowOrLater: "later",
    decision: "defer_with_scope_label",
    rationale: "Funktional vorhanden; Vertiefung Work-Queue-Daten außerhalb Closure-08-Scope.",
    repoAction: "Keine Änderung in diesem Block.",
    evidencePaths: ["src/app/(main)/dashboard/finance/documents/inbox/page.tsx"],
  },
  {
    id: "documents-operations",
    buildingBlock: "Document Operations Cockpit",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/documents/operations/page.tsx",
    currentState: "Großes Panel-Layout, viele Module.",
    currentUserValue: "Operations-/Steuerungsübersicht.",
    closureReadiness: "medium",
    executeNowOrLater: "later",
    decision: "defer_with_scope_label",
    rationale: "Keine zielgerichtete UI-Konsolidierung ohne separates Operations-Audit.",
    repoAction: "Keine Änderung in diesem Block.",
    evidencePaths: ["src/app/(main)/dashboard/finance/documents/operations/page.tsx"],
  },
  {
    id: "document-registry",
    buildingBlock: "Document Registry Page",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/document-registry/page.tsx",
    currentState: "Funktionale Liste mit Typfiltern, Links zu Finance-Core-Details, `requireFinanceRead`.",
    currentUserValue: "Querschnittliste dokumentnaher Entitäten.",
    closureReadiness: "high",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Bereits belastbar als read-only Registry-Oberfläche; keine neue Migration nötig.",
    repoAction: "Unverändert; Abschluss = fachliche Einordnung in Doku.",
    evidencePaths: ["src/app/(main)/dashboard/finance/document-registry/page.tsx"],
  },
  {
    id: "expense-receipt-detail",
    buildingBlock: "Expense Receipt Detail (Anhänge/Policy)",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/finance-core-expense-receipts/[expenseReceiptId]/page.tsx",
    currentState: "Detail mit Attachment-Pipeline und Policy-Sichtbarkeit.",
    currentUserValue: "Operativer Beleg mit Viewer-Pfad auf Detailseite.",
    closureReadiness: "high",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Viewer ist dezentral auf Detailseiten gemäß Repo-Pattern; Hub erklärt dies nun explizit.",
    repoAction: "Keine Codeänderung; Einordnung über Documents-Hub-Text.",
    evidencePaths: ["src/app/(main)/dashboard/finance/finance-core-expense-receipts/[expenseReceiptId]/page.tsx"],
  },
  {
    id: "payment-confirmation-detail",
    buildingBlock: "Payment Confirmation Detail",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/finance-core-payment-confirmations/[paymentConfirmationId]/page.tsx",
    currentState: "Listen- und Detailpfad vorhanden.",
    currentUserValue: "Ausgangszahlungsbelege.",
    closureReadiness: "medium",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Gleiches Muster wie andere Finance-Core-Dokumente; kein globaler Viewer.",
    repoAction: "Hub-Link ergänzt; Detail unverändert.",
    evidencePaths: ["src/app/(main)/dashboard/finance/finance-core-payment-confirmations/page.tsx"],
  },
  {
    id: "receipts-core",
    buildingBlock: "Receipts (Inbound)",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/finance-core-receipts/",
    currentState: "Liste + Detailpfad.",
    currentUserValue: "Zahlungseingangsbelege.",
    closureReadiness: "medium",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Einstieg über Hub konsolidiert; keine Architekturänderung.",
    repoAction: "Hub-Link.",
    evidencePaths: ["src/app/(main)/dashboard/finance/finance-core-receipts/page.tsx"],
  },
  {
    id: "proforma-delivery-core",
    buildingBlock: "Proforma & Delivery Notes Core",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/finance-core-proforma-invoices/; finance-core-delivery-notes/",
    currentState: "Standard Finance-Core-Listen/Details.",
    currentUserValue: "Dokumenttypen aus `groupDescs.documents`.",
    closureReadiness: "medium",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Navigationstransparenz durch Hub.",
    repoAction: "Hub-Links.",
    evidencePaths: ["src/lib/routes.ts"],
  },
  {
    id: "invoice-pdf-viewer",
    buildingBlock: "Invoice / PDF Viewer (global route)",
    repoPathOrSurface: "Keine dedizierte globale `/finance/.../viewer`-Route im Repo gefunden",
    currentState: "Vorschau/Anhänge auf Dokument-Detailseiten.",
    currentUserValue: "Kontextgebundene Vorschau.",
    closureReadiness: "high",
    executeNowOrLater: "execute_now",
    decision: "stabilize_now",
    rationale: "Nutzerführung: explizit im Hub kommuniziert, dass kein separater Viewer-Pfad existiert.",
    repoAction: "Text `finance.documentsHub.viewerNoteBody` auf Hub-Seite.",
    evidencePaths: ["src/app/(main)/dashboard/finance/documents/page.tsx"],
  },
  {
    id: "finance-control-link",
    buildingBlock: "Finance Control (Registry/Audit Link)",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/control/page.tsx",
    currentState: "Verlinkt Document Registry.",
    currentUserValue: "Sekundärer Einstieg Control-Modul.",
    closureReadiness: "high",
    executeNowOrLater: "later",
    decision: "not_in_current_scope",
    rationale: "Bereits verlinkt; Hub fokussiert dokumenttypische Einstiege, nicht Control-Fläche erweitern.",
    repoAction: "Keine Änderung.",
    evidencePaths: ["src/app/(main)/dashboard/finance/control/page.tsx"],
  },
];
