# Team Operations Handbook – Finance Document Platform (P10)

**Version:** 2026-03-10

## Rollenverteilung

### Support
- **Darf selbst beheben**: Empfängerdaten korrigieren, Mail-Retry auslösen, Template-Status prüfen
- **Darf diagnostizieren**: Health-Indicator prüfen, Audit-Log einsehen, Timeline-Events lesen
- **Muss eskalieren**: Snapshot-Korruption, DB-Schema-Fehler, Permission-System-Fehler

### Admin (finance.manage)
- **Darf zusätzlich**: Batch-Operationen ausführen, Template-Lifecycle-Status ändern, Nummernsequenzen verwalten
- **Muss eskalieren**: Schema-Migration, Provider-Config-Änderungen

### Engineering
- **Verantwortlich für**: DB-Migrationen, Provider-Config (RESEND_API_KEY), Schema-Änderungen, Build/Deploy
- **Eskalationspflicht**: Bei `errorCode: AUTH_ERROR` oder `CONFIG_ERROR` im Mail-System

## Smoke-Routinen

### Automatisiert (CI)

| Script | Befehl | Trigger | Typ |
|--------|--------|---------|-----|
| smoke:export | `npm run smoke:export` | PR + Push main | Stateful |
| smoke:rbac | `npm run smoke:rbac` | PR + Push main | Stateful |
| smoke:projects | `npm run smoke:projects` | PR + Push main | Read-Only |
| smoke:finance-document | `npm run smoke:finance-document` | PR + Push main | Read-Only |

### Manuell (bei Bedarf)

```bash
# Vor Release: Alle Smoke-Tests
npm run smoke:export && npm run smoke:rbac && npm run smoke:projects && npm run smoke:finance-document

# Nach Provider-Änderung: Mail-Smoke
npm run smoke:finance-document

# Nach DB-Migration: Alle Tests + Build
npx vitest run && npx next build
```

### Test-Tenant

```bash
# Setup
npm run smoke:setup

# Cleanup
npm run smoke:cleanup
```

Env-Vars: `SMOKE_TENANT_ID`, `SMOKE_REQUESTED_BY_USER_ID`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

## Batch-Operationen

### Erlaubte Aktionen

| Operation | Berechtigung | Risiko |
|-----------|-------------|--------|
| Retry fehlgeschlagene Sendungen | finance.write | Niedrig |
| Vorschauen neu generieren | finance.write | Niedrig |
| Revisionsdaten auffüllen | finance.manage | Mittel |
| Status reparieren | finance.manage | Hoch |

### Ablauf

1. **Diagnose**: DocumentBatchOpsPanel → Diagnostik anzeigen
2. **Preview**: Eligibility-Check → Betroffene Dokumente sehen
3. **Ausführung**: Nur bei Dry-Run-Bestätigung
4. **Protokoll**: Ergebnis wird im Panel angezeigt

## Support-Flow

```
Problem erkannt
    ↓
Health-Indicator prüfen (DocumentHealthIndicator)
    ↓
Severity bestimmen
    ↓
┌─ info/warning → Support löst selbst
│   ├── Empfänger korrigieren
│   ├── Mail-Retry
│   └── Template-Status prüfen
│
└─ error → Engineering eskalieren
    ├── Snapshot-Korruption
    ├── AUTH_ERROR / CONFIG_ERROR
    └── DB-Schema-Problem
```

## Runbook-Index

| Runbook | Pfad |
|---------|------|
| Support-Runbook | `docs/ops/FINANCE_DOCUMENT_SUPPORT_RUNBOOK.md` |
| Failure-Mode-Guide | `docs/ops/FINANCE_DOCUMENT_FAILURE_MODE_GUIDE.md` |
| Smoke-Plan | `docs/ops/FINANCE_DOCUMENT_SMOKE_PLAN.md` |
| Validierungsplan | `docs/ops/FINANCE_DOCUMENT_VALIDATION_PLAN.md` |
| Mail-Hardening | `docs/ops/MAIL_OPERATIONS_HARDENING_P9.md` |
| Provider-Boundary | `docs/company/MAIL_PROVIDER_PRODUCTIVE_CONNECTION.md` |
