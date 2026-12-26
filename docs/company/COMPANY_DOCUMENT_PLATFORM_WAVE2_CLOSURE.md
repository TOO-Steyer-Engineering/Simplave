# Company/Document Platform Wave 2 Closure (D35-D42)

**Version:** 2026-03-08

## Übersicht

Wave 2 (D35-D42) baut auf der in Wave 1 (D1-D34) geschaffenen Infrastruktur auf und macht die Document/Mail/Template-Plattform operativ produktionsreif.

## Phasen-Zusammenfassung

| Phase | Titel | Status |
|-------|-------|--------|
| D35 | Mail Execution Layer Productization | ✅ |
| D36 | Template Lifecycle and Governance | ✅ |
| D37 | Preview PDF and Print Hardening | ✅ |
| D38 | Communication Timeline and Message History | ✅ |
| D39 | Roles Approvals and Compliance Hardening | ✅ |
| D40 | Batch Backoffice and Recovery Operations | ✅ |
| D41 | ERP Wide Integration Consolidation | ✅ |
| D42 | Legacy Cleanup Final Regression and Closure | ✅ |

## Test-Ergebnisse

- **17 Test-Dateien**, **221 Tests** bestanden
- Build erfolgreich (Next.js mit Turbopack)

### Neue Test-Dateien (D35-D42)

| Datei | Tests |
|-------|-------|
| `src/lib/mail/mail-execution.test.ts` | 26 |
| `src/lib/templates/template-lifecycle.test.ts` | 20 |
| `src/lib/permissions/document-action-permissions.test.ts` | 15 |
| `src/lib/company/document-render-failures.test.ts` | 10 |
| `src/lib/company/document-batch-ops.test.ts` | 11 |

## Neue Libraries

| Library | Pfad | Zweck |
|---------|------|-------|
| Mail Execution | `src/lib/mail/mail-execution.ts` | Execution-Status-Maschine, Decisions, Retries |
| Template Lifecycle | `src/lib/templates/template-lifecycle.ts` | Lifecycle-Status, Readiness, Transitions |
| Render Failures | `src/lib/company/document-render-failures.ts` | Typisierte Render-Fehler |
| Document Action Permissions | `src/lib/permissions/document-action-permissions.ts` | Permission-Guards für Mail/Template/Render |
| Batch Operations | `src/lib/company/document-batch-ops.ts` | Batch-Eligibility, Recovery-Operationen |

## Neue Komponenten

| Komponente | Pfad | Zweck |
|-----------|------|-------|
| DocumentMailExecutionSummary | `src/components/company/DocumentMailExecutionSummary.tsx` | Execution-Status-Anzeige |

## Erweiterte Komponenten

| Komponente | Erweiterung |
|-----------|-------------|
| DocumentAuditTimeline | Communication-Events (D38): `mail_prepared`, `mail_queued`, `mail_send_attempted`, `mail_sent`, `mail_failed`, `mail_retried`, `mail_cancelled` |

## Neue Dokumentation

| Dokument | Phase |
|----------|-------|
| `D35_MAIL_EXECUTION_INVENTORY.md` | D35 |
| `DOCUMENT_MAIL_EXECUTION_RULES.md` | D35 |
| `D36_TEMPLATE_LIFECYCLE_INVENTORY.md` | D36 |
| `TEMPLATE_LIFECYCLE_GOVERNANCE_RULES.md` | D36 |
| `D37_RENDERING_HARDENING_INVENTORY.md` | D37 |
| `DOCUMENT_RENDERING_HARDENING_RULES.md` | D37 |
| `DOCUMENT_COMMUNICATION_TIMELINE_RULES.md` | D38 |
| `DOCUMENT_MAIL_TEMPLATE_PERMISSION_RULES.md` | D39 |
| `DOCUMENT_BACKOFFICE_AND_RECOVERY_RULES.md` | D40 |
| `D41_ERP_INTEGRATION_AUDIT.md` | D41 |
| `ERP_DOCUMENT_PLATFORM_INTEGRATION_RULES.md` | D41 |
| `COMPANY_DOCUMENT_PLATFORM_WAVE2_CLOSURE.md` | D42 |

## i18n

Alle 8 Sprachen (de/en/es/fr/it/nl/pl/ru) aktualisiert für:
- Mail Execution Status (8 Status-Labels, Felder, Blocker)
- Template Lifecycle (5 Status-Labels, Issues)
- Communication Timeline Events (7 Event-Labels)

## Bestehende Module: Status

| Modul | Aktion |
|-------|--------|
| `mail_settings` / `mail_identities` | Beibehalten als Konfigurationsquelle |
| `finance_plus.outbound_messages` | Beibehalten als Execution-Tracking-Tabelle |
| `finance_invoice_email_logs` | Beibehalten als Legacy-Mailto-Logging |
| `email_settings_core` / `email_mailboxes_core` | Legacy – parallel zu `mail_settings`, nicht entfernt |
| Template Library CRUD | Beibehalten, Lifecycle-Layer darüber |
| Invoice mailto Route | Beibehalten als bestehender Flow |

## Bewusste Nicht-Ziele

| Nicht-Ziel | Grund |
|-----------|-------|
| SMTP-Client / Provider-SDK | Infrastruktur-Vorbereitung, kein Provider-Vertrag |
| Background Worker / Queue | Architektur steht, Backend-Runner fehlt |
| Formaler Approval-Workflow | Kein bestehendes Pattern im Dokument-Bereich |
| WYSIWYG Template Builder | Erheblicher Frontend-Aufwand |
| Automatische Migration email_settings_core → mail_settings | Sicherheitsrisiko bei Produktivdaten |
| Invoice PDF über Template-Pipeline rendern | Bestehender Snapshot-basierter Flow funktioniert |

## Architektur-Übersicht

```
                    ┌─────────────────────────────────────────┐
                    │        ERP Document Platform            │
                    └─────────────────┬───────────────────────┘
                                      │
              ┌───────────────────────┼───────────────────────┐
              │                       │                       │
    ┌─────────┴─────────┐  ┌─────────┴─────────┐  ┌─────────┴─────────┐
    │  Document Truth    │  │  Template Layer   │  │  Mail Layer       │
    │  (Snapshot/Prov/   │  │  (Lifecycle/Res/  │  │  (Handoff/Exec/   │
    │   Version/Chain)   │  │   Variables/PC)   │  │   Delivery)       │
    └─────────┬─────────┘  └─────────┬─────────┘  └─────────┬─────────┘
              │                       │                       │
              └───────────────────────┼───────────────────────┘
                                      │
              ┌───────────────────────┼───────────────────────┐
              │                       │                       │
    ┌─────────┴─────────┐  ┌─────────┴─────────┐  ┌─────────┴─────────┐
    │  Render Pipeline   │  │  Permission Layer │  │  Batch/Recovery   │
    │  (Pipeline/Fail/   │  │  (Action Guards/  │  │  (Eligibility/    │
    │   Print-Check)     │  │   RBAC/Approval)  │  │   Batch Ops)      │
    └────────────────────┘  └────────────────────┘  └────────────────────┘
                                      │
                         ┌────────────┴────────────┐
                         │  Timeline + UI          │
                         │  (Shared Components/    │
                         │   Communication Events) │
                         └─────────────────────────┘
```

## Formale Closure

Wave 2 (D35-D42) ist vollständig umgesetzt:
- Alle 8 Phasen implementiert
- 221 Tests bestanden
- Build erfolgreich
- i18n komplett in 8 Sprachen
- Dokumentation vollständig
- Integration-Audit durchgeführt
- Platform-Regeln dokumentiert

Die Plattform ist bereit für die nächste Aktivierungsstufe (Provider-Integration, Queue-Backend, Template-Lifecycle-UI).
