# Company / Document / Finance Productization Review (D48)

**Version:** 2026-03-09
**Scope:** D1-D48 Final Review

---

## 1. Accepted Baseline

### Architecture (D1-D42)

Die Document/Mail/Template-Plattform ist architektonisch vollständig:

| Layer | Status | Key Libraries |
|-------|--------|---------------|
| Document Truth | ✅ Produktiv | `snapshot.ts`, `effective-context.ts`, `document-chain.ts` |
| Provenance | ✅ Produktiv | `document-provenance.ts` |
| Versioning | ✅ Produktiv | `document-versioning.ts` |
| Delivery | ✅ Produktiv | `document-delivery.ts`, `document-mail-handoff.ts` |
| Mail Execution | ✅ Modell fertig | `mail-execution.ts` (kein Provider-Backend) |
| Template Lifecycle | ✅ Modell fertig | `template-lifecycle.ts` |
| Render Pipeline | ✅ Modell fertig | `document-render-pipeline.ts`, `document-render-failures.ts` |
| Execution Flow | ✅ Produktiv | `document-execution-flow.ts` |
| Permissions | ✅ Produktiv | `document-action-permissions.ts`, `requirePermission.ts` |
| Batch Ops | ✅ Modell fertig | `document-batch-ops.ts`, `document-ops.ts` |
| Timeline | ✅ Produktiv | `DocumentAuditTimeline` mit Communication Events |

### Finance Rollout (D43-D45)

| Bereich | Status |
|---------|--------|
| Invoice Lifecycle (Draft → Sent → Paid → Void) | ✅ Kanonisch |
| Offer Lifecycle (Draft → Sent → Accepted/Rejected) | ✅ Kanonisch |
| Permission-Guards (alle Finance-Pages) | ✅ Vollständig migriert |
| PDF Export (Invoice) | ✅ Snapshot-basiert |
| Timeline (Invoice + Offer) | ✅ Shared Component |
| Mail-Readiness (Invoice + Offer) | ✅ Shared Component |
| Document Meta/Revision/Delivery Summary | ✅ Shared Components |

### Smoke / Ops / Support (D46-D47)

| Bereich | Status |
|---------|--------|
| Smoke Script (Library-Checks) | ✅ `scripts/smoke/smoke_finance_document.mjs` |
| Smoke Plan | ✅ `docs/ops/FINANCE_DOCUMENT_SMOKE_PLAN.md` |
| Support Runbook | ✅ `docs/ops/FINANCE_DOCUMENT_SUPPORT_RUNBOOK.md` |
| Failure Mode Guide | ✅ `docs/ops/FINANCE_DOCUMENT_FAILURE_MODE_GUIDE.md` |

### Verification

| Check | Ergebnis |
|-------|---------|
| Unit/Integration Tests | 221 Tests, 17 Dateien, alle bestanden |
| Production Build | ✅ Erfolgreich (Next.js + Turbopack) |
| i18n Completeness | 8 Sprachen (de/en/es/fr/it/nl/pl/ru) |

---

## 2. Intentional Non-Goals / Deferred Items

### Provider-Integration (bewusst offen)

| Item | Status | Grund |
|------|--------|-------|
| SMTP-Client (Nodemailer) | Nicht implementiert | Kein Provider-Vertrag, Execution-Modell steht bereit |
| OAuth für Microsoft 365 / Google | Nicht implementiert | Abhängig von Geschäftsentscheidung |
| Background Worker / Queue | Nicht implementiert | Architektur bereit (queued/sending States), kein Runner |
| Automatischer Mail-Versand | Nicht implementiert | Handoff + Execution-Layer bereit, kein Provider |

### UI / UX Enhancements (bewusst offen)

| Item | Status | Grund |
|------|--------|-------|
| Offer PDF-Export-Route | Nicht vorhanden | Kein bestehender Route, Enhancement |
| DocumentMailExecutionSummary Integration | Erstellt, nicht eingebunden | Wird bei Mail-Provider-Aktivierung integriert |
| Template-Lifecycle-UI in Settings | Library bereit, keine UI | Template-CRUD nutzt direkte DB-Queries |
| WYSIWYG Template Builder | Nicht implementiert | Erheblicher Frontend-Aufwand |
| Document Approval Workflow | Nicht implementiert | Kein bestehendes Pattern im Dokumentbereich |

### Data Model (bewusst offen)

| Item | Status | Grund |
|------|--------|-------|
| Migration email_settings_core → mail_settings | Nicht durchgeführt | Sicherheitsrisiko bei Produktivdaten |
| Credit Note DB-Tabelle | Nur Library-Support | Nicht als Dokumenttyp implementiert |
| Order Detail Page | "Coming Soon" | Incomplete existing feature |

---

## 3. Recommended Next Backlog Blocks

### Block A: Mail Provider Activation (Platform Expansion)

```
Voraussetzungen: Provider-Entscheidung, API-Keys
Umfang:
1. Provider-Adapter implementieren (z.B. Resend, SendGrid)
2. Queue/Worker für asynchronen Versand
3. DocumentMailExecutionSummary in Detail-Pages integrieren
4. Communication Timeline Events aus echten Versand-Events füllen
5. BCC/Reply-To aus mail_settings anwenden
```

### Block B: Template Lifecycle UI (Platform Expansion)

```
Voraussetzungen: Template-Governance-Bedarf bestätigt
Umfang:
1. Template Library Pages um Lifecycle-Status erweitern
2. Readiness-Check in Aktivierungs-Flow integrieren
3. Deprecated/Archived-Status in UI darstellen
4. Template-Versionshistorie anzeigen
```

### Block C: New Finance Document Types (Platform Expansion)

```
Voraussetzungen: Geschäftsanforderung für Credit Notes / Gutschriften
Umfang:
1. DB-Tabelle für Credit Notes
2. Pages nach FUTURE_FINANCE_DOCUMENT_EXTENSION_CONTRACT.md
3. PDF-Export mit Template-Pipeline
4. Offer PDF-Export-Route nachrüsten
```

### Block D: Batch Operations UI (Platform Expansion)

```
Voraussetzungen: Operationelles Volumen rechtfertigt UI
Umfang:
1. Admin-Page für Batch-Operationen
2. Retry/Resend-Buttons in Outbound-Page
3. Diagnostics-Dashboard
```

---

## 4. Soft Spots (akzeptabel, beobachten)

| Soft Spot | Risiko | Beobachten wann |
|-----------|--------|----------------|
| Invoice PDF Export nutzt eigene pdf-lib-Logik statt Render-Pipeline | Gering | Bei Template-Pipeline-Aktivierung |
| Mailto-Route nutzt tenant_settings BCC statt mail_settings | Gering | Bei Provider-Aktivierung |
| Zwei parallele Mail-Settings-Systeme (mail_settings vs. email_settings_core) | Mittel | Bei Settings-Konsolidierung |
| Template-CRUD nutzt direkte DB-Queries statt Lifecycle-Layer | Gering | Bei Template-Lifecycle-UI |
| listInvoiceEmailLogs Action existiert ohne UI-Anbindung | Gering | Bei Mail-History-Feature |

---

## 5. Documentation Index

### Architecture & Rules (docs/company/)

| Dokument | Phase |
|----------|-------|
| COMPANY_DOCUMENT_STRAND_CLOSURE.md | D1-D27 |
| COMPANY_DOCUMENT_FOLLOWUP_CLOSURE_D28_D34.md | D28-D34 |
| COMPANY_DOCUMENT_PLATFORM_WAVE2_CLOSURE.md | D35-D42 |
| DOCUMENT_MAIL_EXECUTION_RULES.md | D35 |
| TEMPLATE_LIFECYCLE_GOVERNANCE_RULES.md | D36 |
| DOCUMENT_RENDERING_HARDENING_RULES.md | D37 |
| DOCUMENT_COMMUNICATION_TIMELINE_RULES.md | D38 |
| DOCUMENT_MAIL_TEMPLATE_PERMISSION_RULES.md | D39 |
| DOCUMENT_BACKOFFICE_AND_RECOVERY_RULES.md | D40 |
| ERP_DOCUMENT_PLATFORM_INTEGRATION_RULES.md | D41 |
| COMPANY_DOCUMENT_FINANCE_PRODUCTIZATION_REVIEW.md | D48 |

### Finance Rollout (docs/finance/)

| Dokument | Phase |
|----------|-------|
| FINANCE_DOCUMENT_ROLLOUT_MATRIX.md | D43 |
| FINANCE_DOCUMENT_ROLLOUT_DECISIONS.md | D43 |
| FINANCE_DOCUMENT_END_TO_END_FLOWS.md | D44 |
| FINANCE_DOCUMENT_TYPE_ALIGNMENT.md | D45 |
| FUTURE_FINANCE_DOCUMENT_EXTENSION_CONTRACT.md | D45 |

### Operations (docs/ops/)

| Dokument | Phase |
|----------|-------|
| FINANCE_DOCUMENT_SMOKE_PLAN.md | D46 |
| FINANCE_DOCUMENT_SUPPORT_RUNBOOK.md | D47 |
| FINANCE_DOCUMENT_FAILURE_MODE_GUIDE.md | D47 |

---

## 6. Test & Build Record

| Metrik | Wert |
|--------|------|
| Test-Dateien | 17 |
| Tests gesamt | 221 |
| Test-Ergebnis | Alle bestanden |
| Build | Erfolgreich |
| Build-Tool | Next.js 16.1.6 + Turbopack |
| Datum | 2026-03-09 |

---

## 7. Formale Closure

Die Sequenz D43-D48 ist vollständig umgesetzt:

- ✅ Finance ist die kanonische Referenz-Implementierung der Document-Plattform
- ✅ End-Prozesse sind kohärent von Erstellung bis Historie
- ✅ Smoke-Abdeckung für Library-Level existiert
- ✅ Support-Runbooks und Failure-Guides sind dokumentiert
- ✅ Rollout-Matrix und Extension-Contract existieren
- ✅ Kein paralleler Legacy-Stack überlebt undokumentiert
- ✅ Alle 221 Tests bestanden, Build erfolgreich
- ✅ i18n komplett in 8 Sprachen

Die Plattform ist bereit für Provider-Integration, Template-Lifecycle-UI und neue Finance-Dokumenttypen als Platform-Expansion (nicht Platform-Rework).
