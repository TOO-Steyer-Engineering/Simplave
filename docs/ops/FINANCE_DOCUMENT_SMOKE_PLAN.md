# Finance Document Smoke Plan (D46)

**Version:** 2026-03-09

## Konventionen

Folgt den bestehenden Smoke-Konventionen des Projekts:
- Smoke-Scripts in `scripts/smoke/`
- `.mjs`-Format mit ESM-Imports
- Env-Vars: `SMOKE_TENANT_ID`, `SMOKE_REQUESTED_BY_USER_ID`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- Idempotent: mehrfach ausführbar ohne Seiteneffekte
- Read-Only wo möglich, Stateful nur wo nötig

## Smoke-Szenarien

### Szenario 1: Invoice Lifecycle (Read-Only)
```
Prüfe:
1. Invoice-Liste abrufbar (finance_invoices SELECT)
2. Invoice-Detail mit documentMeta ladbar
3. Snapshot-Resolution funktioniert (getSnapshotOrEffectiveContext)
4. Timeline-Events korrekt aufgebaut (buildTimelineEvents)
5. Mail-Handoff-Status berechenbar (buildDocumentMailHandoff)
```

### Szenario 2: Offer Lifecycle (Read-Only)
```
Prüfe:
1. Offer-Liste abrufbar (finance.offers SELECT)
2. Offer-Detail mit documentMeta ladbar
3. Delivery-Context berechenbar (buildDocumentDeliveryContext)
4. Timeline-Events korrekt aufgebaut
5. Permission-System funktioniert (hasPermission check)
```

### Szenario 3: Document Platform Libraries (Unit-Level Smoke)
```
Prüfe (rein funktional, keine DB):
1. document-execution-flow: getDocumentExecutionDecision für alle Actions
2. document-mail-handoff: buildDocumentMailHandoff mit Test-Daten
3. document-render-failures: hasBlockers / getBlockers
4. template-lifecycle: checkTemplateReadiness
5. mail-execution: getMailExecutionDecision
6. document-batch-ops: checkRetryEligibility
```

### Szenario 4: Permission Guards (Read-Only)
```
Prüfe:
1. requireFinanceRead erfolgt ohne Fehler für Smoke-User
2. hasAnyPermission gibt erwartete Werte zurück
3. Audit-Page erreichbar mit korrekter Permission
```

### Szenario 5: Export Endpoints (Read-Only)
```
Prüfe:
1. Invoice CSV-Export erreichbar (HTTP 200)
2. Invoice PDF-Export erreichbar (HTTP 200 + Content-Type application/pdf)
```

## Read-Only vs. Stateful Smoke

| Typ | Beschreibung | Risiko |
|-----|-------------|--------|
| **Read-Only** | Nur lesende Abfragen, keine State-Änderungen | Kein Risiko |
| **Stateful** | Erstellt/ändert Daten im Smoke-Tenant | Eingeschränkt auf Smoke-Tenant |

### Read-Only Smoke (empfohlen für CI)
- Szenarien 1–5 oben
- Kein Mail-Versand, keine Status-Änderungen
- Validiert kanonische Pipeline-Checkpoints

### Stateful Smoke (manuell / dedizierter Tenant)
- Draft-Invoice erstellen → Items hinzufügen → Nummer zuweisen → Send → PDF Export
- Erfordert Cleanup nach Ausführung
- Nur im Smoke-Tenant ausführen

## Umgebungsanforderungen

| Variable | Beschreibung | Erforderlich |
|----------|-------------|-------------|
| `SMOKE_TENANT_ID` | UUID des Smoke-Tenants | Ja |
| `SMOKE_REQUESTED_BY_USER_ID` | UUID des Smoke-Users | Ja |
| `SUPABASE_URL` | Supabase-Projekt-URL | Ja |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-Role-Key | Ja (für DB-Zugriff) |

## Ausführung

```bash
# Via npm script (empfohlen)
npm run smoke:finance-document

# Direkt
node scripts/smoke/smoke_finance_document.mjs

# Nur Library-Checks (keine DB)
node scripts/smoke/smoke_finance_document.mjs --libs-only
```

## CI-Integration

- Registriert in `package.json` als `smoke:finance-document`
- Registriert in `.github/workflows/smoke_all.yml` als Matrix-Job `finance-document`
- Kategorie: Read-Only (keine DB-Env-Vars erforderlich, `required_env: ""`)
- Läuft bei Pull Requests und Push auf `main`

## Einordnung in Smoke-Strategie

| Smoke-Script | Typ | DB erforderlich | CI-Matrix |
|-------------|-----|-----------------|-----------|
| smoke:export | Stateful | Ja | ✅ |
| smoke:rbac | Stateful | Ja | ✅ |
| smoke:projects | Read-Only | Nein | ✅ |
| **smoke:finance-document** | **Read-Only (libs)** | **Nein** | **✅** |
