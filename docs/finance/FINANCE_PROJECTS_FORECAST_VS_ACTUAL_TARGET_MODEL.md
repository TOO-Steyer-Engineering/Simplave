# Finance + Projects — Forecast vs. Actual: Zielmodell (FVA-06-01)

**Quelle:** `finance_projects_closure_06_of_13_forecast_vs_actual_target_model.json` (Deliverable FVA-06-01).  
**Abhängigkeiten:** Closures 01–05 laut JSON `depends_on` als erledigt bzw. umgesetzt vorausgesetzt.  
**Registry:** `src/lib/finance/finance-projects-forecast-vs-actual-target-model-scope.ts` (Konstante `FINANCE_PROJECTS_FORECAST_VS_ACTUAL_TARGET_DEFINITION`).

---

## 1. Executive Summary

Im Repo existieren **mehrere belastbare, aber fachlich verschiedene Aussagestränge** rund um Plan, Forecast, Ist und Rechnungen im Projekt-Commercials-Kontext. Es gibt **keine** technische oder fachliche Grundlage, daraus **eine einzige verschmolzene „Forecast-vs.-Ist“-Kernzahl** abzuleiten, ohne Datenpfade zu verfälschen.  
**Zielbildentscheidung:** Easy_ERP folgt einer **bewusst getrennten, sauber benannten Mehr-Baustein-Logik**: zwei **kanonische Kernantworten** auf **zwei verschiedene Fragen** — (1) **monetärer Plan vs. Rechnungsumsatz-Ist** (FPBF + FBAS1 über `ProjectBudgetVsActualCard` und Finance-BvA), (2) **Stunden-/Zuordnungs-Forecast** inkl. optionaler **Monetarisierung der Planzuordnung** (PLCA1/PCAF über `ProjectHoursForecastCommercialsCard` und `commercials/budget-forecast`). **FPTRM1** bleibt die **kanonische Rechnungs- und Freigaben-Sicht**, beantwortet aber **nicht** dieselbe aggregierte Plan-vs.-Ist-Frage wie die BvA-Karte.

---

## 2. Problemabgrenzung

- **Ist-Zustand:** Mehrere Bausteine teilen Projektkontext und teilweise Datenachsen (z. B. Rechnungen in FPTRM1 und in FBAS1-Ist), sind aber in **Code und Doku** nicht als **eine** Nutzer-„Wahrheit“ für Forecast-vs.-Ist formuliert.
- **Risiko:** Nutzer lesen die Commercials-Seite als **eine** integrierte KPI-Fläche und vergleichen **Zahlen, die unterschiedliche Definitionen** haben (z. B. Rechnungsumsatz-Ist vs. monetarisierte Planstunden vs. Listen-Summen).
- **Ziel laut JSON:** Klärung, was **getrennt** bleiben darf, was **Kernansicht** ist, was **Unterbau** ist — **ohne** erfundene Datenwahrheit und **ohne** Code in diesem Block.

---

## 3. Bestehende Forecast-vs.-Ist-Bausteine

Analyse gemäß JSON `must_analyze_existing_building_blocks` (Evidence in Matrix + Registry):

| Baustein | Kurzinhalt |
|----------|------------|
| **ProjectBudgetVsActualCard** | FBAS1: Plan (FPBF-Szenario) vs. **Rechnungsumsatz-Ist** (definierte Statusfamilie), Link Finance-BvA. |
| **ProjectHoursForecastCommercialsCard** | PLCA1 P5/P6: aufgelöste **Planstunden** aus Zuordnungen, Zellenmetriken, optional **Monetarisierung** (anderes „Ist“-Konzept: Tarife/FX auf Zellen, nicht Rechnungsbuch). |
| **project-hours-forecast-commercials-read-model.ts** | Liefert Snapshot; P4-Summary-Mismatch bremst Monetarisierung. |
| **project-finance-read-model.ts (FPTRM1)** | Projekt-Rechnungen + KPIs + Freigaben — **operativ**, nicht Plan-vs.-Forecast. |
| **Commercials `page.tsx`** | Stellt Karten **nebeneinander**; keine erklärende Meta-Ebene in der aktuellen Fassung. |
| **budget-forecast `page.tsx`** | Tiefer **Kosten-/Stunden-Forecast**-Arbeitsraum (PCAF, PCAR1, …). |
| **ProjectPlanBudgetFoundationCard** | Read-only **Plan-Summen** aus Finance (FPBF1). |
| **budget-vs-actual-service** | Kanonische **getrennte Ist-Familien** für BvA (Kommentar: keine Vermischung ohne Modus). |
| **ProjectFinanceTrackingOverview** | Kombiniert Rechnungsdarstellung mit optionalem **Stunden-Monetär**-Block aus dem gleichen Snapshot — **Nebeneinander**, keine fusionierte KPI. |

---

## 4. Decision-Matrix

Vollständige Tabelle: **`docs/finance/FINANCE_PROJECTS_FORECAST_VS_ACTUAL_DECISION_MATRIX.md`**.

---

## 5. Zielbildentscheidung

1. **Keine zentrale Single-KPI** für „Forecast vs. Actual“ über alle Dimensionen hinweg.  
2. **Zwei kanonische Kernstränge** (jeweils `canonical_core_view` in der Matrix), benannt in `FINANCE_PROJECTS_FORECAST_VS_ACTUAL_TARGET_DEFINITION` (Registry).  
3. **FPTRM1** und übrige Karten: **supporting_view** oder **`keep_split`** auf Seitenebene — fachlich korrekt parallel.  
4. **HR-/Zeiterfassungs-Ist-Stunden** sind **nicht** Bestandteil der Commercials-Forecast-Kernlogik in diesem Zielbild (`not_a_core_truth` für die FVA-Fragestellung, sofern nicht explizit angebunden — siehe Matrix-Letztzeile).

---

## 6. Offizielle Produktaussage für diesen Bereich

**Darf das Produkt sagen?**

- Auf Projektebene unter Commercials gibt es eine **klar definierte** Darstellung **„Plan (Budget) vs. gebuchter Umsatz aus Ausgangsrechnungen“** über die Budget-vs.-Actual-Karte und die Finance-BvA-Tiefe (modusabhängig, nicht mit anderen Ist-Familien vermischt).  
- Es gibt eine **parallel gültige** Darstellung des **Stunden- und Zuordnungs-Forecasts** inkl. **optionaler Monetarisierung von Planzuordnungen** — **ohne** Behauptung, diese Zahl sei identisch oder austauschbar mit dem **Rechnungsumsatz-Ist** der BvA-Kette.  
- **Rechnungslisten und Freigaben** (FPTRM1) beschreiben **Forderungs- und Workflow-Realität**, nicht die aggregierte Plan-vs.-Ist-Rollup-Frage.

**Darf das Produkt nicht sagen (ohne weitere Spec)?**

- Dass eine einzelne Zahl auf der Commercials-Übersicht **die** offizielle „Forecast-vs.-Ist“-Wahrheit für **Umsatz, Stunden und Abrechnung** zugleich darstellt.  
- Dass **monetarisierte Planstunden** dasselbe sind wie **Rechnungsumsatz-Ist** oder automatisch daraus ableitbar sind.

---

## 7. Umsetzungsbrücke für den nächsten Repo-Block

Siehe **`docs/finance/FINANCE_PROJECTS_FORECAST_VS_ACTUAL_IMPLEMENTATION_BRIDGE.md`** (FVA-06-04): Reihenfolge **IA zuerst**, dann optional Smoke/Links — **keine** numerische Fusion ohne neues Fach-Spec.

---

## 8. Ehrliches Abschlussurteil dieses Entscheidungsblocks

- Die **Produktentscheidung** „getrennte kanonische Stränge statt einer erzwungenen Einheits-KPI“ ist **getroffen** und an den **tatsächlichen Datenpfaden** im Repo ausgerichtet.  
- **Gelb** in der Integrationsdimension wird erst nach dem **nächsten** Umsetzungsblock (sichtbare Klarstellung auf der UI) vollständig adressierbar; dieser Block **liefert** dafür die **bindende** Zieldefinition und Matrix.  
- **Keine** produktiven Codeänderungen in Block 06 — gemäß JSON.

---

## Deep-Checks (JSON `deep_checks`)

1. **BvA-Karte vs. Forecast-Karte — dieselbe Wahrheit?** **Nein.** BvA-Karte: FPBF-Plan vs. **Rechnungsumsatz-Ist** (FBAS1). Forecast-Karte: **Planzuordnungs-Stunden** und abgeleitete **Monetarisierung** (PCAF/PLCA1) — andere Eingabe- und „Ist“-Semantik.  
2. **Monetarisierte Stunden vs. reale Ist-Stunden (Zeiterfassung)?** Eine **sinnvolle Vereinigung zu einer Kernansicht** ist im aktuellen **Projects-Commercials**-Pfad **nicht** belegt; PCAF-Monetarisierung bezieht sich auf **Planungszuordnungen**, nicht auf gebuchte HR-Ist-Stunden als Single-Stream.  
3. **Welche Sicht ist Leitansicht für Nutzer?** **Zweifach:** für **Umsatz Plan vs. Rechnungs-Ist** → `ProjectBudgetVsActualCard` + Finance-BvA; für **Stunden-/Kosten-Forecast** → `ProjectHoursForecastCommercialsCard` + `budget-forecast`.  
4. **Was darf / darf nicht gesagt werden?** Siehe Abschnitt **6**.  
5. **Nächster Repo-Block-Typ?** **Klarstellungs-/IA-Block** (und optional Navigations-/Smoke-Verifikation), **kein** Datenzusammenführungs-Block ohne neues Spec.

---

## `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Was ist nach diesem Block die offizielle Forecast-vs.-Ist-Zieldefinition in Easy_ERP? | **Zwei kanonische Stränge:** (1) monetärer Plan vs. Rechnungsumsatz-Ist (FBAS1/FPBF), (2) Stunden-/Zuordnungs-Forecast inkl. optionaler Monetarisierung (PLCA1/PCAF). **Keine** Single-KPI über beide. |
| Welche bestehenden Bausteine bleiben getrennt und warum? | BvA-Ist-Familie vs. PCAF-Stunden/Monetär vs. FPTRM1-Rechnungslisten — unterschiedliche Datenquellen und Nutzerfragen (siehe Matrix `rationale`). |
| Welche Bausteine sollen später konsolidiert werden? | **Navigation/IA-Ebene:** klarere Querverweise und Disclaimer (`later_unify` auf **Erklär**-Ebene, nicht automatisch auf Kennzahlenebene). Optional später eigenes Integrations-Spec für **HR-Ist-Stunden** vs. Forecast — **nicht** in diesem Zielbild verpflichtend. |
| Welcher konkrete Umsetzungsblock folgt? | **IA-/Klarstellungs-Block** auf Commercials + ggf. `ProjectFinanceTrackingOverview` (siehe FVA-06-04). |

---

## `final_decision_requirements.must_include_lists`

### `canonical_core_views`

- `ProjectBudgetVsActualCard` — monetärer Plan vs. Rechnungsumsatz-Ist (Projekt-Kurzrollup).  
- `ProjectHoursForecastCommercialsCard` — Stunden-/Zuordnungs-Forecast (+ Monetarisierung).  
- `commercials/budget-forecast/page.tsx` — Detail-Leitfläche Forecast/Kosten.  
- `finance/budget-vs-actual/page.tsx` (+ `budget-vs-actual-service`) — mandantenweite Tiefe monetärer Plan-vs.-Ist.

### `supporting_views`

- `project-hours-forecast-commercials-read-model.ts`  
- `project-finance-read-model.ts` (FPTRM1)  
- `ProjectPlanBudgetFoundationCard`  
- `ProjectFinanceTrackingOverview` (als integrative Oberfläche mit **getrennten** Unterteilen)  
- `commercials/page.tsx` (Container)

### `keep_split_for_now`

- Trennung **FBAS1-Rechnungsumsatz-Ist** vs. **PCAF-Stunden/Monetarisierung** vs. **FPTRM1-Rechnungs-/Freigaben-Detail**.  
- Trennung **Projekt-Kurzrollup** vs. **Finance-BvA-Tiefe** (bewusst verlinkt, nicht verschmolzen).  
- **HR-/TT-Ist-Stunden** nicht implizit in die Commercials-Forecast-Kernlogik eingebunden.

### `implementation_bridge_next_actions`

1. Commercials: **Einleitung / Abschnittslabels** für Strang (A) vs. (B) vs. Rechnungs-Tracking.  
2. `ProjectFinanceTrackingOverview`: **visuelle/semantische** Trennung Rechnungen vs. Stunden-Monetär.  
3. Links/Smoke: Finance-BvA und `budget-forecast` aus den Karten.  
4. **Explizit nicht:** eine neue kombinierte Kennzahl ohne Fach-Spec.
