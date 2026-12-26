# Finance Document Location Alignment (FDLA v1) – Abschluss

**Paket:** `finance_document_location_alignment_v1` (Cursor-Spec JSON)  
**Datum:** 2026-03-18

## Ziel

Echte relationale Standortreferenz (`public.locations`) für Rechnungen (`finance_invoices`), Durchreichung an Company-Banking-Resolver und Snapshot-/PDF-Pfade **ohne** Scheinverkabelung Sites↔Locations. Angebote bleiben ohne Mapping bewusst ohne `locationId`.

## Umgesetzte Punkte (FDLA-Blöcke)

| ID | Inhalt |
|----|--------|
| FDLA-01 | Entscheidung in `docs/company/FINANCE_DOCUMENT_LOCATION_ALIGNMENT.md` |
| FDLA-02 | Migration `20260318103000_finance_invoices_location_id.sql` (Spalte, FK, Trigger/Index projektabhängig) |
| FDLA-03 | `invoices/actions.ts` (`createDraftInvoice`, `setInvoiceStatusSent`, `updateInvoiceLocation`), `export.pdf/route.ts`, `invoice-location-context.ts` |
| FDLA-04 | Kein `locationId` aus `site_id` für Offers; Mapping offen |
| FDLA-05 | Stichprobe über bestehende zentrale Pfade (keine globale Refactor-Welle) |
| FDLA-06 | `src/lib/company/__tests__/finance-invoice-location-fdla.test.ts` |
| FDLA-07 | `COMPANY_BANKING_DEPENDENCY_AUDIT.md` E3→OK, E4→WARNING; `company-banking-dependency-grep.mjs` erweitert |
| FDLA-08 | Prüfungen unten dokumentiert |

## Bewusst offen / WARNINGs

- **E4 (Audit):** `finance.offers.site_id` → `core.sites` ohne kanonisches Mapping zu `public.locations`. **WARNING** mit Begründung und NEXT STEP: explizites Mapping-Modell, danach Verdrahtung in Offer-Snapshot-Pfad.

## Betroffene / geänderte Dateien (Auszug)

- `supabase/migrations/20260318103000_finance_invoices_location_id.sql`
- `docs/company/FINANCE_DOCUMENT_LOCATION_ALIGNMENT.md`
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md`
- `docs/company/FINANCE_DOCUMENT_LOCATION_ALIGNMENT_COMPLETION.md` (diese Datei)
- `src/lib/company/invoice-location-context.ts`
- `src/lib/company/__tests__/finance-invoice-location-fdla.test.ts`
- `src/app/(main)/dashboard/finance/invoices/actions.ts`
- `src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts`
- `src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx`
- `src/app/(main)/dashboard/finance/invoices/[invoiceId]/InvoiceDetailClient.tsx`
- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` (`finance.invoices.location.*`)
- `scripts/audit/company-banking-dependency-grep.mjs`

## Ergebnisse der Pflichtprüfungen

Ausgeführt am **2026-03-18** im Projektroot:

| Befehl | Ergebnis |
|--------|----------|
| `npm run audit:company-banking` | **OK** (inkl. Check Migration `finance_invoices` / `location_id`) |
| `npm run test` | **OK** (Vitest, 1455 passed, 1 todo) |
| `npm run build` | **OK** (Next.js Production Build) |

Zusätzliche DB-/Remote-Migration wurde **nicht** gegen eine Live-Instanz ausgeführt; lokal nur Code- und Unit-Tests.

## Verbleibende Risiken

- Bestehende Rechnungen ohne `location_id` verhalten sich wie zuvor (Fallback LE/Company).
- Bis E4 gelöst ist, nutzen Angebots-PDFs keinen standortspezifischen Bankkontext.

## Empfohlener nächster Schritt

1. Explizites **Sites ↔ Locations**-Mapping (tenant-sicher, eine Quelle der Wahrheit) modellieren und migrieren.  
2. Danach `buildCompanySnapshotForConsumer` in Offer-`setOfferStatusSent` um `locationId` erweitern **nur** über dieses Mapping.  
3. Audit E4 auf **OK** setzen und Tests für Mapping-Grenzfälle ergänzen.
