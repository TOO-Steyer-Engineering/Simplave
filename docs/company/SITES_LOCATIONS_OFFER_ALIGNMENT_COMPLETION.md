# Sites ↔ Locations + Offer `locationId` — Abschluss (SLM v1)

## Ziel

Audit **E4** schließen: kanonisches relationales Mapping **`core.sites.location_id` → `public.locations.id`**, tenant-sicher; Angebote speisen **`locationId`** in **`buildCompanySnapshotForConsumer`** nur aus **`offer.site_id` → Site-Zeile**, ohne Heuristik und ohne neue Banking-Quelle.

## Feste Entscheidungen

| Thema | Entscheidung |
|--------|----------------|
| Modell | Direkte Spalte `core.sites.location_id`, keine Mapping-Tabelle |
| Kardinalität | 0..1 Location pro Site |
| Tenant | Trigger `core.sites_enforce_location_tenant` verhindert Cross-Tenant |
| Offer | `locationId` nur aus `resolveLocationIdFromSiteForTenant` |
| Backfill | Keiner (NULL bleibt NULL) |

## Betroffene Dateien

- `supabase/migrations/20260319143000_core_sites_location_id.sql`
- `src/lib/company/site-location-resolve.ts`
- `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts`
- `src/app/(main)/settings/modules/finance/sites/page.tsx`
- `src/app/(main)/settings/modules/finance/sites/FinanceSitesLocationsClient.tsx`
- `src/app/(main)/settings/modules/finance/sites/actions.ts`
- `src/lib/routes.ts` — `Routes.settings.modules.finance.sites`
- `src/app/(main)/settings/layout.tsx` — Nav-Link
- `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` — `nav.financeSites`, `settings.financeSites`
- `src/lib/company/__tests__/site-location-resolve.test.ts`
- `src/lib/company/__tests__/finance-invoice-location-fdla.test.ts` (Offer-Abschnitt)
- `scripts/audit/company-banking-dependency-grep.mjs`
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` — **E4 → OK**

## Prüfergebnisse (verifiziert)

| Schritt | Ergebnis |
|---------|----------|
| `npm run audit:company-banking` | OK (alle Grep-Checks inkl. Migration, Resolver, Offer-Pfad) |
| `npx vitest run …site-location-resolve… …finance-invoice-location-fdla…` | 11 Tests bestanden |
| `npm run build` | erfolgreich (Next.js 16) |

Wiederholbar:

```bash
npm run audit:company-banking
npx vitest run src/lib/company/__tests__/site-location-resolve.test.ts src/lib/company/__tests__/finance-invoice-location-fdla.test.ts
npm run build
```

## Geschlossene WARNINGS

- **E4** in `COMPANY_BANKING_DEPENDENCY_AUDIT.md`: von **WARNING** auf **OK** gesetzt, sobald Migration angewendet und Build/Tests grün sind.

## Reststatus / keine bewussten offenen Punkte

- Separater **Offer-PDF-Export** wie bei Rechnungen existiert im Repo nicht; der relevante Snapshot-Pfad für Angebote ist **`setOfferStatusSent`** (Stand: Umsetzung).
