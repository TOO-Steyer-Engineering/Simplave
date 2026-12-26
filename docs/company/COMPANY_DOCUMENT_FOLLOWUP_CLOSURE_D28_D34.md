# Company/Document Followup Closure – D28–D34

**Version:** 2026-03-08
**Status:** Abgeschlossen

## Überblick

Die Phasen D28–D34 produktisieren den nach D27 abgeschlossenen Company-/Document-Strang. Fokus: bestehende Mail- und Template-Bereiche sauber anbinden, Rendering/Preview/Execution als konsistente Pipeline, Rechte härten, Ops-Fähigkeiten schaffen, modulübergreifend abschließen.

## D28 – Mail Boundary Integration into Existing Mail Area

**Dokumentation:** `docs/company/DOCUMENT_MAIL_HANDOFF_RULES.md`

**Zentrale Library:** `src/lib/company/document-mail-handoff.ts`
- `buildDocumentMailHandoff()` – Baut typisierten Handoff-Payload aus DeliveryContext
- `summarizeMailHandoffResult()` – Textuelle Zusammenfassung
- Typen: `DocumentMailHandoffPayload`, `DocumentMailHandoffResult`, `DocumentMailHandoffBlocker`

**Shared Component:** `src/components/company/DocumentMailHandoffStatus.tsx`
- Zeigt Readiness-Status (not_ready/ready/handed_off/execution_pending)
- Zeigt Blocker: kein Empfänger, Mail deaktiviert, keine Identität, kein Snapshot

**Integration:**
- Invoice-Detailseite: Kunden-E-Mail, Mail-Settings, Mail-Identitäten geladen und an Client übergeben
- Offer-Detailseite: Kunden-Kontakt-E-Mail (Primary), Mail-Settings, Mail-Identitäten geladen

**i18n:** `company.mailHandoff.*` in 8 Sprachen

**Tests:** 10 Unit-Tests in `document-mail-handoff.test.ts`

**Akzeptanzkriterien:**
- ✅ Kein zweites Mail-Subsystem
- ✅ Document Delivery = Source of Truth für Vorbereitung
- ✅ Offer und Invoice können fachlich an Mail übergeben werden

---

## D29 – Template Area Consolidation and Company/Document Integration

**Dokumentation:** `docs/company/DOCUMENT_TEMPLATE_AREA_INTEGRATION_RULES.md`

**Zentrale Library:** `src/lib/templates/document-template-integration.ts`
- `DOCUMENT_VARIABLE_REGISTRY` – Alle 15 Template-Variablen mit Quelle, Beschreibung, Beispielwert
- `runPrintCheck()` – Print-Check mit Blockern (kein Template, kein Snapshot) und Warnungen
- `getVariablesBySource()`, `getAllDocumentVariableKeys()`

**Variables-Seite:** `/settings/templates/variables` von "Coming Soon" zu funktionaler Variable-Registry umgebaut
- `TemplatesVariablesClient.tsx` – Filterbarer Variablenkatalog mit Source-Tags

**i18n:** `templates.variables.*`, `templates.printCheck.*` in 8 Sprachen

**Tests:** 9 Unit-Tests in `document-template-integration.test.ts`

---

## D30 – Render, Preview and Print Productization

**Dokumentation:** `docs/company/DOCUMENT_RENDER_PREVIEW_PRINT_RULES.md`

**Zentrale Library:** `src/lib/company/document-render-pipeline.ts`
- `getDocumentRenderPipeline()` – Kombiniert Document Chain Context + Print-Check
- Input → `DocumentRenderPipelineResult` mit `canRender`, `renderBlockers`, `chainContext`, `printCheck`
- Konsolidiert Template Preview Route und Invoice Export Route auf gemeinsame Basis

**Regeln:**
- Single Source für alle Output-Pfade
- Snapshot-first bei snapshot-pflichtigen Status
- Print-Check vor jedem Render

---

## D31 – Document Execution Flow for Save, Preview, Print and Send

**Dokumentation:** `docs/company/DOCUMENT_EXECUTION_FLOW_RULES.md`

**Zentrale Library:** `src/lib/company/document-execution-flow.ts`
- `getDocumentExecutionDecision()` – Liefert für jede Aktion: allowed, blocked, warnings, createsSnapshot, requiresRevision, handsOffToMail
- `getAllDocumentExecutionDecisions()` – Alle 4 Aktionen auf einmal
- Client-safe (keine Server-Imports)

**Aktions-Matrix:**
- Save: nur in draft
- Preview: immer erlaubt (mit Warnungen)
- Print: nur bei finalem Status
- Send: nur aus draft, erzeugt Snapshot, übergibt an Mail

**i18n:** `company.executionFlow.*` in 8 Sprachen

**Tests:** 13 Unit-Tests in `document-execution-flow.test.ts`

---

## D32 – Roles, Rights and Approval Hardening

**Dokumentation:** `docs/company/DOCUMENT_TEMPLATE_MAIL_PERMISSION_MATRIX.md`

**Änderungen:**
- **Offer-Listenseite** (`finance-core-offers/page.tsx`): Rollen-Check → `requireFinanceRead()`
- **Offer-Detailseite** (`finance-core-offers/[offerId]/page.tsx`): Rollen-Check → `requireFinanceRead()` + `canWrite`/`canManage` Props
- **Offer-Server-Actions** (`[offerId]/actions.ts`):
  - `setOfferStatusSent`: Rollen-Check → `requireFinanceWrite()`
  - `setOfferStatusAccepted`: Rollen-Check → `requireFinanceManage()`
  - `setOfferStatusRejected`: Rollen-Check → `requireFinanceManage()`
- **OfferDetailClient**: Buttons permission-abhängig (`canWrite`/`canManage`)

**Bewusstes Nicht-Ziel:** Dokument-Approval-Workflow (neues Subsystem)

---

## D33 – Operations, Backfill and Admin Support Pack

**Dokumentation:** `docs/company/DOCUMENT_OPS_AND_BACKFILL_RULES.md`

**Zentrale Library:** `src/lib/company/document-ops.ts`
- `diagnoseDocumentHealth()` – Einzeldokument-Diagnose (8 Prüfungen)
- `computeRevisionBackfill()` – Idempotenter Backfill für revision_number/is_current_revision
- `aggregateDiagnostics()` – Batch-Statistiken

**Support-Fehlerbilder dokumentiert:**
- Legacy-Dokumente ohne Snapshot, revision_number = 0, orphaned Revisions, fehlende Templates

**Tests:** 12 Unit-Tests in `document-ops.test.ts`

---

## D34 – Cross-Module Integration, Final Regression and Closure Pack

**Regression:**
- 139 Tests bestanden (12 Test-Dateien)
- Build erfolgreich (Next.js 16.1.6 Turbopack)

**Cross-Module-Anschlüsse:**
- Invoice-Detailseite: Document Meta, Revision, Delivery, Timeline, Mail Handoff
- Offer-Detailseite: Document Meta, Revision, Delivery, Timeline, Mail Handoff
- Template Variables: An Effective Context und Company Defaults angebunden
- Permission-Guards: Offer-Bereich von Rollen auf Permissions migriert

---

## Gesamtliste der Test-Dateien

| Datei | Tests |
|-------|-------|
| `defaults.test.ts` | 14 |
| `effective-context.test.ts` | 13 |
| `snapshot.test.ts` | 9 |
| `document-chain.test.ts` | 8 |
| `document-provenance.test.ts` | 10 |
| `document-versioning.test.ts` | 19 |
| `document-delivery.test.ts` | 9 |
| `document-flow-e2e.test.ts` | 13 |
| `document-mail-handoff.test.ts` | 10 |
| `document-execution-flow.test.ts` | 13 |
| `document-ops.test.ts` | 12 |
| `document-template-integration.test.ts` | 9 |
| **Gesamt** | **139** |

## Gesamtliste der Dokumentationen (D28–D34)

| Datei | Phase |
|-------|-------|
| `DOCUMENT_MAIL_HANDOFF_RULES.md` | D28 |
| `DOCUMENT_TEMPLATE_AREA_INTEGRATION_RULES.md` | D29 |
| `DOCUMENT_RENDER_PREVIEW_PRINT_RULES.md` | D30 |
| `DOCUMENT_EXECUTION_FLOW_RULES.md` | D31 |
| `DOCUMENT_TEMPLATE_MAIL_PERMISSION_MATRIX.md` | D32 |
| `DOCUMENT_OPS_AND_BACKFILL_RULES.md` | D33 |
| `COMPANY_DOCUMENT_FOLLOWUP_CLOSURE_D28_D34.md` | D34 |

## Shared Components (D28–D34)

| Komponente | Phase |
|------------|-------|
| `DocumentMailHandoffStatus.tsx` | D28 |
| `TemplatesVariablesClient.tsx` | D29 |

## Neue Libraries (D28–D34)

| Library | Phase |
|---------|-------|
| `document-mail-handoff.ts` | D28 |
| `document-template-integration.ts` | D29 |
| `document-render-pipeline.ts` | D30 |
| `document-execution-flow.ts` | D31 |
| `document-ops.ts` | D33 |

## Bewusste Nicht-Ziele / Zukünftige Themen

| Thema | Grund |
|-------|-------|
| Serverseitiger E-Mail-Versand (SMTP/API) | Mail-Execution-Boundary; Provider-Anbindung ist vorbereitet aber nicht implementiert |
| Dokument-Approval-Workflow (4-Augen-Prinzip) | Neues Subsystem; nicht in bestehender Infra vorhanden |
| Massen-Backfill-Migration | Nur diagnostisch vorbereitet; DB-seitige Backfill-Skripte bei Bedarf |
| Template Builder (WYSIWYG) | Konzeptionell vorbereitet; Mode "builder" existiert im Schema |
| Globale Suche über Dokument-Metadaten | Keine passende Suchinfrastruktur vorhanden |
| KPI-/Reporting-Anschluss für Versandstatistiken | Reporting-Modul existiert noch nicht |

## Regressions-Checkliste

- [x] 139 Unit-/Integrationstests bestanden
- [x] Build erfolgreich
- [x] D1–D27 Flows intakt
- [x] Keine neuen Migrationen erforderlich
- [x] i18n-Keys in 8 Sprachen
- [x] Bestehende Mail-/Template-Subsysteme erweitert, nicht verdoppelt
- [x] Offer-Bereich auf Permission-Guards migriert
- [x] Alle Dokumentationen erstellt
