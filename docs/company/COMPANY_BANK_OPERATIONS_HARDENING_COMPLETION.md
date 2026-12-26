# Company Bank Operations Hardening – Completion (CBH)

**Quelle:** `company_bank_operations_hardening_post_drop_v1.json`  
**Ziel:** Härtung der Company-Banking-Operationalisierung nach dem physischen Legacy-Drop.

---

## Implementierte CBH-Blöcke

| CBH | Titel | Status | Dateien |
|-----|-------|--------|---------|
| CBH-01 | DB integrity hardening for primary-bank semantics | ✅ | `supabase/migrations/20260328120000_company_bank_accounts_integrity_hardening.sql` |
| CBH-02 | Reference-aware delete/deactivate protection | ✅ | `src/lib/company/company-bank-account-usage.ts`, `src/app/(main)/company/banking/actions.ts` |
| CBH-03 | Usage analysis helpers and banking usage panel | ✅ | `actions.ts`, `page.tsx`, `CompanyBankingClient.tsx` |
| CBH-04 | Action-layer guardrails with explicit error keys | ✅ | `src/lib/company/company-bank-guards.ts`, `actions.ts`, i18n (8 Locales) |
| CBH-05 | Snapshot/frozen-state verification coverage | ✅ | `src/lib/company/__tests__/company-bank-operations-hardening.test.ts` |
| CBH-06 | Audit script and documentation completion | ✅ | `scripts/audit/company-banking-dependency-grep.mjs`, `COMPANY_BANKING_ARCHITECTURE.md`, `COMPANY_BANKING_DEPENDENCY_AUDIT.md`, dieses Dokument |

---

## Dateiliste (neu oder wesentlich geändert)

- `supabase/migrations/20260328120000_company_bank_accounts_integrity_hardening.sql` (CBH-01)
- `src/lib/company/company-bank-account-usage.ts` (CBH-02)
- `src/lib/company/company-bank-guards.ts` (CBH-04)
- `src/app/(main)/company/banking/actions.ts` (CBH-02, CBH-03, CBH-04)
- `src/app/(main)/company/banking/page.tsx` (CBH-03)
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` (CBH-03)
- `src/lib/company/__tests__/company-bank-operations-hardening.test.ts` (CBH-05)
- `scripts/audit/company-banking-dependency-grep.mjs` (CBH-06)
- `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` (CBH-04: `company.banking.errors.*`, `company.banking.usage.*`, `company.banking.table.usage`)
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` (CBH-06: Abschnitt „Operational rules after legacy drop“)
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` (CBH-06: Abschnitt M – Operations Hardening)
- `docs/company/COMPANY_BANK_OPERATIONS_HARDENING_COMPLETION.md` (dieses Dokument)

---

## Implementierte Regeln

1. **DB-Integrität:** Pro Scope (company / legal_entity / location) höchstens ein aktives Primärkonto; CHECK-Constraints für ungültige Scope-Kombinationen.
2. **Reference-aware Delete:** Löschen blockiert, wenn Konto in Branding, Templates, Invoices oder Offers referenziert ist.
3. **Reference-aware Deactivate:** Deaktivieren blockiert, wenn das Konto das letzte aktive Primär im Scope wäre.
4. **Stabile Error-Keys:** `referencedCannotDelete`, `primaryWithoutReplacementCannotDeactivate`, `primaryDeleteForbidden`, `scopePrimaryConflict`, `invalidScopeCombination` – Server gibt Keys, UI übersetzt.
5. **Usage-Panel:** Pro Konto Chips für Branding, Templates, Invoices, Offers (nur wenn count > 0); Delete/Deactivate-Buttons gemäß `canDelete` / `canDeactivate` deaktiviert.
6. **Snapshot-Stabilität:** Dokumente mit persistiertem `company_snapshot` nutzen den eingefrorenen Bank-Block; keine Rückwirkung bei Änderungen am zugrunde liegenden Konto.

---

## Verbleibende WARNUNG

| ID | Beschreibung | Grund |
|----|--------------|-------|
| M7 | Usage-Helper zählt snapshot-frozen und direct-live gemeinsam | Schema speichert beides in `bank_account_id`; es gibt keine Spalte zur Unterscheidung. Der Helper zählt alle Zeilen mit `bank_account_id = X`. Ohne Schema-Anpassung nicht trennbar. |

---

## Verifizierung

```bash
npm run audit:company-banking
npm run test
npm run build
```

Erwartung: Alle Befehle erfolgreich (Exit 0).
