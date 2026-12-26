# Finance Document Location Alignment (FDLA v1)

## 1. Ziel

Kanonischer **Company-Location-Kontext** für Finance-Dokumente über **`public.locations`**, damit die zentrale **Company-Bankauflösung** (`resolveBestCompanyBankAccountForContext`) die Ebene **location_primary** nutzen kann, wenn ein echtes `location_id` vorliegt.

## 2. Dokumenttypen und Standortbedarf

| Kontext | Benötigt `public.locations`-Bezug? | Umsetzung (v1) |
|--------|--------------------------------------|----------------|
| **public.finance_invoices** (App-Rechnungen) | Ja, optional | Spalte **`location_id`** → FK `locations(id)` + Trigger Tenant-Match |
| PDF/Render **`invoice_pdf`** | Nutzt Kontext der Rechnung | `location_id` aus Zeile → `getSnapshotOrEffectiveContext` / `buildCompanySnapshotForConsumer` |
| **finance.offers** (`core.sites` / `site_id`) | Potenziell | **Nicht** in v1 angebunden — siehe Abschnitt 5 |

Weitere Dokumenttypen (Gutschriften, Mahnungen, …) können dieselbe Kette nutzen, sobald ihre **fachlichen Quelltabellen** ein explizites `location_id` tragen; **keine** Heuristik über Namen/Länder.

## 3. Bestehende vs. neue Tabellenfelder

- **`public.locations`**: Kanonischer Firmen-/Organisationsstandort (bereits vorhanden).
- **`public.finance_invoices`**: **`location_id uuid NULL`** (Migration `20260318103000_finance_invoices_location_id.sql`).
- **`finance.invoices` (Schema `finance`)** / **`core.sites`**: Separates Legacy-/Core-Modell; **keine** automatische Gleichsetzung mit `public.locations`.

## 4. Sites vs. Locations

- **`core.sites`**: Tenant-gebundene „Sites“ im Finance-Core-Schema; historisch u. a. für Nummernkreise / `site_id` auf Angeboten.
- **`public.locations`**: Einheitlicher Standort für Company-Banking, HQ/Standort-UI und `company_bank_accounts.location_id`.
- **Regel:** Eine Verdrahtung **Sites → Locations** erfolgt nur über eine **explizite** relationale Abbildung (eigene Spalte oder Mapping-Tabelle). **Kein** implizites Mapping. In FDLA v1 existiert diese Abbildung **nicht** — Angebote bleiben ohne `locationId` für die Bankkette.

## 5. Resolver-Priorität (unverändert)

1. Explizites `bank_account_id` (Override)  
2. Primärkonto für `location_id` (wenn gesetzt)  
3. Primärkonto für `legal_entity_id`  
4. Company-weites Primärkonto  

`location_id == NULL` → sauberer Fallback auf 3/4 (bereits getestet).

## 6. Referenzen

- `src/lib/company/company-banking.ts` — `resolveBestCompanyBankAccountForContext`
- `src/lib/company/snapshot.ts` — `buildCompanySnapshotForConsumer`, `getSnapshotOrEffectiveContext`
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` — E3/E4 Status
