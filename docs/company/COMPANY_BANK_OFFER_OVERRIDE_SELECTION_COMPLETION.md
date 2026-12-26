# Company Bank – Offer bank_account_id Override Selection (OBO) – Completion

**Spezifikation:** `company_bank_offer_override_selection_v1.json`  
**Stand:** 2025-03-22

---

## Ziel

Explizite Bankauswahl auf Angebots-Dokumentebene für bearbeitbare Entwürfe (draft/request). Priorität: **explicit > location > legal_entity > company**. Tenant-sicher, resolver-kompatibel, snapshot-fähig, nach Status-Freeze gesperrt. Standortkontext für Angebote ausschließlich über site→location (kein Bypass).

---

## Entscheidungen

| Entscheidung | Details |
|-------------|---------|
| Vollständige Umsetzung | Migration, UI, Actions, Snapshot-Pipeline für Angebote |
| Site→Location unverändert | Standort weiterhin nur über `resolveLocationIdFromSiteForTenant`; kein `location_id` direkt auf Offer |
| Kein separater Offer-PDF/Export | Im Repo existiert keine dedizierte Offer-PDF-Route. Der relevante Pfad ist `setOfferStatusSent` → Snapshot-Erstellung beim Versand. PDF/Render-Consumer für Angebote würden ggf. `getSnapshotOrEffectiveContext` mit `bankAccountId` aufrufen, sofern eine solche Route künftig ergänzt wird. |
| quote_pdf Consumer | `effective-context` unterstützt bereits `overrideData.bank_account_id` für `quote_pdf` (CONSUMER_ALLOWED_OVERRIDES). |

---

## Betroffene Dateien

### Neu / Migration

| Datei | Funktion |
|------|----------|
| `supabase/migrations/20260324140000_offer_bank_account_id.sql` | Spalte `bank_account_id`, FK, Index, Tenant-Trigger |

### Geändert

| Datei | Änderung |
|-------|----------|
| `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts` | `setOfferStatusSent` reicht `bank_account_id`, `updateOfferBankAccount` Action |
| `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/page.tsx` | Lädt `bank_account_id`, Bankliste, site→location, `overrideData` an `getEffectiveCompanyContext` |
| `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/OfferDetailClient.tsx` | `CompanyBankSelector`, `updateOfferBankAccount`, `isBankContextEditable` |
| `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` | H6 von WARNING auf OK, Angebote vollständig |
| `scripts/audit/company-banking-dependency-grep.mjs` | OBO-Checks |
| `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` | `financeOffers.bank.save`, `financeOffers.bank.saving` |

---

## Abgedeckte Pfade

| Pfad | Status |
|------|--------|
| setOfferStatusSent → buildCompanySnapshotForConsumer(bankAccountId) | ✅ |
| Offer-Detail-Page → getEffectiveCompanyContext(overrideData, locationId) | ✅ |
| Offer-Detail-UI → CompanyBankSelector, updateOfferBankAccount | ✅ |
| Separater Offer-PDF/Export-Route | ❌ Nicht vorhanden im Repo |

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
| Keine | Angebote vollständig umgesetzt. |

---

## Nächster sinnvoller Schritt

1. Falls eine separate Offer-PDF-Export-Route ergänzt wird: `bank_account_id` laden und an `getSnapshotOrEffectiveContext` übergeben (analog zur Invoice-PDF-Route).
