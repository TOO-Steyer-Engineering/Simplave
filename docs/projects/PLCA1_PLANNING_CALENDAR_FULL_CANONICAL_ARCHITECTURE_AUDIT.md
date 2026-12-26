# PLCA1 — Planning Calendar: vollständiger kanonischer Architektur-Audit

**Audit-ID:** PLCA1  
**Modus:** `audit_first` — **keine Implementierung** in diesem Block.  
**Bezug:** PFXA1 (Stunden/Forecast), PCCI1/PCAF2, Phase-A-Planungsmigrationen, `project_calendar_fetch_v2*`.  
**Repo-Stichprobe:** `src/app/(main)/dashboard/planning/**`, `src/app/(main)/dashboard/settings/planning/**`, `src/lib/permissions/calendar.ts`, `src/lib/projects/project-cost-forecast-input-read-model.ts`, `supabase/migrations/*planning*`, `supabase/migrations/*project_calendar*`.

---

## 0. Klarentscheidung (JSON-Pflicht)

| Option | Bewertung für den **aktuellen** Kalender als langfristige Basis |
|--------|-------------------------------------------------------------------|
| **Extend as-is** | **Ausreichend** für reines **Tagesgitter** (Typ, Projekt, Notiz, Standort), Katalog, Einstellungen, bestehende Forecast-Nutzung **als Tag-Zelle**. |
| **Revise partially** | **Erforderlich**, sobald **echte Stunden**, **Kostenstelle pro Zeile** oder **mehrere buchbare Segmente pro Tag** kanonisch werden sollen (s. §6). |
| **Redesign foundation** | **Nicht** als Default: das **Typ-/Settings-/RPC-Gerüst** ist **schlüssig**; ein „Kalender komplett neu“ wäre **überproportional**, solange das Produkt **eine** dominante Tageszelle akzeptiert oder **additiv** erweitert. |

**Empfehlung in einem Satz:** Den Kalender **als architektonisches Gerüst beibehalten**, für Stunden-/CC-/Mehrfachbuchungs-Endstates aber **zuerst eine kontrollierte Teilrevision der Eintragssemantik und des Schemas** (Migration + klare Kanonik), **nicht** nur Forecast-Logik daraufzuschichten.

---

## 1. Mandatory summary points (Pflichtpunkte)

### 1.1 Stärken — sicher beizubehalten

| Bereich | Begründung |
|---------|------------|
| **Zweistufige Typ-Architektur** | `system_planning_types` (global) + `tenant_planning_type_settings` (Tenant-Overrides: enabled, favorite, label, sort, color) + `tenant_custom_planning_types` — **klarer Konfigurationsanker** für langfristige Produktnutzung. |
| **`tenant_planning_settings`** | Default-Typ für neue Einträge (`default_type_kind` + IDs) — zentrale Tenant-Planungspräferenz. |
| **Server-seitige Schreiblogik** | `planning/calendar/actions.ts`: Auflösung Systemcode → `system_type_id` + Pflicht-`type_id` (Tenant-`planning_types`), Projekt-Pflicht wenn `allows_project`, Mitgliedschaftsprüfungen — **Semantik und Validierung sind im Write-Pfad explizit**. |
| **Berechtigungskontext** | `getCalendarPermissionContext` spiegelt Admin/Office vs. project_lead/site_manager + editierbare Projekte — **konsistent** zur intendierten Rollenstory. |
| **Kalender-Read über RPC** | `project_calendar_fetch_v2` (und Varianten): Personenmatrix + Einträge für große Zeiträume — **skalierbarer Read** gegenüber naivem Row-Scan in der UI. |
| **UI-Kohärenz EntryDialog** | Systemtyp, Projekt (regelbasiert pro Code), Notiz — **ohne** falsche Stunden-Vortäuschung. |
| **Forecast-Konsument** | PCCI1/PCAF2 nutzen **explizit** `planning_day_cell` — **keine** versteckte Stunden-Umdeutung (s. PFXA1). |

### 1.2 Schwächen / strukturelle Misfits

| Thema | Problem |
|-------|---------|
| **Eine Zeile pro Mitarbeiter und Kalendertag** | `UNIQUE (tenant_id, work_date, employee_id)` — semantisch **„genau ein Planungszustand pro Person/Tag“**. **Limitierend** für Schichten, Teilzeit-Split, zwei Projekte am selben Tag, getrennte Stundenblöcke. |
| **Keine Stunden, keine CC auf der Zeile** | `planning_entries` speichert **weder** `planned_hours` **noch** `cost_center_id` — für PFXA1-Endstate **Lücke**, nicht durch UI zu „reparieren“. |
| **Legacy `type_id` + Phase-A-Spalten** | Pflicht-FK `type_id` (`planning_types`) **plus** `type_kind` / `system_type_id` / `custom_type_id` — **nachvollziehbare Migrationsschicht**, aber **doppelte Wahrheit** pflegen (Tenant-Typ muss zu Systemcode passen). Langfristig **vereinfachbar**, aktuell **workable**. |
| **RLS vs. App-Logik** | Schreibrechte sind in Migrationen **rollenbasiert** differenziert (`planning_entries_*` in `20260114090100` u. a.); frühe Migrationen waren breiter — **finale Policy-Historie im Repo** muss bei Änderungen **eine Quelle** bleiben. Forecast-Reads laufen mit **User-Client** → sichtbare Zeilen hängen an **SELECT-Policy** (Mitarbeiter: nur eigene Zeilen; erweiterte Rollen: tenantweit). Das ist **bewusst**, kann aber **Projekt-Forecast-Sicht** für eingeschränkte Rollen **teilweise leer** machen (PCCI1 dokumentiert). |
| **Settings-Oberfläche fragmentiert** | Dashboard `settings/planning` **redirected** nach `/settings/modules/planning/calendar` — Planungstyp-UI liegt **außerhalb** des untersuchten `dashboard/planning`-Baums; **funktional OK**, aber **Entdeckbarkeit**/IA von außen zu prüfen. |

### 1.3 Planungseintrag — Semantik

**Aktuell kanonisch:** Ein **„Kalenderzelle“-Eintrag** = **ein Kalendertag** × **ein Mitarbeiter** mit **genau einem** gewählten Planungstyp (System oder Custom), optional **einem** Projekt (wenn Typ das erlaubt), optional **Notiz** und **Standort**.

Das ist **nicht** „Schicht“, **nicht** „Stundenblock“, **nicht** „parallele Zuweisungen“ — sondern **Tagesaggregat der Planungskategorie** (mit optionaler Projektbindung). Diese Semantik ist **intern konsistent**, aber **zu schwach**, wenn das Produkt **Stunden** oder **mehrere wirtschaftliche Split-Objekte pro Tag** als Wahrheit braucht.

### 1.4 Planungstypen & Settings-Architektur

- **Systemtypen:** global, Code-basiert (`allows_project`, Sortierung, Default-Label).  
- **Tenant:** `tenant_planning_type_settings` — **geeigneter Ort** für künftige **typbezogene Defaults** (z. B. Standardstunden/Tag), aktuell **ohne** solche Spalten.  
- **Custom-Typen:** tenant-scoped, eigenes `allows_project`.  
- **Bewertung:** **Ownership-Modell ist langfristig tragfähig**; für Stunden-Kanonik fehlt nur die **explizite Erweiterung** der Settings- oder Entry-Tabelle (PFXA1 Option A/B).

### 1.5 Eignung für echte Stunden, Kostenstelle/Zeile, Forecast

| Anforderung | Mit **aktueller** Struktur |
|-------------|----------------------------|
| **Echte Stunden** | **Nein** ohne Schema/Settings-Erweiterung; **keine** Distortion nur über Forecast. |
| **Kostenstelle pro Zeile** | **Nein** (`cost_center_id` fehlt); Verweis auf FPBF1-Planzeilen bleibt **paralleler** Kontext. |
| **Forecast (bestehend)** | **Ja**, als **Tag × Tagessatz** — **ehrlich** dokumentiert. |

### 1.6 Empfehlung: extend / revise / redesign

- **Extend as-is:** **Ja** für Iterationen **innerhalb** der Tageszellen-Semantik (weitere Filter, UX, Katalog, Farben, i18n).  
- **Revise partially:** **Ja**, **Pflicht vor** Stunden-/CC-Endstate: **additive** Felder und/oder **neue untergeordnete Entität** für Mehrfachsegmente, **plus** Klärung der UNIQUE-Regel.  
- **Redesign gesamte Planungsdomäne:** **Nein** als Standard — nur wenn Produkt **fundamental** mehrere unabhängige Buchungen pro Mitarbeiter/Tag **ohne** Aggregationsmodell will; dann **eigenes** Architektur-JSON.

### 1.7 Kleinster sinnvoller Revision-Scope & Migration (high level)

1. **Produktentscheid:** Eine Zelle bleibt „ein Tag“ → **Stunden/ CC als optionale Spalten** mit Defaults auf **Tenant × Systemtyp** **oder** Zelle wird „Container“ → **Kindtabelle** `planning_entry_segments` (mehrere Zeilen/Tag).  
2. **Migration:** Additiv starten (Spalten oder Kindtabelle), **Backfill-Strategie** dokumentieren; **UNIQUE nur lockern**, wenn Kindmodell **nicht** gewählt wird und mehrere Rows/Tag nötig sind (Breaking — sorgfältige Cutover).  
3. **RLS:** Policies für neue Tabellen/Spalten **parallel** zu bestehenden Regeln prüfen (insb. SELECT für Forecast-Nutzer).  
4. **Forecast:** Neue Mengeneinheit (z. B. Stunden) **eigene** Rechenschicht (PFXA1 P3), nicht PCAF2-Semantik überladen.  
5. **UI:** Nach Datenvertrag EntryDialog + ggf. Settings-Seite erweitern.

### 1.8 Explizite Warnungen (keine Heuristiken)

- **Kein** globales „8 Stunden pro Zelle“ in Forecast oder DB ohne **gespeicherte** Regel.  
- **Kein** `cost_center_id` aus FPBF1 **auf** Planning-Rows **ableiten** ohne Speicherung — das wäre **Brückenlogik**.  
- **Keine** Ausweitung der UNIQUE-Zelle zu „fühlt sich wie mehrere Buchungen an“, nur indem Notizfelder missbraucht werden.

---

## 2. Analyse-Dimensionen (JSON `analysis_dimensions_required`)

### 2.1 `canonical_data_model`

- **Kern:** `planning_entries` + `planning_types` (Tenant) + `system_planning_types` + `tenant_planning_type_settings` + `tenant_custom_planning_types` + `tenant_planning_settings`.  
- **Eintrag:** siehe §1.3.

### 2.2 `write_model`

- Upsert über Server Actions, Konflikt `tenant_id,work_date,employee_id`.  
- Projekt-Pflicht und Mitgliedschaft: **explizit**.  
- **Limitierung:** ein Upsert pro Tag ersetzt **ganze** Zelle.

### 2.3 `read_model`

- RPC-basierter Kalenderfetch + direkte Supabase-Reads in Forecast-Input (PCCI1).  
- Sichtbarkeit: **RLS SELECT** rollenabhängig (s. §1.2).

### 2.4 `planning_type_architecture`

- **Stark** und **erweiterbar** für Display/Enablement; **bereit** für typgebundene Stunden-Defaults **nach** Schemaerweiterung.

### 2.5 `settings_ownership`

- **Tenant-owned** über `tenant_planning_type_settings` und `tenant_planning_settings` — **passend** für globale Regeln des Mandanten.

### 2.6 `entry_semantics`

- **Klar** als **Tageszelle**, **nicht** Stunde/Schicht — für erweiterten Endstate **zu grob**, aber **nicht „falsch“** für den aktuellen Scope.

### 2.7 `permissions_and_rls`

- **Mehrschichtig:** DB-RLS + Server-Action-Checks; **kein** Widerspruch im geprüften Pfad, aber **Komplexität** bei künftigen Segment-Tabellen.

### 2.8 `ui_coherence`

- Dialog und Seiten spiegeln **Tageszellen**-Modell; **keine** falsche Präzision.

### 2.9 `forecast_suitability`

- **Gut** für **tagbasierte** Zuweisungskosten (PCAF2).  
- **Unzureichend** für Stunden-/CC-Kanonik **ohne** Planungs-Erweiterung — Forecast ist hier **nicht** das schwache Glied, **Planung** ist die Grenze.

### 2.10 `projects_finance_integration`

- Planung → Forecast: **read-only** über `project_id` + Datum.  
- Finance: **keine** direkte Planungs-Ist-Wahrheit; Grenze **sauber** (s. Finance-Dokus).

### 2.11 `migration_risk`

- Additive Spalten / Kindtabelle: **mittel**, beherrschbar.  
- Aufhebung **eine Zelle pro Tag**: **hoch** (Datenkonflikte, UI, RPC).

### 2.12 `endstate_fitness`

- **Fit** für **operatives Tagesplanungsprodukt** + **Tag-Forecast**.  
- **Unfit** für **Stunden-/Split-Kanonik** ohne **§1.7**.

---

## 3. Antworten auf die Primärfragen (Kurz)

| Frage | Antwort |
|-------|---------|
| Kanonisches Datenmodell? | Oben §2.1 / §1.3. |
| Semantik eines Eintrags? | **Eine Tageszelle** pro Mitarbeiter (ein Typ, optional ein Projekt). |
| Typen & Konfiguration? | System + Tenant-Settings + Custom; Katalog-RPC + Settings-UI (Module). |
| Ownership der Settings? | **Tenant** — angemessen. |
| Stunden/CC/Forecast ohne Verzerrung? | **Nein** ohne strukturelle Erweiterung. |
| Write-Modell zu limitierend? | **Für Multi-Segment/Mehrfachprojekt pro Tag: ja**; für klassischen Urlaubs-/Projekttag: **oft nein**. |
| Was ist stark genug? | Typ-/Settings-/RPC-/Action-Schicht. |
| Was vor weiterem Ausbau? | **Schema-Semantik** für Stunden/CC oder Segmentmodell. |
| Kleinster Redesign-Umfang? | **Teilrevision** (additive oder Kind-Modell), nicht Full-Redesign. |

---

## 4. Verifikation (PLCA1-JSON)

- Istzustand vs. Zielbild: getrennt (§0, §1.5).  
- Explizite Empfehlung **extend vs. revise vs. redesign**: §0, §1.6.  
- Typ- und Settings-Architektur: §1.4.  
- Strukturelle Misfits benannt: §1.2, §1.8.  
- Migrations-/Phasenkonzept: §1.7.  
- **Kein Code** in diesem Block — **kein** Lint/Build.

---

## 5. Follow-up

Implementierungs-JSONs **erst nach** Produktwahl: **Spalten-Erweiterung** vs. **Segment-Tabelle** vs. **nur Tag-Forecast** weiterführen; bei Stunden/CC **immer** struktureller Schritt **vor** reiner Forecast- oder UI-Schicht.
