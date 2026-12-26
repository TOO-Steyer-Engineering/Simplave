# Finance + Projects — Kill-List Hochpriorität: Closure-Hauptdokument (KLC-04-01)

**Quelle:** `finance_projects_closure_04_of_13_kill_list_high_priority_cleanup.json` (Deliverable KLC-04-01).  
**Implementationsmodus:** `no_unapproved_productive_changes`.  
**Pflichtquellen (JSON `must_use_sources`):** `FINANCE_PROJECTS_MASTER_KILL_LIST.md`, `FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md`, `FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_GAPS_AND_FIXLIST.md`, `FINANCE_PROJECTS_MASTER_GAPS_AND_NEXT_STEPS.md`.

---

## 1. Executive Summary

Die hochprioritären Kill-List-Punkte aus den genannten Audits sind **vollständig klassifiziert** (keine unklassifizierten Einträge mehr auf dieser Ebene). Es gibt **einen eindeutigen technischen Sofortkandidaten** (`page 2.tsx` unter Abnahmen) mit Entscheidung **`delete_now`**, der **nur nach expliziter Freigabe** per PR aus dem Repo entfernt werden darf. Placeholder (**Abnahmen**), dünne/irreführende Surfaces (**Finance Partners**) und fehlende Export-**UI-Einstiege** (Invoice/Customers) bleiben **aktive Done-Claim-Verzerrer**, bis Produkt/IA und genehmigte Code-Änderungen nachziehen. Querschnittsthemen (**RLS-Gesamtnachweis**, **Steering-Delivery-Betrieb**, **Smoke-Ausführung Reports/Exports**, **Push-Stub**) sind in diesem Block **nur mit `defer_with_label`** und klarer Ziel-Spur markiert — konsistent mit `depends_on` und ohne neue „Kill-List-Wahrheit“ zu erfinden.

Verknüpfte Artefakte: **Matrix** `FINANCE_PROJECTS_KILL_LIST_HIGH_PRIORITY_DECISION_MATRIX.md` (KLC-04-02), **Registry** `src/lib/finance/finance-projects-kill-list-high-priority-scope.ts` (KLC-04-03), **Aktionsplan** `FINANCE_PROJECTS_KILL_LIST_HIGH_PRIORITY_ACTION_PLAN.md` (KLC-04-04).

---

## 2. Bewertungslogik und Entscheidungsregeln

- Jeder erfasste Punkt erhält genau eine Entscheidung aus: `delete_now` | `merge_now` | `repair_now` | `defer_with_label` | `needs_product_decision` (JSON `decision_vocab`).
- Problemtypen nur aus JSON `problem_type_vocab`.
- **Keine stillen Löschungen/Refactors** ohne Nachweis und ohne dokumentierte Entscheidung (JSON `hard_rules`).
- **Technisch vs. Produkt:** Rein technisch bereinigbar und ohne offene Produktfrage → `delete_now` / `repair_now` mit `needs_code_change`; bei Scope-/IA-Abhängigkeit zusätzlich `needs_product_decision` in der Matrix.
- **Kein neues Feature:** Block 04 klassifiziert und plant; Umsetzung erfolgt in genehmigten PRs oder Folge-Closures **05**, **06**, **09** usw.

---

## 3. Konsolidierte Hochprioritäts-Kill-List

Abgedeckt durch JSON `must_cover_items` und Ultra-Hochpriorität:

| # | Kurzbeschreibung | Entscheidung (Kurz) |
|---|------------------|---------------------|
| A | `abnahmen/page 2.tsx` | `delete_now` |
| B | `abnahmen/page.tsx` (Coming-Soon) | `needs_product_decision` → Closure **05** |
| C | `finance/partners/page.tsx` | `needs_product_decision` → Closure **09** |
| D | Invoice-Export UI-Einstieg | `repair_now` |
| E | Customer-Export UI-Einstieg | `repair_now` |
| F | RLS-/Policy-Gesamtnachweis | `defer_with_label` → Closure **01**-Fortsetzung |
| G | Steering-Delivery Betrieb | `defer_with_label` → Closure **02** |
| H | Reports/Exports Smoke-Ausführung | `defer_with_label` → Closure **03** |
| I | Push Steering Stub | `defer_with_label` → A12c-Doku |
| J | Forecast/Ist Parallelität | `needs_product_decision` → Closure **06** |

---

## 4. Decision-Matrix

Vollständige Tabelle mit allen JSON-Pflichtspalten: siehe **`docs/finance/FINANCE_PROJECTS_KILL_LIST_HIGH_PRIORITY_DECISION_MATRIX.md`**.

---

## 5. Sofort schließbare Punkte

Im Sinne von JSON `hard_rules` („technisch leicht … keine Produktfrage“) und gleichzeitig `implementation_mode`:

- **Entscheidungs- und Klassifikationsabschluss in Block 04:** alle Zeilen der Matrix + Registry — **ohne** zusätzliche Repo-Änderung abgeschlossen.
- **Technisch sofort schließbar nach Freigabe:** Entfernen von `page 2.tsx` (ein Datei-Delete-PR ohne Logikänderung an der kanonischen Route).

---

## 6. Punkte für Produktentscheidung oder Folgeblock

- **Closure 05:** Abnahmen-Inhalt und Workflow (Placeholder → echte Oberfläche).
- **Closure 06:** Forecast vs. Ist / KPI-Wahrheit.
- **Closure 09:** Finance Partners (Stub vs. Hub vs. klar gekennzeichnete Dünne).
- **RLS-/Steering-/Smoke/Push:** nur **defer** in diesem Block; Umsetzung in den benannten Tracks.

---

## 7. Auswirkung auf die bisherigen Audits

- Es werden **keine** Audit-Befunde widerrufen oder neu erfunden; Block 04 **konsolidiert** Ultra-/Master-/Smoke-/Gaps-Dokumente in **eine** Entscheidungsmatrix und **eine** typisierte Registry.
- Abhängigkeiten **01–03** bleiben Grundlage; offene Punkte (z. B. Smoke-**Ausführung**, fehlende UI-Links) bleiben **explizit** in den Listen unten und in der Matrix sichtbar.

---

## 8. Ehrliches Abschlussurteil für die Hochprioritäts-Bereinigung

- **Entscheidungsseite:** Die Hochprioritäts-Kill-List ist für Block 04 **entscheidungsseitig geschlossen** (jeder Punkt klassifiziert, kein `merge_now`-Fall nötig; Duplikat = `delete_now`).
- **Repo-Realität:** Solange `page 2.tsx` existiert und Export-UI sowie Placeholder/Stub nicht adressiert sind, ist der **Done-Claim** für die betroffenen Oberflächen **weiterhin nicht ehrlich** — das ist bewusst in den Listen **`kill_list_items_still_excluded_from_done_claim`** festgehalten.

---

## Deep-Checks (JSON `deep_checks`)

1. **`page 2.tsx`:** Verglichen mit `page.tsx` — gleiche Coming-Soon-Kernfläche; `page 2.tsx` ist **kein** Next-Segment-Dateiname für eine Route. **Fazit:** Duplikat/Orphan; **sofortige Bereinigung** = Datei löschen, **fachlich/technisch risikoarm**, Umsetzung nur **nach Freigabe** (Modus `no_unapproved_productive_changes`).
2. **Abnahmen-Pfad:** Keine substanzielle Vorarbeit über Placeholder hinaus. **Fazit:** Inhalt für **Punkt 05**; nichts Technisches „Wertvolles“ in der Page, das ein Merge rechtfertigen würde.
3. **`finance/partners/page.tsx`:** Dünne/stub-artige Oberfläche ohne belastbare Funktion laut Audit-Kontext. **Fazit:** **Produktentscheid** nötig, kein blindes technisches Löschen ohne Scope.
4. **Technisch vs. Produkt:** Matrix und Registry trennen `repair_now`/`delete_now` (technisch klar) von `needs_product_decision` (Abnahmen, Partners, Forecast).
5. **Done-Claim-Verzerrer wenn unverändert:** Alle Zeilen mit `placeholder_surface`, `thin_surface`, `missing_entry_point`, `coverage_gap_with_cleanup_impact`, `irrefuehrender_stub` und das existierende Duplikat **solange Datei im Repo**.

---

## `final_decision_requirements.must_answer`

1. **Welche Hochprioritäts-Kill-List-Punkte können sofort geschlossen oder bereinigt werden?**  
   **Antwort:** Vollständig **entscheidungsseitig** alle; **technisch im Repo sofort** nur der Remove von `page 2.tsx` nach Freigabe; **defer**-Zeilen sind im Block 04 als Klassifikation abgeschlossen, fachlich/operativ aber nicht „kill-erledigt“.

2. **Welche Punkte müssen an Punkt 05 oder 06 übergeben werden?**  
   **Antwort:** **05:** Abnahmen (`page.tsx`). **06:** parallele Forecast-/Ist-Bausteine (KPI-Wahrheit). **Zusätzlich (nicht 05/06, aber Overview):** Partners → **09**.

3. **Welche Punkte müssen explizit aus dem Done-Claim entfernt bleiben, bis sie repariert sind?**  
   **Antwort:** Siehe Liste **`kill_list_items_still_excluded_from_done_claim`** unten.

4. **Ist die Hochprioritäts-Kill-List nach diesem Block entscheidungsseitig geschlossen?**  
   **Antwort:** **Ja** — im Sinne von JSON: keine unklassifizierten Hochprioritäts-Punkte mehr; vgl. **`expected_outcomes`**.

---

## `final_decision_requirements.must_include_lists`

### `kill_list_items_closeable_now`

- Klassifikation und Label-Zuweisung für alle **defer_with_label**-Zeilen (RLS-Fortsetzung, Steering-Betrieb, Smoke-Ausführung, Push-Doku) — **Abschluss in Block 04** als Dokumentations-/Planungsartefakt ohne weiteren Code in diesem Block.

### `kill_list_items_needing_code_cleanup`

- Entfernen: `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx` (`delete_now`).
- UI-Einstiege: Invoice-Export, Customer-Export (`repair_now`, nach IA/Freigabe).

### `kill_list_items_needing_product_decision`

- `src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx` (Closure **05**).
- `src/app/(main)/dashboard/finance/partners/page.tsx` (Closure **09**).
- Forecast-/Ist-/KPI-Zielbild — parallele Bausteine (Closure **06**).
- Export-UI — **Platzierung/IA** für Links (gemeinsam mit `repair_now`-PRs).

### `kill_list_items_still_excluded_from_done_claim`

- Solange im Repo: Duplikat-Datei `page 2.tsx`.
- Solange Placeholder: Abnahmen-`page.tsx`.
- Solange Stub/dünn ohne klare Produktlinie: `finance/partners/page.tsx`.
- Solange ohne verifizierbare UI-Einstiege: Invoice-/Customer-CSV-Export-Oberfläche aus Nutzersicht.
- Solange nicht vollständig nachgewiesen: RLS-Gesamtnachweis, Steering-Betriebsnachweis, ausgeführter Reports/Exports-Smoke-Katalog.
- Solange Push als Stub gilt: entsprechende „live“-Behauptungen.
- Solange keine Single-KPI-Wahrheit: parallele Forecast-/Ist-UI.
