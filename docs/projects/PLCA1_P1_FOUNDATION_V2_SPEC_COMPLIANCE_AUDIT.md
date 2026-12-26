# PLCA1-P1 Foundation v2 — Spezifikations-Audit & Repo-Compliance (Snapshot)

**JSON:** `plca1_p1_foundation_implementation_v2.json` (PLCA1-P1-FOUNDATION-V2)  
**Modus laut JSON:** `implementation_spec`, `status: approved_for_implementation`  
**Hinweis:** `cursor_instructions.no_additional_audit: true` — dieses Dokument ist **kein** erneuter vollständiger Readiness-Zyklus, sondern ein **Compliance-Snapshot** der v2-Spezifikation und des **aktuellen** Repo-Stands.

---

## 1. Was v2 gegenüber v1 / Readiness-Audit korrigiert oder schärft

| Thema | v1 / Readiness-Befund | v2 |
|--------|------------------------|-----|
| **Kanonische Settings-URL** | Spez nannte teils `/dashboard/settings/...`; Repo nutzt `/settings/modules/planning/calendar`. | **`binding_product_decisions.settings_location.canonical_route`** = `/settings/modules/planning/calendar`; explizit **nicht** `/dashboard/...`. |
| **Repo-Realität** | Readiness-Audit empfahl Abgleich mit `Routes`. | **`follow_repo_reality`**, **`must_verify_routes_against_existing_routes_constant`**. |
| **Audit vs. Build** | v1 wurde teils als Audit ausgeführt. | **`no_additional_audit: true`** + **`implement_now: true`** → **Implementierung** ist der intendierte nächste Schritt, **kein** weiteres Audit-Dokument als Zielsubstitut. |
| **Lieferqualität** | — | **`require_no_partial_stub_delivery`**, **`must_finish_settings_module`**, **`must_consolidate_duplicate_settings_paths`**. |
| **Service-Typ** | Variant-A nannte mögliche Codes. | **Explizit** `SERVICE_ASSIGNMENT`, `allows_project = false`, DE-Label **Serviceeinsatz** (i18n). |
| **Custom-Typen** | Bereits in v1 gefordert. | **`custom_type_defaults`** erneut verbindlich. |
| **Rollen** | Readiness: fehlende Rollenprüfung bei `updatePlanningTypeSettings`. | **ACT-02 / PERM-01:** nur **bestehende** Rollen, **keine** bloße Tenant-Prüfung; **admin/office** als Beispiel für Repo-Mapping. |
| **Tests** | Umfang ähnlich; v2 ergänzt **TEST-06** Bulk-/Undo-Pfade. | Bulk-/Snapshot müssen neue Felder **nicht verlieren**. |

---

## 2. Mapping: v2-Anforderungs-IDs → Ist-Stand Repo (Snapshot)

| ID | Inhalt | Repo (Stand Prüfung) |
|----|--------|----------------------|
| **DB-01** | Spalten `planning_entries` + `default_hours` auf Typ-Tabellen, CHECKs | **Nicht umgesetzt** (keine passende Migration). |
| **DB-02** | Tenant-sichere `cost_center_id` auf `planning_entries` | **Nicht umgesetzt**. |
| **DB-03** | Seed `SERVICE_ASSIGNMENT`, Tenant-Settings-Zeilen | **Nicht umgesetzt**. |
| **DB-04** | View/RPC um Felder erweitern, `proj_sys` prüfen | **Nicht umgesetzt** (`project_calendar_fetch_v2` weiter ohne CC/Stunden-Spalten). |
| **ACT-01** | Upsert/Bulk CC + `planned_hours`, Service ohne Projekt | **Nicht umgesetzt**. |
| **ACT-02** | `default_hours` + Rollen für System **und** Custom | **Nicht umgesetzt** (kein `default_hours`, keine Rollenprüfung in `updatePlanningTypeSettings`). |
| **UI-S-01** | Produktive Modul-Seite | **Weiterhin Coming Soon** (`settings/modules/planning/calendar/page.tsx`). |
| **UI-S-02** | Standardstunden System + Custom, nur privilegiert | **Blockiert** durch fehlende Seite/Actions. |
| **UI-C-01** | EntryDialog CC + `planned_hours` + Service | **Nicht umgesetzt**. |
| **UI-C-02** | Uncovered/Coverage vorbereiten, keine Forecast-Mischung | **Nicht umgesetzt**. |
| **PERM-01** | Nur existierende Rollen | **Konzept klar**; Umsetzung offen. |
| **TEST-01–06** | Testsuite | **Nicht vorhanden** für P1-v2. |
| **DOC-01** | Umsetzungsdoku | **Nur** dieses Compliance-Snapshot + ältere Audits; **keine** Implementierungs-Notiz nach Lieferung. |

---

## 3. Acceptance Criteria (v2) — Kurzmatrix

| Kriterium | Erfüllt |
|-----------|---------|
| Tageszelle + UNIQUE unverändert | **Ja** (Schema unangetastet). |
| `cost_center_id` persistierbar + tenant-sicher | **Nein**. |
| `planned_hours` optional + validiert | **Nein**. |
| `default_hours` System + Custom nutzbar | **Nein**. |
| Serviceeinsatz / `SERVICE_ASSIGNMENT` nicht projektfähig | **Nein**. |
| Settings-Seite produktiv, nicht Coming Soon | **Nein**. |
| PlanningTypesClient kanonisch angebunden | **Nein**. |
| Standardstunden nur in Typ-Settings | **N/A** (nicht gebaut). |
| Keine Stunden-Heuristik | **N/A** / nach Implementierung zu verifizieren. |
| Tests grün (Auflösung, Service, CC, Rechte, Unique) | **Nein**. |

**Fazit:** v2 ist **`approved_for_implementation`**, aber **noch nicht implementiert**.

---

## 4. Konflikt Nutzerauftrag vs. JSON

- Nutzer: **„Audit aus dem JSON“**.  
- v2: **`no_additional_audit: true`** und **`implement_now: true`**.

**Auslegung:** Das JSON **beendet** die Audit-Phase; sinnvolles „Audit-Ergebnis“ ist hier die **Bestätigung**, dass v2 die früheren Audit-Lücken **adressiert**, und der **Compliance-Snapshot**, dass der **Code noch nicht** liefert. **Nächster Schritt** ist **Implementierung** (inkl. `require_build_or_checks: true` laut `delivery_format`).

---

## 5. Offene Punkte (nur spezifikationsrelevant)

- **`delivery_format.require_build_or_checks`:** Nach Implementierung **Lint/Build** (und ggf. Tests) ausführen.  
- **`proj_sys` / Nachbarlogik** in `project_calendar_fetch_v2` bei Einführung von **SERVICE_ASSIGNMENT** wie in **DB-04** prüfen.  
- **Custom-Typ-UI:** eigene Pflegeoberfläche für `default_hours` falls Custom-Typen nicht über dieselbe Tabelle wie Systemtypen gepflegt werden.

---

*Dieses Dokument ersetzt keine Implementierungslieferung und enthält absichtlich keine Migration/keinen Code.*
