# HQ primär im Unternehmensprofil (HQF)

## Regel

- **Schreibweg Hauptsitz (HQ):** ausschließlich über das **Unternehmensprofil** (`saveCompanyProfile` → `hq-location-sync`).
- **`/company/locations` (Anschriften & Standorte):** Verwaltung **weiterer** Standorte; HQ-Zeile **nur Anzeige** (read-only), kein Create/Update/Delete für `type = hq` über diese Oberfläche.

## Technik

- Server-Guards: `src/lib/company/location-hq-guards.ts` (`isHqLocationType`).
- Sync-Helfer: `src/lib/company/hq-location-sync.ts` (Kommentar: nur Profil als Schreibpfad für HQ).

## i18n

- `company.addressesAndLocations.*` und `company.profile.hq.*` verweisen Nutzer:innen auf die getrennten Rollen (Profil vs. weitere Standorte).
