# Company / Document Strand – Abschlussdokumentation

**Stand:** 2026-03-08
**Umfang:** D1–D27
**Status:** Abgeschlossen

---

## Überblick

Der Company-/Document-Strang umfasst die vollständige Implementierung von:
- Unternehmens-Stammdaten und -Defaults (D1–D8)
- Effektiver Company Context mit Snapshot/Override-Regeln (D9–D11)
- Legal Entity Assignment und Snapshot-Persistenz (D12–D15)
- Dokumentkette, Provenance und E2E-Tests (D16–D18)
- UI-Transparenz, Versionierung, Versandkette (D19–D21)
- UI-Parität, E2E-Verifikation, Revision-Workflow, Delivery-Readiness, Audit-Timeline (D22–D27)

---

## Source of Truth je Teilbereich

| Bereich | Source of Truth | Datei |
|---------|----------------|-------|
| Company Defaults | `getCompanyDefaults()` | `src/lib/company/defaults.ts` |
| Effective Context | `getEffectiveCompanyContext()` | `src/lib/company/effective-context.ts` |
| Legal Entity Assignment | `resolveInvoiceLegalEntityAssignment()` | `src/lib/company/legal-entity-assignment.ts` |
| Snapshot | `buildCompanySnapshotForConsumer()` | `src/lib/company/snapshot.ts` |
| Document Chain | `getDocumentRenderContext()` | `src/lib/company/document-chain.ts` |
| Document Lifecycle | Types + `isSnapshotRequiredForDocumentStatus()` | `src/lib/company/document-lifecycle.ts` |
| Document Provenance | `buildDocumentProvenance()` | `src/lib/company/document-provenance.ts` |
| Document Versioning | `canEditDocumentInPlace()`, `getDocumentVersioningDecision()` | `src/lib/company/document-versioning.ts` |
| Document Delivery | `buildDocumentDeliveryContext()` | `src/lib/company/document-delivery.ts` |
| Template Resolution | `resolveTemplate()` | `src/lib/templates/resolve-template.ts` |

## Shared UI Components

| Komponente | Zweck | Datei |
|------------|-------|-------|
| DocumentMetaSummary | Dokument-Meta anzeigen | `src/components/company/DocumentMetaSummary.tsx` |
| DocumentStatusConsequences | Statuswechsel-Hinweise | `src/components/company/DocumentStatusConsequences.tsx` |
| DocumentRevisionSummary | Revision-Badge/Info | `src/components/company/DocumentRevisionSummary.tsx` |
| DocumentDeliverySummary | Versand-Zusammenfassung | `src/components/company/DocumentDeliverySummary.tsx` |
| DocumentAuditTimeline | Dokumentverlauf/Timeline | `src/components/company/DocumentAuditTimeline.tsx` |
| LegalEntitySelector | Rechtsträger-Auswahl | `src/components/company/LegalEntitySelector.tsx` |
| LegalEntitySummary | Rechtsträger-Zusammenfassung | `src/components/company/LegalEntitySummary.tsx` |

## Dokumentation

| Dokument | Pfad |
|----------|------|
| Effective Context Rules | `docs/company/EFFECTIVE_CONTEXT_RULES.md` |
| Multi Legal Entity Prep | `docs/company/MULTI_LEGAL_ENTITY_PREP.md` |
| Legal Entity Assignment Flow | `docs/company/LEGAL_ENTITY_ASSIGNMENT_FLOW.md` |
| Snapshot Persistence Rules | `docs/company/SNAPSHOT_PERSISTENCE_RULES.md` |
| UI Legal Entity Selection Rules | `docs/company/UI_LEGAL_ENTITY_SELECTION_RULES.md` |
| Template Legal Entity Rules | `docs/company/TEMPLATE_LEGAL_ENTITY_RULES.md` |
| Document Chain Rules | `docs/company/DOCUMENT_CHAIN_RULES.md` |
| Document Provenance Rules | `docs/company/DOCUMENT_PROVENANCE_RULES.md` |
| Document E2E Smoke Matrix | `docs/company/DOCUMENT_E2E_SMOKE_MATRIX.md` |
| Document UI Transparency Rules | `docs/company/DOCUMENT_UI_TRANSPARENCY_RULES.md` |
| Document Versioning Rules | `docs/company/DOCUMENT_VERSIONING_RULES.md` |
| Document Delivery Rules | `docs/company/DOCUMENT_DELIVERY_RULES.md` |
| Document Delivery Boundary Rules | `docs/company/DOCUMENT_DELIVERY_BOUNDARY_RULES.md` |
| Document E2E Verification Rules | `docs/company/DOCUMENT_E2E_VERIFICATION_RULES.md` |
| Document Audit Timeline Rules | `docs/company/DOCUMENT_AUDIT_TIMELINE_RULES.md` |
| **Dieses Dokument** | `docs/company/COMPANY_DOCUMENT_STRAND_CLOSURE.md` |

## Tests

| Test-Datei | Tests | Abdeckung |
|------------|-------|-----------|
| defaults.test.ts | 14 | Company Defaults |
| effective-context.test.ts | 13 | Effective Context |
| snapshot.test.ts | 9 | Snapshot Validation |
| document-chain.test.ts | 8 | Snapshot-Required Logic |
| document-provenance.test.ts | 10 | Provenance Validation/Summary |
| document-versioning.test.ts | 19 | Versioning Decisions |
| document-delivery.test.ts | 9 | Delivery Context/Validation |
| document-flow-e2e.test.ts | 13 | E2E Combined Flows |
| **Gesamt** | **95** | |

## DB-Migrationen

| Migration | Zweck |
|-----------|-------|
| 20260308120000 | Multi Legal Entity Prep (projects + invoices) |
| 20260308130000 | Invoice company_snapshot |
| 20260308140000 | Template legal entity scope |
| 20260308140001 | Template legal entity check constraint |
| 20260308150000 | Offers snapshot + legal entity |
| 20260308160000 | Document versioning fields |

## Bewusste Nicht-Ziele / Spätere Themen

| Thema | Status | Hinweis |
|-------|--------|---------|
| Echtzeitige E-Mail-Integration | Nicht implementiert | Delivery-Boundary vorbereitet (D25) |
| SMTP-Konfiguration | Nicht implementiert | Andockpunkt über `deliveryChannel` |
| Credit Note UI | Nur Library, kein UI | Keine Credit-Note-Routen im aktuellen Projekt |
| Automatische Revisions-Erstellung | Nur Library | UI zeigt Revision-Info, erzeugt aber keine neuen Revisionen automatisch |
| Mail-Logging / Zustellnachweise | Nicht implementiert | Zukünftiges Mail-Modul |

## Regression-Checkliste

- [x] `npm run build` erfolgreich
- [x] 95 Unit-/Integration-Tests bestanden
- [x] Invoice-Detail mit Meta/Revision/Delivery/Timeline
- [x] Offer-Detail mit Meta/Revision/Delivery/Timeline
- [x] Offer-Status-Actions (sent/accepted/rejected)
- [x] i18n in 8 Sprachen (de/en/es/fr/it/nl/ru/pl)
- [x] Alle DB-Migrationen angewendet
- [x] Keine `any`-Casts
- [x] Keine hardcodierten Texte
- [x] Shared Components statt Duplikate
