# PLCA1 Variant A — Architekturentscheid (Audit & Verifikation)

**Bezug:** `plca1_variant_a_architecture_decision.json` (PLCA1-VA-ARCH-DECISION), `PLCA1_PLANNING_CALENDAR_FULL_CANONICAL_ARCHITECTURE_AUDIT.md`.  
**Modus:** `audit_to_decision` — **keine Implementierung** (laut JSON `do_not_implement_yet`).  
**Sprache:** DE (wie JSON `language`).

---

## 1. Zweck dieses Dokuments

Das JSON legt eine **bindende Varianten-A-Entscheidung** fest. Dieses Dokument **prüft** die Entscheidung gegen **PLCA1** und **Repo-Realität**, benennt **Abgleiche**, **Lücken** und **Risiken**, und bestätigt oder markiert **Offene Punkte** für das folgende **P1-Implementierungs-JSON**.

---

## 2. Prüfung der `strict_rules`

| Regel | Bewertung |
|-------|-----------|
| `no_heuristics` | Entscheidung verlangt **persistierte** `default_hours` und optional `planned_hours`; Auflösungsregel **ohne** implizite Konstanten — **konform**. |
| `no_silent_day_equals_hours_assumption` | Explizit: nie 8h-Ersatz — **konform**. |
| `no_hidden_bridge_logic` | CC **auf der Zeile**, keine FPBF1-Ableitung — **konform**. |
| `no_payroll_in_scope` | JSON und P3-Hinweis AP/FEPR — **konform** für Planungs-JSON. |
| `no_multi_segment_model_in_this_phase` | Segment-Modell abgelehnt — **konform** mit PLCA1-Empfehlung „additiv statt Kindtabelle“. |
| `no_reinterpretation_of_existing_day_cell_without_persisted_rules` | Stunden nur aus Zeile oder Typ-Default — **konform**. |

---

## 3. Abgleich mit PLCA1 (Source Audit)

| PLCA1-Befund | Variant A |
|--------------|-----------|
| Tageszelle als klare Semantik | **Beibehalten**; Unique `(tenant_id, employee_id, work_date)` **unverändert**. |
| Fehlende Stunden/CC auf `planning_entries` | **Geschlossen durch Entscheid** (Schema-Erweiterung geplant). |
| `tenant_planning_type_settings` als Tenant-Anker | **Genutzt** für `default_hours` (JSON `settings_location_decision`). |
| Segment-Tabelle für Mehrfachbuchung | **Explizit abgelehnt** in dieser Phase — mit PLCA1 „kleinster Revision-Scope“ **vereinbar**, solange Produkt **keine** multiplen wirtschaftlichen Buchungen/Tag braucht. |

**Fazit:** Variant A ist **inhaltlich konsistent** mit PLCA1; sie wählt die **additiv-minimale** statt der **Segment-Redesign**-Linie.

---

## 4. Kanonischer Datenvertrag (Verifikation & Präzisierung)

### 4.1 Planungseintrag

- **Semantik:** unverändert **ein** Tageszustand pro Mitarbeiter und Datum.
- **Erweiterungen laut JSON:**
  - `cost_center_id`: FK-Ziel im Repo sinnvoll **`public.cost_centers(id)`** (Tabelle existiert, u. a. `20260206103804_cost_centers.sql`); Tenant-Kohärenz per Trigger/Check wie bei anderen FKs empfohlen.
  - `planned_hours`: optional numerisch; **NULL** = kein Override → Fallback auf Typ-Default laut Auflösungsregel.

**Offener Produktpunkt:** JSON setzt `cost_center_id` mit `required_for_architecture: true` — das bedeutet **Spalte/Vertrag**, nicht zwingend **NOT NULL** auf jeder Zeile. Ob **jeder** Kalendereintrag eine CC haben **muss**, ist eine **separate Validierungsregel** (P1/P2), nicht nur Migration.

### 4.2 Planungstyp — Standardstunden

- **Systemtypen:** `default_hours` gehört logisch in **`tenant_planning_type_settings`** (eine Zeile je `(tenant_id, system_type_id)`).
- **Custom-Typen:** JSON spricht von „tenant planning type configuration“. Im Schema sind Custom-Typen **`tenant_custom_planning_types`** — für **symmetrische** Forecast-Auflösung braucht es **`default_hours` auch dort** (oder dokumentierte Ausnahme „Custom ohne Default = immer uncovered bis Override auf Zeile“).

### 4.3 Auflösungsregel Forecast-Stunden

Reihenfolge laut JSON: `planned_hours` Zeile → `default_hours` Typ → sonst **uncovered**.  
**Keine** stillen Konstanten — **implementierbar und auditierbar**.

---

## 5. Settings-Standort (JSON vs. Repo)

| Vorgabe JSON | Repo-Realität (Audit) |
|--------------|-------------------------|
| Primärroute `/dashboard/settings/modules/planning/calendar` | Implementiert: `src/app/(main)/settings/modules/planning/calendar/page.tsx` zeigt aktuell nur **`common.comingSoon`** — **keine** Typ-Konfiguration. |
| „Planning Types / Type Configuration“ | Es existiert **`PlanningTypesClient.tsx`** unter `dashboard/settings/planning/` mit Persistenz über `updatePlanningTypeSettings` — aber **keine** `page.tsx`-Einbindung gefunden (Redirect von `dashboard/settings/planning` geht direkt zum **Coming-Soon**-Modul). |

**Audit-Befund:** Die **informationsarchitektonische** Zielrichtung des JSON (Stunden **nicht** im Tagesdialog, sondern in **eingeschränkten** Typ-Einstellungen) ist **sachlich richtig**; der **konkrete Anker in der laufenden App** ist **noch nicht produktiv**. **P1/P2** muss **entweder** die Modul-Seite (`settings/modules/planning/calendar`) **befüllen** **oder** Navigation konsolidieren und die bestehende Client-Logik **dorthin verschieben** + **`default_hours`** ergänzen.

---

## 6. Berechtigungen (JSON vs. Repo)

- JSON nennt u. a. `tenant_admin`, `plus_admin`, `office_management_…`.
- Kalender-Schreiblogik nutzt u. a. **`admin`**, **`office`**, **`project_lead`**, **`site_manager`** (`getCalendarPermissionContext`, RLS `has_tenant_role`).

**Empfehlung für P1-JSON:** Rollen **explizit auf bestehende DB-/App-Rollen abbilden** (keine neuen Rollennamen ohne Migration). **Konfiguration Standardstunden** = gleiche oder **strengere** Stufe wie bestehende Planning-Module-Administration.

---

## 7. Neuer Systemtyp „Serviceeinsatz“

- JSON: Code/Label **Serviceeinsatz**, normaler **tagbasierter** Systemtyp, **kein** Kunden-/Job-Submodul.
- Umsetzung: idempotenter **`INSERT` in `system_planning_types`** (neuer `code`, z. B. `SERVICE_DEPLOYMENT` oder `SERVICE_ASSIGNMENT` für stabile Keys + **i18n-Label** „Serviceeinsatz“), plus **Tenant-Seed** in `tenant_planning_type_settings` für alle Mandanten (analog bestehenden Seeds).
- **`allows_project`:** Produktentscheid (typisch **true**, wenn Einsatz projektgebunden sein soll).

---

## 8. Explizite Ablehnungen (JSON) — Folgen

- **Kein** `planning_entry_segments` in dieser Phase — **reduziert** Migrations- und UI-Komplexität.
- **Konsequenz:** Mehrere wirtschaftlich getrennte Ereignisse am **selben** Tag für **dieselbe** Person sind **nicht** abbildbar — mit den **binding_product_decisions** des JSON **abgegolten**.

---

## 9. Implementierungsphasen — Audit-Kommentar

| Phase | Audit-Anmerkung |
|-------|------------------|
| **P1** | Migrationen: Spalten + ggf. View `tenant_planning_types_resolved` erweitern um `default_hours`; RLS/Trigger für `cost_center_id` tenant-safe; Systemtyp seed. |
| **P2** | **Kritisch:** produktive Settings-UI statt Coming-Soon; Kalender-CC-Auswahl; Hinweise bei fehlenden Stunden-Defaults. |
| **P3** | Operativ AP/FEPR `project_id` — passt zu FPCF1-Follow-up; **außerhalb** Payroll. |
| **P4** | Neue Forecast-Schicht — strikt **getrennt** von PCAF2-`planning_day_cell`-Semantik (JSON). |
| **P5** | Reporting — klare Kennzeichnung Alt vs. Neu. |

---

## 10. Abschlussurteil (Audit → Entscheidung)

- Die **Variant-A-Architektur** aus dem JSON ist **konsistent** mit **PLCA1**, **PFXA1** (Stunden nur mit persistierter Regel) und den **strict_rules**.
- **Repo-Lücke:** **Typ-/Stunden-Settings-UI** am genannten Ort ist **noch nicht** die kanonische Oberfläche; **P2** muss das **schließen**.
- **Technische Ergänzung:** **`default_hours` für Custom-Typen** explizit im P1-JSON klären.

**Nächster Schritt (laut JSON):** Nach Freigabe **P1-Foundation-Implementierungs-JSON** (Migration + Verträge + Seed Serviceeinsatz).

---

## 11. Verifikation (JSON `cursor_instructions`)

- **decision_json_only** / **do_not_implement_yet:** eingehalten — nur Dokumentation.  
- **Kein** Lint/Build (kein Code).
