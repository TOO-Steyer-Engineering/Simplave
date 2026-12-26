# PLCA1-P1 — Foundation: Readiness- & Gap-Audit (gegen `plca1_p1_foundation_implementation.json`)

**Modus JSON:** `implementation_spec`, `cursor_instructions.implement_now: true` — dieses Dokument ist ein **Audit der Repo-Realität gegen die Spezifikation**, **keine** Umsetzungslieferung in diesem Schritt (wenn explizit nur Audit gewünscht).

**Datum / Repo:** Easy_ERP (Stichprobe Migrationen, `planning/calendar`, `settings/modules/planning`, RPC `project_calendar_fetch_v2`, Actions).

---

## 1. Kurzurteil

| Kriterium | Status |
|-----------|--------|
| **P1-Foundation umgesetzt?** | **Nein** — wesentliche DB-Spalten, Seeds, RPC-Erweiterungen, produktive Settings-Seite, Kalender-UI-Erweiterungen und geforderte Tests **fehlen**. |
| **Strict rules in Spez** | Noch **nicht** im Code abbildbar, da Datenvertrag und Auflösungslogik **nicht** existieren. |
| **Acceptance criteria (JSON)** | **0 / 11** vollständig erfüllt (siehe Matrix §4). |

---

## 2. Abgleich: Routen / kanonischer Settings-Ort

| Spezifikation JSON | Repo |
|--------------------|------|
| `standard_hours_definition_location`: `/dashboard/settings/modules/planning/calendar` | **`Routes.settings.modules.planning.calendar`** = **`/settings/modules/planning/calendar`** (ohne `/dashboard`-Präfix). `dashboard/settings/planning` **redirected** nach dieser URL. |
| Produktive Seite, kein Coming Soon | **`src/app/(main)/settings/modules/planning/calendar/page.tsx`** zeigt weiterhin nur **`common.comingSoon`**. |
| Konsolidierung mit `PlanningTypesClient` | **`PlanningTypesClient.tsx`** + **`updatePlanningTypeSettings`** existieren unter **`dashboard/settings/planning/`**, werden aber **von keiner Page importiert**; Redirect umgeht sie. **Zwei Welten** (Alt-Code vs. Modul-Stub) — Spez verlangt **einen** kanonischen Pfad. |

**Audit-Hinweis:** Beim Implementieren **JSON-Pfad mit `Routes` und tatsächlicher App-Struktur abstimmen** (`/settings/...` ist im Repo die kanonische Konstante).

---

## 3. Datenbank (`implementation_requirements.database`)

| Anforderung | Ist-Stand |
|-------------|-----------|
| Neue Migration `YYYYMMDDHHMMSS_*.sql` | **Keine** Migration mit `cost_center_id` / `planned_hours` / `default_hours` auf Planungstabellen (Suche in `*planning*`-Migrationen: **0 Treffer**). |
| `planning_entries.cost_center_id` (FK `cost_centers`) + Tenant-Absicherung | **Fehlt** — nur `public.cost_centers` existiert (andere Migrationen). |
| `planning_entries.planned_hours` (numeric, nullable, `>= 0` Check) | **Fehlt**. |
| `tenant_planning_type_settings.default_hours` | **Fehlt** (aktuell u. a. enabled, favorite, label, sort, color). |
| `tenant_custom_planning_types.default_hours` | **Fehlt**. |
| Unique `(tenant_id, work_date, employee_id)` unverändert | **Erfüllt** (keine Änderung im Repo; Constraint weiterhin aus früheren Migrationen). |
| Serviceeinsatz: `system_planning_types` + `allows_project = false` | **Fehlt** — Seeds listen nur SICK, VACATION, …, HOME_OFFICE (`20260115130000_phase_a_planning_types_option_a.sql`). |
| Tenant-Zeilen für neuen Systemtyp | **Fehlt** (abhängig vom Seed). |
| Kein Stunden-Backfill, keine DB-Default-Heuristik | **N/A** (noch keine Spalten). |

---

## 4. Acceptance criteria — Matrix

| # | Kriterium | Erfüllt? |
|---|-----------|----------|
| 1 | Tageszelle + Unique unverändert | **Ja** (Ist-Schema unangetastet). |
| 2 | `cost_center_id` persistierbar | **Nein**. |
| 3 | `planned_hours` optional persistierbar | **Nein**. |
| 4 | `default_hours` auf `tenant_planning_type_settings` | **Nein**. |
| 5 | `default_hours` auf `tenant_custom_planning_types` | **Nein**. |
| 6 | Serviceeinsatz, nicht projektfähig, in UI/Reads sichtbar | **Nein**. |
| 7 | Settings-Seite produktiv, nicht Coming Soon | **Nein**. |
| 8 | Standardstunden nur in Typ-Settings, nicht im Kalenderdialog | **N/A** (weder Settings noch Dialog erweitert). |
| 9 | Keine Stunden-Heuristik | **N/A** / **Noch nicht verifizierbar**. |
| 10 | Read/Write typisiert, validiert, tenant-sicher | **Nein** (Felder fehlen). |
| 11 | Tests (Auflösung, Serviceeinsatz, CC-Tenant, Rollen) | **Nein** (keine P1-Tests gefunden). |

---

## 5. Read-Model & RPC

| Anforderung | Ist-Stand |
|-------------|-----------|
| Kalender-RPC additiv erweitern | **`project_calendar_fetch_v2`** (`20260116211000_...`) selektiert aus `planning_entries` u. a. `work_date`, `employee_id`, `project_id`, `type_kind`, `system_type_id`, `custom_type_id`, `note` — **ohne** `cost_center_id` / `planned_hours`. |
| `proj_sys` CTE filtert Systemcodes `PROJECT`,`OFFICE`,`HOME_OFFICE`,`SITE` | Neuer Typ **ohne** `allows_project` muss in **Filterlogik** und ggf. Nachbar-Projekt-Heuristiken **geprüft** werden, sobald er existiert. |
| Katalog-RPC / View `tenant_planning_types_resolved` | Müsste **`default_hours`** und **Serviceeinsatz** ausgeben — aktuell **keine** Spalte `default_hours`. |

---

## 6. Server Actions & Kalender-UI

| Anforderung | Ist-Stand |
|-------------|-----------|
| `upsertPlanningEntrySystem` / Bulk: `cost_center_id`, `planned_hours` | **Payload enthält sie nicht** (`actions.ts`). |
| Serviceeinsatz: **keine** Projektpflicht, `project_id` null | Logik basiert auf `system_planning_types.allows_project` — **nach Seed** mit `allows_project = false` **automatisch korrekt**, sofern keine hart codierten Typ-Listen (z. B. `EntryDialog` `typeNeedsProject`) den neuen Code fälschlich als projektpflichtig behandeln. |
| `EntryDialog.tsx` | **`typeNeedsProject` / `typeForbidsProject`** listen feste Codes — **SERVICE_*** muss **explizit** eingepflegt werden (nicht projektfähig). |
| CC tenant-sicher serverseitig | **Fehlt** (kein Feld). |
| `planned_hours >= 0` | **Fehlt**. |
| `updatePlanningTypeSettings` | **Kein** `defaultHours`-Feld; **keine** Rollenprüfung für „nur privilegierte Settings-Admins“ (Spez verlangt Einschränkung). |

---

## 7. Berechtigungen

| Anforderung | Ist-Stand |
|-------------|-----------|
| Nur existierende Rollen | Kalender nutzt **`admin`**, **`office`**, **`project_lead`**, **`site_manager`** — **passend** zur Spez („keine Fantasierollen“). |
| `default_hours` nur für privilegierte Konfiguratoren | **Nicht implementiert** — `updatePlanningTypeSettings` prüft **keine** Rolle (nur Tenant aus Profil). **P1-Lücke**. |

---

## 8. Tests (JSON `implementation_requirements.tests`)

Gefordert u. a.: Stundenauflösung (planned → default → uncovered), Serviceeinsatz nicht projektfähig, CC-Tenant-Sicherheit, Custom+System `default_hours`, Unique unverändert, Settings-Zugriffsgrenzen.

**Ist:** **Keine** zugehörigen Testdateien im Repo identifiziert — **vollständige Lücke**.

---

## 9. Dokumentation (JSON `implementation_requirements.docs`)

Umsetzungsdoku unter `docs/projects` mit Datenvertrag, Auflösung, Serviceeinsatz, Settings-Ort — **dieses Readiness-Audit** erfüllt teilweise die **Audit**-Seite; eine **Implementierungs-Notiz nach Lieferung** fehlt noch.

---

## 10. Offene Punkte / Risiken für die Implementierung

1. **Routen-String im JSON** (`/dashboard/settings/...`) vs. **`/settings/modules/...`** im Code — beim Bauch P1 **eine** URL-Dokumentation wählen.  
2. **`proj_sys` / Nachbarlogik** in `project_calendar_fetch_v2`: Auswirkungen eines neuen nicht-projektfähigen Typs **reviewen**.  
3. **View `tenant_planning_types_resolved`**: Erweiterung um `default_hours` kann **mehrere** SQL-Objekte und **RPC-Katalog** betreffen.  
4. **Trigger Tenant-Kohärenz** `planning_entries.cost_center_id` ↔ `cost_centers.tenant_id`: Muster analog **FPCF1** / andere `enforce_*_tenant`-Trigger im Repo wiederverwenden.  
5. **Custom-Typen:** UI für `default_hours` auf Custom-Typen (separate Tabelle/Actions) **zusätzlich** zu System-Typ-Settings planen.  
6. **Bulk-Upsert / Undo-Snapshot** in `actions.ts`: Select-Listen um neue Spalten erweitern, sonst **Regression** bei Undo.

---

## 11. Lieferartefakte (JSON `delivery_format`) — Status

| Feld | Status (Audit-only) |
|------|---------------------|
| Summary | **Dieses Dokument + Nutzerantwort**. |
| Changed files list | **Keine** (keine Implementierung). |
| Migration name | **Noch nicht vergeben**. |
| Tests list | **Leer** (keine Tests hinzugefügt). |
| Open points | **§10**. |

---

## 12. Hinweis zu `cursor_instructions`

`implement_now: true` bedeutet: **nach** diesem Audit ist der nächste sinnvolle Schritt die **eigentliche P1-Implementierung** (Migration → RPC/View → Actions → Modul-UI + Kalenderdialog + Tests + Umsetzungsdoku). Dieser Schritt wurde **hier nicht** ausgeführt.
