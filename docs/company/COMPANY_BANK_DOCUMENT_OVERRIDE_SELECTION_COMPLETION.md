# Company Bank – Per-document Override Selection (DBO) – Completion

**Spezifikation:** `company_bank_document_override_selection_v1.json`  
**Stand:** 2025-03-22

---

## Ziel

Explizite Bankauswahl auf Dokumentebene für bearbeitbare Entwürfe. Priorität: **explicit > location > legal_entity > company**. Tenant-sicher, resolver-kompatibel, snapshot-fähig, nach Status-Freeze gesperrt. Keine Nutzung von `tenant_settings.bank_*` im Dokumentresolver.

---

## Entscheidungen

| Entscheidung | Details |
|-------------|---------|
| Rechnungen vollständig | `bank_account_id` auf `finance_invoices`, UI, Actions, Snapshot/PDF-Pipeline |
| Angebote nicht umgesetzt | Bewusst auf Rechnungen beschränkt. `finance.offers` hat `company_snapshot`/`legal_entity_id`/`site_id`; analoge Migration + UI/Actions wären möglich. |
| Snapshot-Priorität | persisted snapshot > explicit document > live resolution (BDLG-03) |
| i18n-Fehlercodes | `company.bank.invalidBankAccount`, `company.bank.inactiveNotAllowed`, `BANK_CONTEXT_FROZEN_ERROR_KEY` |

---

## Betroffene Dateien

### Neu / Migration

| Datei | Funktion |
|------|----------|
| `supabase/migrations/20260324130000_finance_invoices_bank_account_id.sql` | Spalte `bank_account_id`, FK, Index, Tenant-Trigger |

### Geändert

| Datei | Änderung |
|-------|----------|
| `src/lib/company/snapshot.ts` | `buildCompanySnapshotForConsumer` nimmt `bankAccountId`, `getSnapshotOrEffectiveContext` nimmt `bankAccountId` |
| `src/app/(main)/dashboard/finance/invoices/actions.ts` | `setInvoiceStatusSent` reicht `bank_account_id`, `updateInvoiceBankAccount` Action |
| `src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts` | Lädt `bank_account_id`, reicht an `getSnapshotOrEffectiveContext` |
| `src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx` | Lädt `bank_account_id`, Bankliste, `overrideData` an `getEffectiveCompanyContext` |
| `src/app/(main)/dashboard/finance/invoices/[invoiceId]/InvoiceDetailClient.tsx` | `CompanyBankSelector`, `updateInvoiceBankAccount` |
| `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` | Abschnitt H (per-document override), G7 |
| `scripts/audit/company-banking-dependency-grep.mjs` | Checks für DBO |
| `src/i18n/messages/de.ts`, `en.ts` | `company.bank.selector.label/hint`, `invalidBankAccount`, `inactiveNotAllowed`, `finance.invoices.bank.*` |

---

## Verifikation

```bash
npm run audit:company-banking
npm run test
npm run build
```

---

## WARNINGs / Offen

| WARNING | Begründung |
|---------|------------|
| **Angebote:** Kein `bank_account_id` | Bewusste Einschränkung. `finance.offers` könnte analog zu Rechnungen erweitert werden (Migration + UI + Actions). Nächster Schritt: eigene Migration `finance.offers.bank_account_id` anlegen und Offer-Detail-UI/Actions analog verdrahten. |
| Tests DBO-spezifisch | Bestehende Snapshot-Tests decken Grundverhalten. Explizite DBO-Tests (explicit beats location/legal_entity, frozen blockiert Update) können in `src/lib/company/__tests__/` ergänzt werden. |

---

## Nächster sinnvoller Schritt

1. Bei Bedarf: Vitest-Tests für DBO-Priorität/Guards ergänzen.
2. Bei Bedarf: Angebote analog zu Rechnungen um `bank_account_id` erweitern.
