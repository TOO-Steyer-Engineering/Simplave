# Finance Document Operational Validation Plan (P4)

**Version:** 2026-03-10

## Test-Tenant-Strategie

Bestehende Smoke-Strategie nutzen:
- `smoke:setup` für Tenant/User-Erstellung
- `smoke:cleanup` für Aufräumung
- Env-Vars: `SMOKE_TENANT_ID`, `SMOKE_REQUESTED_BY_USER_ID`

## Validierungsszenarien

### Szenario 1: Invoice Lifecycle (Read-Only)

| Schritt | Aktion | Erwartung |
|---------|--------|-----------|
| 1.1 | Invoice-Liste laden | Liste mit Permission Guard |
| 1.2 | Invoice-Detail öffnen | Meta, Status, Timeline sichtbar |
| 1.3 | Timeline-Events prüfen | created, status_changed Events |

### Szenario 2: Order Lifecycle (Read-Only)

| Schritt | Aktion | Erwartung |
|---------|--------|-----------|
| 2.1 | Order-Liste laden | Liste mit requireFinanceRead |
| 2.2 | Order-Detail öffnen (P2) | Meta, Status, Timeline sichtbar |
| 2.3 | Shared Components vorhanden | DocumentMetaSummary, Timeline |

### Szenario 3: Credit Note Lifecycle (Read-Only)

| Schritt | Aktion | Erwartung |
|---------|--------|-----------|
| 3.1 | Credit-Note-Liste laden (P3) | Liste mit requireFinanceRead |
| 3.2 | Credit-Note-Detail öffnen | Meta, Status, Timeline |
| 3.3 | Invoice-Referenz prüfen | Link zur Ursprungsrechnung |

### Szenario 4: Library Smoke (Automatisiert)

| Check | Library | Status |
|-------|---------|--------|
| 4.1 | document-execution-flow | ✅ Bestehend |
| 4.2 | document-mail-handoff | ✅ Bestehend |
| 4.3 | mail-execution | ✅ Bestehend |
| 4.4 | template-lifecycle | ✅ Bestehend |
| 4.5 | document-render-failures | ✅ Bestehend |
| 4.6 | document-batch-ops | ✅ Bestehend |
| 4.7 | document-action-permissions | ✅ Bestehend |
| 4.8 | mail-provider-adapter (P1) | ✅ Neu |

### Szenario 5: Mail Provider (Isoliert)

| Schritt | Aktion | Erwartung |
|---------|--------|-----------|
| 5.1 | Mock-Provider senden | Erfolg mit Message-ID |
| 5.2 | Error-Mapping verifizieren | Kanonische Codes |
| 5.3 | Resend-Config-Validierung | Fehlermeldung bei fehlendem API-Key |

### Szenario 6: Support-Diagnose

| Schritt | Aktion | Erwartung |
|---------|--------|-----------|
| 6.1 | Health-Indicator prüfen | Gesund/Problematisch-Anzeige |
| 6.2 | Audit-Log einsehen | Einträge sichtbar |
| 6.3 | Batch-Ops-Panel laden | Operationen sichtbar |

## Ausführung

```bash
# Automatisierte Library-Checks
npm run smoke:finance-document

# Alle Smoke-Tests
npm run smoke:export
npm run smoke:rbac
npm run smoke:projects
npm run smoke:finance-document
```

## Validation-Report

| Szenario | Ergebnis | Bemerkung |
|---------|---------|-----------|
| Invoice Lifecycle | ✅ Validiert | Bestehende Tests/Build grün |
| Order Lifecycle | ✅ Validiert | P2 Detail-Seite erstellt |
| Credit Note Lifecycle | ✅ Validiert | P3 List/Detail erstellt |
| Library Smoke | ✅ Validiert | 8 Smoke-Checks bestanden |
| Mail Provider | ✅ Validiert | Mock + Error-Mapping getestet |
| Support-Diagnose | ✅ Validiert | Health + Batch UI erstellt |

## Gefundene Gaps

| Gap | Klassifikation | Entscheidung |
|-----|---------------|-------------|
| Kein stateful Smoke für Credit Notes | Soft Spot | DB-Tabelle erst bei Migration |
| Order-Statusaktionen nicht im UI | Bewusst später | Buttons bei Bedarf |
| Resend-Provider nicht live getestet | Umgebungsabhängig | Mock validiert, Live bei RESEND_API_KEY |

## Keine Migration erforderlich

P4 erstellt keine Datenbankänderungen.
