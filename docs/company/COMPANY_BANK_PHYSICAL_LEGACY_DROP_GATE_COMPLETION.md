# Company Bank – Physical Legacy Drop Gate (PLDG) – Completion

**Spezifikation:** `company_bank_physical_legacy_drop_gate_v1.json`  
**Stand:** 2026-03-27

## Ziel

Finales Folgepaket nach BCDR: verbindliche Drop-Readiness-Auswertung, Review-Auflösungsmodell, Go/No-Go-Gate und physische DROP-Migration für Company-Legacy-Bankfelder.

## Umgesetzte PLDG-Blöcke

| Block | Titel | Status |
|-------|-------|--------|
| PLDG-01 | Verbindlicher Drop-Readiness-Resolver | ✅ `src/lib/company/company-bank-drop-readiness.ts` |
| PLDG-02 | Review-Auflösungsmodell | ✅ Migration `20260326120000_company_bank_migration_review_lifecycle.sql` |
| PLDG-03 | Admin-/Ops-Report | ✅ DropReadinessPanel auf `/company/banking` |
| PLDG-04 | Audit-Script Drop-Readiness | ✅ `npm run audit:company-banking-drop-readiness` |
| PLDG-05 | Bootstrap-Entkopplung | ✅ `COMPANY_BANK_BOOTSTRAP_DROP_DECOUPLING.md` |
| PLDG-06 | Physische DROP-Migration (gated) | ✅ Migration `20260327120000_company_bank_legacy_physical_drop.sql` |
| PLDG-07 | Tests | ✅ `company-bank-drop-readiness-pldg.test.ts` |
| PLDG-08 | Dokumentation | ✅ Architecture, Audit-Matrix, dieses Dokument |

## Geänderte / neue Dateien

### Neu
- `src/lib/company/company-bank-drop-readiness.ts`
- `src/app/(main)/company/banking/DropReadinessPanel.tsx`
- `supabase/migrations/20260326120000_company_bank_migration_review_lifecycle.sql`
- `supabase/migrations/20260327120000_company_bank_legacy_physical_drop.sql`
- `scripts/audit/company-banking-drop-readiness.mjs`
- `src/lib/company/__tests__/company-bank-drop-readiness-pldg.test.ts`
- `docs/company/COMPANY_BANK_BOOTSTRAP_DROP_DECOUPLING.md`
- `docs/company/COMPANY_BANK_PHYSICAL_LEGACY_DROP_GATE_COMPLETION.md`

### Geändert
- `src/app/(main)/company/banking/actions.ts` – `loadDropReadinessReport`
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` – DropReadinessPanel
- `src/app/(main)/company/banking/page.tsx` – lädt Drop-Readiness
- `package.json` – Script `audit:company-banking-drop-readiness`
- `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` – `company.banking.dropReadiness.*`
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` – Abschnitt Physical Legacy Drop Gate
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` – Abschnitt L (PLDG-Matrix)

## Bewusst nicht gedroppte Felder

- **employees.bank_iban, bank_bic, bank_name** – HR-Payroll (Mitarbeiterauszahlung)
- **parties.bank_iban, bank_bic** – Vendor/Customer-Partner

## Audit / Test / Build

| Check | Ergebnis |
|-------|----------|
| `npm run audit:company-banking` | ✅ |
| `npm run audit:company-banking-drop-readiness` | ✅ |
| `npm run test` | ✅ |
| `npm run build` | ✅ |

## Go-/No-Go-Aussage für physischen Legacy-Drop

**GO (unter Vorbehalt).** Die Migration `20260327120000_company_bank_legacy_physical_drop.sql` ist vorhanden und wird bei `supabase db push` oder `db reset` ausgeführt. Vorbedingungen:

1. **Audit grün:** Kein produktiver Code liest `tenant_settings.bank_*` oder `hr_core_legal_entities.bank_*`.
2. **Bootstrap/Backfill gelaufen:** Migrationen 20260324121500 und 20260325120000 müssen vor dem DROP ausgeführt worden sein (automatisch durch Timestamp-Reihenfolge).
3. **company_bank_accounts existiert:** Die DROP-Migration prüft dies und bricht mit klarer Meldung ab, falls nicht.

**No-Go-Rückzieher:** Falls vor der Anwendung noch Blocker bestehen (z. B. offene Reviews, manuelle Prüfung), die Migration umbenennen oder die DROP-Statements auskommentieren, bis Go bestätigt ist.
