# PLCA1-P1 Foundation v3 — Spezifikations-Audit & Repo-Compliance (Snapshot)

**JSON:** `plca1_p1_foundation_implementation_v3.json` (PLCA1-P1-FOUNDATION-V3)  
**Modus:** `implementation_spec`, `status: approved_for_implementation`  
**Hinweis:** `cursor_instructions.no_additional_audit: true` + `implement_now: true` — dieses Dokument ist ein **Compliance-Snapshot** (Abgleich Spezifikation ↔ Repo), **kein** Ersatz für die Implementierung.

---

## 1. v3 gegenüber v2 — inhaltliche und strukturelle Änderungen

| Aspekt | v2 (Kurz) | v3 |
|--------|-----------|-----|
| **Struktur** | `implementation_requirements` mit DB/ACT/UI/Tests/Docs | Gleiche inhaltliche Substanz, aber **`binding_product_decisions`** stärker **verschachtelt** (`calendar_semantics`, `hours_truth`, `cost_center`, `service_assignment`, `settings_location`, `scope_boundaries`). |
| **DB-04** | View/RPC + `proj_sys` teils unter DB-04 | **DB-04 nur noch:** keine Heuristiken, kein Backfill, NULL bleibt NULL (**READ-01/02** übernehmen RPC/View/Katalog). |
| **Read-Modell** | Unter DB-04 gebündelt | Explizit **`rpc_and_read_model`**: **READ-01** (`project_calendar_fetch_v2` + Nachbarlogik), **READ-02** (resolved view / Katalog + `default_hours`, ein Katalogvertrag). |
| **Reihenfolge** | — | Explizite **`implementation_order`**: DB → RPC/View → Actions → Settings → Kalender-UI → Tests → Doku + Checks. |
| **Tests** | TEST-04 Settings, TEST-05 Unique, TEST-06 Bulk | **TEST-04** kombiniert **Unique + negative Werte**; **TEST-05** nur **Permissions**; **TEST-06** Bulk/Undo. (Inhaltlich gleich abgedeckt, IDs verschoben.) |
| **Checks** | In `delivery_format` | Zusätzlich **`checks.CHK-01`** (Lint/Build, Lieferreport). |
| **DOC-01** | Umsetzungsdoku | Betont **nach Lieferung** (`after delivery`). |
| **Produktentscheide** | Inhaltlich gleich (Variant A, SERVICE_ASSIGNMENT, Route `/settings/...`) | Gleich; `scope_boundaries` nennt explizit **kein** Forecast-Redesign und **kein** Projects/Finance-Reporting in P1. |

**Fachlicher Kern:** v3 **ändert die Zielarchitektur nicht** gegenüber v2; es **strafft** die Spezifikation (Trennung DB-Semantik vs. Read-Pfade, Implementierreihenfolge, Test-IDs).

---

## 2. Compliance: Anforderungs-IDs → Repo-Stand (Snapshot)

| ID | Kurzinhalt | Repo (geprüft) |
|----|------------|----------------|
| **DB-01** | Spalten + CHECKs, kein Segment, Unique bleibt | **Nicht umgesetzt** (keine Migration an `planning_entries` / Typ-Tabellen mit diesen Feldern). |
| **DB-02** | Tenant-Sicherheit `cost_center_id` | **Nicht umgesetzt**. |
| **DB-03** | Seed `SERVICE_ASSIGNMENT` | **Nicht umgesetzt**. |
| **DB-04** | Kein Backfill, keine stillen DB-Stunden-Defaults | **N/A** (Spalten fehlen). |
| **READ-01** | RPC + `proj_sys` für neuen Typ | **Nicht umgesetzt**. |
| **READ-02** | View/Katalog + `default_hours`, ein Vertrag | **Nicht umgesetzt**. |
| **ACT-01** | Upsert/Bulk/CC/`planned_hours`/Service | **Nicht umgesetzt**. |
| **ACT-02** | `default_hours` + Rollen + Custom-Pfad | **Nicht umgesetzt**. |
| **UI-S-01 / UI-S-02** | Modul-Seite produktiv, nur dort Standardstunden | **Nein** — Seite weiter **Coming Soon** (`settings/modules/planning/calendar/page.tsx`). |
| **UI-C-01 / UI-C-02** | EntryDialog CC, `planned_hours`, Service, uncovered | **Nicht umgesetzt**. |
| **PERM-01** | Nur existierende Rollen | **Konzept** in Spez; **Code** offen. |
| **TEST-01–06** | Vollständige Suite | **Nicht vorhanden** für P1-v3. |
| **DOC-01** | Nach Implementierung | **Fehlt** (liegt erst nach Lieferung an). |
| **CHK-01** | Lint/Build nach Implementierung | **Nicht ausgeführt** (keine Implementierung in diesem Schritt). |

**Hinweis:** Suche nach `planned_hours` in Migrationen traf u. a. **`contract_types_system`** — **nicht** Planungskalender; **kein** Ersatz für P1.

---

## 3. Acceptance Criteria (v3) — Kurzmatrix

| Kriterium | Erfüllt |
|-----------|---------|
| Tageszelle / UNIQUE unverändert | **Ja** (Schema für Planung hierzu unangetastet). |
| `cost_center_id` tenant-sicher persistierbar | **Nein**. |
| `planned_hours` optional + validiert | **Nein**. |
| System- + Custom-`default_hours` im kanonischen Settings-Modul | **Nein**. |
| `SERVICE_ASSIGNMENT`, nicht projektfähig | **Nein**. |
| `/settings/modules/planning/calendar` produktiv | **Nein**. |
| PlanningTypesClient kanonisch angebunden | **Nein**. |
| Keine inferierten Stunden ohne persistierte Werte | **Nach Implementierung** zu verifizieren. |
| Bulk/Undo behält neue Felder | **Nicht umgesetzt**. |
| Tests + Build/Checks | **Nein**. |

---

## 4. Nutzerauftrag „Audit“ vs. JSON

- v3 verlangt **`no_additional_audit`** und **`implement_now`**.  
- Sinnvolles **Audit-Ergebnis:** v3 ist **spezifikationstechnisch bereit** und **präziser strukturiert** als v2; der **Code erfüllt v3 noch nicht**.  
- **Nächster Schritt** laut JSON: **Implementierung** laut `implementation_order` + **CHK-01**.

---

## 5. Offene Punkte (spec-seitig, nicht blockierend für Start)

- **`proj_sys` / Nachbarlogik** bei Einführung von **SERVICE_ASSIGNMENT** explizit prüfen (**READ-01**).  
- **Custom-Typ-`default_hours`:** UI- und Action-Pfad parallel zu Systemtypen definieren (**ACT-02**, **UI-S-02**).  
- **Rollen-Mapping** exakt dokumentieren (**PERM-01**, **DOC-01**).

---

*Kein Anwendungscode in diesem Schritt; nur dieses Compliance-Dokument.*
