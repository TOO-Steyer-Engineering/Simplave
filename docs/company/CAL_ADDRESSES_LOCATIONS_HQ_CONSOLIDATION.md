# CAL: Anschriften, Standorte, HQ & Legal Entities (Abschluss)

**Bezug:** `cursor_company_addresses_locations_consolidation.json` (CAL-01–CAL-09)  
**Tiefe Konsolidierung:** siehe `DCL_DEEP_CONSOLIDATION.md` (JSON `cursor_company_addresses_locations_hq_deep_consolidation.json`).

## Zielmodell

- **Eine produktive Oberfläche:** `/company/locations` – Titel/Beschreibung „Anschriften & Standorte“; `/company/addresses` und Settings-Routen leiten dorthin um.
- **Datenbasis:** `public.locations` mit Typ u. a. `hq`, `branch`, `office`, `warehouse`, `project_site`, `other`; Zuordnung über `legal_entity_id` zu `hr_core_legal_entities`.
- **HQ:** Ein Eintrag `type = 'hq'`; dieselbe Zeile wird aus dem **Unternehmensprofil** (Hauptsitz-Block) gelesen/geschrieben – **keine zweite isolierte HQ-Tabelle**.
- **Profil speichern:** Setzt beim HQ-UPSERT `legal_entity_id` auf den **primären Rechtsträger** (nach Auflösung/Erstellung), `revalidatePath` inkl. `/company/locations`.

## Routing & Navigation

- `CompanySectionTree`: ein Eintrag **Anschriften & Standorte** → `Routes.company.locations`.
- **Einstellungen → Unternehmen** (`settings/layout.tsx`): eigener Link **Anschriften & Standorte** → `Routes.settings.company.locations` (Redirect auf `/company/locations`); **Rechtsträger** separat → `Routes.settings.company.legalEntities` (kein zusammengelegtes „Standorte & Rechtsträger“ mehr).
- **Dashboard → Organisation → Standorte** → `Routes.company.locations`.
- Setup-Wizard Schritt `step_company_addresses`: nur Route `/company/locations`, eine Task `task_company_addresses_locations` (kein `placeholder_block`).
- `tasksRegistry` (P3): Task `company_locations_addresses` → `/company/locations`.

## UI `/company/locations`

- Übersichtstabelle: Typ, Name, Rechtsträger, Ort, HQ-Kennzeichnung; Sortierung **HQ zuerst**, dann Name.
- Formulare: neuer Standort + Bearbeitung pro Zeile (bestehende Logik).

## Tests / Build

- Unit: `src/lib/setup-wizard-registry.test.ts` (Wizard-Konsolidierung).
- `npm run build` nach Änderungen ausführen.

## Manuelle Checks (Auszug)

- Konsolidierte Seite öffnen, HQ und weitere Standorte sichtbar.
- Neuen Standort anlegen, Rechtsträger wählen, speichern, neu laden.
- HQ im Profil ändern – mit Eintrag unter Anschriften & Standorte abgleichen.
- Settings-Redirects und Wizard-Links prüfen.
