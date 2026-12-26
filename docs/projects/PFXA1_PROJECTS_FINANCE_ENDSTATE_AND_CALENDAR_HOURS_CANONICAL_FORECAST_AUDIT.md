# PFXA1 — Projects × Finance Endstate & Kalender→Stunden (kanonischer Forecast-Audit)

**Audit-ID:** PFXA1  
**Modus:** `audit_first` — **keine Implementierung** in diesem Block.  
**Repo-Stand:** Easy_ERP (geprüfte Pfade: `src/app/.../projects/**`, `src/app/.../planning/calendar/**`, `src/app/.../finance/**`, `src/lib/projects/project-cost-forecast-*`, `src/lib/finance/*project*`, `supabase/migrations/*planning*`, Doku PC*, FPCF1, PCFS1).

---

## 1. Pflicht-Zusammenfassung (mandatory summary points)

### 1.1 Projects × Finance — bereits weitgehend abgeschlossen (einfrierbar für den Zyklus)

| Bereich | Status | Kanonische Quelle / Grenze |
|---------|--------|----------------------------|
| **Projekt-Forecast-Anker** | **Stabil** (PCFF1 + PCFS1) | `/dashboard/projects/[projectId]/commercials/budget-forecast` — lesend, mehrschichtig dokumentiert. |
| **Plan-/Szenario-Basis** | **Kanonisch** | FPBF1 + FBSL1 (`finance_plan_budget_lines`), PCFC1 = Summe Planzeilen je Projekt/Szenario. |
| **Kalender-Eingabe-Sichtbarkeit** | **Kanonisch (read)** | PCCI1: `planning_entries` je `project_id` + Datumsfenster; Typ/Employee/Notiz; **keine** Stunden. |
| **Zuweisungsbasierte Monetarisierung** | **Kanonisch (definiert)** | PCAF2: **eine Zeile = ein Kalendertag** (`quantity_unit: planning_day_cell`, `quantity_per_cell: 1`) × **Tagessatz** (PCAR1/PCRF1), optional FPBF1-Blended-Fallback. |
| **Tarif-/Mapping-Schicht** | **Kanonisch** | `project_cost_forecast_assignment_rate_mappings` (PCAR1), ohne Payroll/AP-Ist als Tarifquelle. |
| **Projects → Finance Review** | **Read-only, bewusst getrennt** | `ProjectFinanceReviewLinksCard` (FROAD1): Plan/Budget, BvA, Ist-Familien-Vergleich mit `projectId` — **keine** zweite Ausführungswahrheit in Projects. |
| **Finance → Projekt-Allokation (Ist)** | **Schema + Filter kanonisch** | FPCF1: `project_id` auf AP/FEPR-Zeilen; BvA/Vergleich filtert **explizit**, keine Heuristik-Imputation. |
| **Rechnungs-/Boundary-Kontext** | **UI/Read** | Invoice-Projektachse, Boundary-Karten — im Sinne von Review/Freigabe, nicht Forecast-Engine. |

**Fazit „einfrierbar“:** Der **aktuelle** vereinbarte Endausbau für **Review + Forecast-Foundation + tageszellenbasierte** Zuweisungskosten ist **implementiert und semantisch benannt**. Darüber hinausgehende Ziele sind **kein** „noch etwas vom Gleichen“, sondern **neue kanonische Schichten** (s. Lücken).

### 1.2 Projects × Finance — offene Endstate-Lücken (gewollt vs. noch zu definieren)

| Lücke | Für „Endstate“ relevant? | Begründung |
|-------|---------------------------|------------|
| **Echte Stunden als Forecast-Menge** | **Ja, offen** | Kalender speichert **keine** Stunden; PCAF2 ist **explizit** tagbasiert. Ohne neue Wahrheit keine ehrliche Stundenprognose. |
| **Kostenstelle pro Planungszeile** | **Offen / deferred** | `planning_entries` hat **kein** `cost_center_id`; PCCI1/PCAF2 dokumentieren CC nur aus FPBF1-Kontext. |
| **Ist-Kosten aus Payroll/Zahlungsläufen in Projects-Forecast** | **Bewusst out of scope** | Doku und Code schließen Payroll/AP-Ist von Tarif/Mengenpfad aus. |
| **AP/FEPR `project_id` Befüllung in UI/Workflows** | **Operativ, nicht architektonisch** | FPCF1-Schema ist da; ohne Daten bleiben projektgefilterte Ist-Summen **null** — ehrlich, aber Produktlücke in **Erfassung**. |
| **Einheitliche „eine Managementzahl“ Netto Projekt** | **Nicht Ziel** | Entspricht FRAA2-Ausschluss; kein geforderter Endstate. |

### 1.3 Kalender / Planung — aktuelle Wahrheit und Stundenfähigkeit

| Frage | Antwort (evidence-basiert) |
|-------|----------------------------|
| Was speichert ein Kalendereintrag? | `planning_entries`: `work_date`, `employee_id`, `type_kind` + `system_type_id` **oder** `custom_type_id`, optional `project_id`, `note`, optional `location_id`. **Unique** `(tenant_id, work_date, employee_id)` → **höchstens eine Zelle pro Mitarbeitertag**. |
| Gibt es ein kanonisches Stundenfeld? | **Nein** in `planning_entries` und in den PCCI1-Selects (`project-cost-forecast-input-read-model.ts`). |
| Was konsumiert der Forecast heute? | **Tag-Zellen** (Anzahl = Zuweisungszeilen) + **Tagessätze** (Minor/Tag) bzw. Blended-Fallback — siehe `PCAF2` (`quantity_unit: planning_day_cell`). |
| Produziert die UI Stunden? | `EntryDialog` erfasst **Datum, Systemtyp, Projekt, Notiz** — **keine** Stundeneingabe. |

**Klare Antwort auf die Stundenfrage:** Das aktuelle Modell liefert **Tag-/Zuweisungssignale**, **keine** kanonischen **Arbeitsstunden** pro Eintrag. Ein stilles „1 Tag = 8 h“ wäre **keine** kanonische Wahrheit, sondern **Heuristik** (verboten laut PFXA1-Regeln, sofern nicht **explizit** als konfigurierbare, besitzende Variable modelliert).

### 1.4 Fehlende Variablen / Struktur für „echte Stunden“

Mindestens **eine** der folgenden **expliziten** Erweiterungen ist nötig (nicht unterstellt, sondern Produktentscheid):

| Option | Beschreibung | Eigentümer-Ebene (Klassifikation) |
|--------|--------------|-----------------------------------|
| **A — Stunden pro Eintrag** | Z. B. `planning_entries.planned_hours numeric` (nullable mit klarer Semantik: nur für typen, die Mengen erlauben). | **Zelle** = Wahrheit pro Tag/Mitarbeiter; Default-Regeln müssten **Tenant** oder **Planning-Typ** definieren. |
| **B — Standardstunden pro System-Planungstyp** | Z. B. in `tenant_planning_type_settings` oder neuer Tabelle: `default_hours_per_assignment_day`. | **Tenant × system_planning_type** (oder globaler Tenant-Default mit Override). |
| **C — Mitarbeiter-/Vertragsmodell** | Nutzung von **bereits existierenden** HR-Feldern (`weekly_hours` o. Ä. in späteren Migrationen) **nur dann**, wenn zusätzlich ein **kanonisches Arbeitstage-/Kalendermuster** (z. B. erwartete Arbeitstage pro Woche oder explizite **Stunden-pro-Arbeitstag** auf Vertragsebene) als **gespeicherte, nicht abgeleitete** Größe geführt wird. | **Employee / Vertrag** (+ ggf. **Tenant-Default**). **Allein** `weekly_hours ÷ 5` ohne gespeichertes Muster = **Heuristik** → **nicht** als kanonischer Forecast-Input ohne Audit-Zustimmung. |
| **D — Parallele Buchungsart** | Stunden außerhalb der Kalenderzelle (eigene Tabelle „hour bookings“) mit eigener Kanonik. | **Separater Truth-Pfad**; Kalender bleibt Abwesenheits-/Zuweisungsgitter, Stunden **andere** Entität. |

**Empfohlene kanonische Zielrichtung für Stunden-Forecast-Inputs (Architektur, nicht Implementierung):**  
**Primär Option A oder B** — also **gespeicherte Stunden** entweder **pro Eintrag** oder **pro Planungstyp (tenant-konfiguriert)** mit dokumentierter Fallback-Kette. **Option C** nur, wenn das HR-Modell **explizite** „Stunden pro geplanter Arbeitseinheit“ oder **verbindliches** Arbeitstagsmodell ausweist, das **nicht** still aus dem Kalender geraten wird. **Option D**, wenn Produkt **zwei** Planungswelten (Zuweisung vs. Aufwand) bewusst trennen will.

### 1.5 Empfohlene Implementierungssequenz (Phasen)

| Phase | Inhalt | Abhängigkeit |
|-------|--------|----------------|
| **P0 — Entscheid** | Produkt wählt **eine** kanonische Stunden-Quelle (A/B/C/D) und **Eigentümerregeln** (wer darf Defaults setzen, was passiert bei `NULL`). | Kein Code ohne diese Entscheidung (UI-Regel aus JSON). |
| **P1 — Struktur** | Migration + RLS: neue Spalte(n) oder Settings-Tabelle; **keine** Forecast-Mathe in derselben PR ohne Datenvertrag. | P0 |
| **P2 — Planungs-UI** | Erfassung/Anzeige der Stunden (oder Sichtbarkeit der Defaults) im Kalender bzw. Typ-Settings — **transparent**. | P1 |
| **P3 — Forecast-Mathe** | Neue Formel-Schicht (z. B. PCAF3): `quantity` in **Stunden** × **Stundensatz** *oder* explizite Umrechnung **nur** über gespeicherte Regeln; **getrennte** Kennzeichnung von `planning_day_cell` vs. `planned_hours`. | P1, P2 |
| **P4 — UI/Reporting** | Budget-Forecast-Seite: neue Sektionen, Coverage, Grenzen — analog PCFS1-Stil. | P3 |

### 1.6 Stop-Risiken — was **nicht** getan werden darf

- **Keine** Multiplikation „Tagessatz × implizite 8 h“ ohne **gespeicherte** und **benannte** Stundenregel.  
- **Keine** Überladung der Semantik „eine Zelle = ein Tag“ zu „= 8 Arbeitsstunden“, nur um Charts zu füllen.  
- **Keine** stillschweigende Nutzung von Payroll-/Lohn-Ist als Forecast-Eingabe ohne separates Produkt-JSON und Kanonik.  
- **Keine** Vermischung von **Finance-Ausführungswahrheit** mit **Projects-Review** — bestehende Grenze beibehalten.

---

## 2. Antworten auf die Primärfragen (JSON)

| Frage | Kurzantwort |
|-------|-------------|
| Exakter gewünschter Endstate jenseits des Review/Read-Scope? | **Optional nächster Endstate:** kanonische **Stundenmengen** für Forecast **oder** CC-pro-Zeile **oder** vollständige Ist-Erfassung für `project_id` auf AP/FEPR — jeweils **eigenes** Zielbild, nicht „alles auf einmal“. |
| Was ist für diesen Zyklus „komplett genug“? | **Forecast-Stack** (PCFC1 + PCCI1 + PCAR1 + PCAF2 + PCFS1) + **Finance-Review-Links** + **FPCF1-Projekt-Ist-Filter** — **einfrierbar**, solange **kein** Stunden-Mandat. |
| Kanonischer Pfad für projektbezogene Finance-Sicht? | **Plan/Ist:** Finance-Routen mit `projectId`; **Projektseite:** Read + Links; **Zuweisung:** `planning_entries`; **Monetarisierung Zuweisung:** PCAF2 (Tage × Tagessatz). |
| Kann die Kalenderstruktur „echte Stunden“ ehrlich liefern? | **Nein, derzeit nicht** — nur Tageszuweisung; Stunden **nur nach** struktureller Erweiterung oder explizitem Default-Modell (s. §1.4). |
| Fehlende Variablen? | **Stunden pro Planungsereignis** und/oder **tenant-/typgebundene Standardstunden** und/oder **verbindliches** Stunden-/Arbeitstagsmodell an Employee — siehe Tabelle. |
| Global 8 h/Tag, pro Typ, pro MA, pro Projekt? | **Muss explizit entschieden** werden; Audit empfiehlt **nicht** globale 8 h als stillen Default; bevorzugt **Tenant + Planning-Typ** oder **pro Eintrag**. |
| Kleinster architektursicherer Weg? | **Additive** Schema-Erweiterung + **getrennte** Forecast-Formel-Kennung (`quantity_unit`), **kein** Brücken-Hack in PCAF2 ohne Migration. |
| Reihenfolge? | **P0→P1→P2→P3→P4** wie oben. |

---

## 3. Referenzen (Repo)

- Kalenderkern: `supabase/migrations/20260113144530_planning_calendar_core.sql`, Phase-A-Spalten `20260115133000_phase_a_planning_entries_move_to_option_a.sql`  
- Forecast-Input: `src/lib/projects/project-cost-forecast-input-read-model.ts`  
- Forecast-Berechnung Plan: `src/lib/projects/project-cost-forecast-calculation.ts`  
- Forecast-Berechnung Zuweisung: `src/lib/projects/project-cost-forecast-assignment-based-forecast-calculation.ts`  
- Doku: `docs/projects/PCCI1_*`, `PCAF2_*`, `PCFF1_*`, `PCFS1_*`, `docs/finance/FPCF1_*`  
- Planning UI: `src/app/(main)/dashboard/planning/calendar/EntryDialog.tsx`

---

## 4. Verifikation (PFXA1-JSON)

- Unterscheidung **Istzustand** vs. **Ziel-Endstate:** ja (§1.1–1.2).  
- Stunden **aktuell nicht kanonisch:** ja (§1.3).  
- Phasierte Implementierung: ja (§1.5).  
- Fehlende Variablen **benannt**, nicht still angenommen: ja (§1.4).  
- **Kein Code** in diesem Block — **kein** Lint/Build erforderlich.

---

## 5. Follow-up

Nächste Implementierungs-JSONs **in Reihenfolge P0→P1…**, beginnend mit **struktureller** Grundlage, wenn Stunden-Forecast **Produktziel** wird.
