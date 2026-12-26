# Company Bank – Backfill, Cleanup, Drop-Readiness (BCDR) – Completion

**Spezifikation:** `company_bank_backfill_cleanup_drop_readiness_v1.json`  
**Stand:** 2026-03-22

## Ziel

Legacy-Bankdaten konsistent in `company_bank_accounts` überführen, administrativ sichtbar machen und für späteren physischen Legacy-Drop vorbereiten – ohne Regress in Dokumentresolver oder Bank-Pipelines. Kein physischer DROP in diesem Paket.

## Umgesetzte BCDR-Blöcke

| Block | Titel | Status |
|-------|-------|--------|
| BCDR-01 | Schema für Backfill-Reporting | ✅ Migration `20260325120000_company_bank_backfill_review.sql`, Tabelle `company_bank_migration_review` |
| BCDR-02 | Deterministischer Backfill | ✅ Idempotenter Backfill aus `tenant_settings`/`hr_core_legal_entities`, Duplikat-/Placeholder-/Konflikt-Logik |
| BCDR-03 | Datenbereinigung und Primärlogik | ✅ Bestehende Guards geprüft, keine Änderung nötig |
| BCDR-04 | Admin- und Setup-Sichtbarkeit | ✅ BankingStatusPanel auf `/company/banking`, i18n in allen 8 Locales |
| BCDR-05 | Laufzeitwarnungen | ✅ EffectiveBankAccountCard zeigt unaufgelösten Zustand bei `resolved === null` |
| BCDR-06 | Audit und Report | ✅ `audit:company-banking`, `report:company-banking-drop-readiness` |
| BCDR-07 | Tests | ✅ `company-bank-backfill-bcdr.test.ts` (9 Tests) |
| BCDR-08 | Dokumentation | ✅ Architecture, Audit-Matrix, dieses Completion-Dokument |

## Geänderte / neue Dateien

### Migration
- `supabase/migrations/20260325120000_company_bank_backfill_review.sql`

### Server / Library
- `src/app/(main)/company/banking/actions.ts` – `loadCompanyBankingData`, `bankingStatus`
- `src/lib/company/*` – unverändert (Resolver, effective-context)

### UI
- `src/app/(main)/company/banking/BankingStatusPanel.tsx`
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` – Einbindung StatusPanel

### Scripts
- `scripts/audit/company-banking-dependency-grep.mjs` – BCDR-Checks
- `scripts/company/company-bank-drop-readiness-report.mjs`

### Tests
- `src/lib/company/__tests__/company-bank-backfill-bcdr.test.ts`

### i18n
- `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` – `company.banking.status.*`

### Docs
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` – Abschnitt Backfill, Review, Drop-Readiness
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` – Abschnitt K (BCDR-Matrix)
- `docs/company/COMPANY_BANK_BACKFILL_CLEANUP_DROP_READINESS_COMPLETION.md` (dieses Dokument)

## Verbleibende WARNINGS

1. **Setup-Wizard:** `task_bank_account_minimum` ist in `setup-wizard-registry.ts` definiert, die Seite `/settings/setup-wizard` nutzt jedoch `tasksRegistry.ts`, in dem kein Bank-Task enthalten ist. Die Task-Logik für `task_bank_account_minimum` auf kanonische `company_bank_accounts` ist daher im aktuellen Wizard nicht integriert.

2. **Drop-Readiness-Report:** Die DB-Abfragen (Tenants, offene Reviews, Legacy-Werte) erfordern Supabase-Anbindung; ohne DB liefert der Report nur CONDITIONAL.

3. **Physischer Legacy-Drop:** Noch **nicht** durchgeführt. Legacy-Spalten bleiben technisch vorhanden (deprecated). Drop erst nach Auflösung aller offenen Reviews und nach Bestätigung über `report:company-banking-drop-readiness` (YES).

## Audit / Test / Build

| Check | Ergebnis |
|-------|----------|
| `npm run audit:company-banking` | ✅ Alle Checks bestanden |
| `npm run test` | ✅ 1496 Tests bestanden |
| `npm run build` | ✅ Erfolgreich |

## Go/No-Go für physischen Legacy-Drop

**No-Go.** Der physische DROP der Legacy-Spalten (`tenant_settings.bank_*`, `hr_core_legal_entities.bank_*`) ist **noch nicht möglich**. Voraussetzungen für Go:

1. Alle offenen Einträge in `company_bank_migration_review` (review_status = 'open') bereinigt oder dismissed
2. `report:company-banking-drop-readiness` mit DB-Anbindung ausgeführt und Drop-Readiness = YES
3. Keine produktiven Legacy-Referenzen mehr (Audit bestätigt dies bereits).
