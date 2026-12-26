# DCL: Tiefe Konsolidierung HQ / Anschriften / Standorte / Rechtsträger

**Bezug:** `cursor_company_addresses_locations_hq_deep_consolidation.json` (DCL-01–DCL-09)

## DCL-01 / DCL-02: Pflegepfade und führende Hauptoberfläche

| Bereich | Route | Daten / Pflege |
|--------|--------|----------------|
| **Hauptoberfläche Anschriften & Standorte** | `/company/locations` (Settings-Redirects dorthin) | `public.locations`: alle Standorttypen inkl. `type = 'hq'`; `legal_entity_id` optional |
| **Redirect ohne eigene UI** | `/company/addresses` | Nur `redirect` → `/company/locations` (DCL-06) |
| **Unternehmensprofil** | `/company/profile` | `tenants`, `tenant_settings`; HQ-Adressfelder lesen/schreiben **dieselbe** `locations`-Zeile `type='hq'` über `persistHqLocationRow` (`src/lib/company/hq-location-sync.ts`) |
| **Rechtsträger** | `/company/legal-entities` | `hr_core_legal_entities` inkl. registrierter Adressfelder (`address_*`) – **fachlich getrennt** von betrieblichen Standorten; Verknüpfung über `locations.legal_entity_id` |

## DCL-03: Single Source of Truth für HQ

- Führende Datenzeile: **`public.locations` mit `type = 'hq'`** (eine pro Tenant, üblicherweise).
- **Ein** Persistenzpfad für Upsert/Update dieser Zeile: `persistHqLocationRow` in `hq-location-sync.ts`.
- Aufrufer: `saveCompanyProfile` (`profile/actions.ts`), `updateLocation` auf `/company/locations` wenn `type === 'hq'`.
- **HQ-Name (`locations.name`)** wird nicht frei auf der Standortseite gesetzt: bei Speichern aus `/company/locations` gilt `resolveHqDisplayName(tenant_settings.legal_name, tenants.name, Fallback)`. Aus dem Profil: Anzeigename/Firmenname wie bisher.
- UI: HQ-Name auf der Standortseite **read-only** mit Hinweis aufs Profil.

## DCL-04 bis DCL-07

- Hauptseite: HQ in Tabelle und Karten hervorgehoben; erklärender Text + Link zu Rechtsträgern.
- `CompanySectionTree`: Reihenfolge Profil → **Anschriften & Standorte** → Rechtsträger.
- Settings-Navigation und Wizard bleiben auf die konsolidierte Hauptoberfläche ausgerichtet (siehe auch `CAL_ADDRESSES_LOCATIONS_HQ_CONSOLIDATION.md`).

## DCL-08 (Prüfung, keine Pflichtänderung)

- HR/Projekte/Finance nutzen `locations` bzw. `legal_entity_id` weiter; die HQ-Quelle bleibt `locations`; Pfade zu `/company/locations` unverändert konsolidiert.

## DCL-09

- Tests: `src/lib/company/hq-location-sync.test.ts` (Auflösung des HQ-Anzeigenamens).
- Build: `npm run build`.
