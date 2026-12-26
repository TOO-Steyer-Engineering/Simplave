# Finance + Projects — Forecast vs. Actual: Implementation Bridge (FVA-06-04)

**Quelle:** `finance_projects_closure_06_of_13_forecast_vs_actual_target_model.json` (Deliverable FVA-06-04).  
**Modus:** `decide_now_prepare_execution_next` / `allowed_productive_changes_in_this_block: false` — dieser Text ist die **Brücke** zum **nächsten** Repo-Umsetzungsblock.

## Nächster Repo-Block (empfohlene Reihenfolge)

1. **IA-/Klarstellungs-Umsetzung auf `commercials/page.tsx` und den drei oberen Karten** (keine Datenfusion): kurze Einordnung über der Kartengruppe oder Abschnittsüberschriften, die **zwei Kernstränge** benennen: **(A)** monetärer Plan vs. Rechnungsumsatz-Ist (BvA/FBAS1), **(B)** Stunden-/Zuordnungs-Forecast inkl. Monetarisierung (PLCA1/PCAF). Verweis, dass FPTRM1 **Rechnungslisten/Freigaben** zeigt, nicht „Forecast vs. Actual“ in einem Satz.
2. **`ProjectFinanceTrackingOverview`**: visuelle/semantische Trennung zwischen Rechnungs-Kernblock und dem **Stunden-Monetär-Spiegel** (bereits `partial_unify` in der Matrix — nur UI/Copy, keine neue Kennzahl).
3. **Links prüfen:** `ProjectBudgetVsActualCard` → Finance-BvA mit Projekt-/Monats-/Szenario-Parametern; `ProjectHoursForecastCommercialsCard` → `commercials/budget-forecast` — in Smoke oder Kurztest verifizieren (optional im Block nach 06).
4. **Nicht** im nächsten Block ohne neues Fach-Spec: numerische Zusammenführung von BvA-Ist mit PCAF-Monetarisierung oder mit FPTRM1-Summen zu **einer** „Forecast-vs.-Ist“-KPI.

## Typ des nächsten Blocks (Deep-Check-Antwort)

- **Primär:** **Klarstellungs-/IA-Block** auf bestehenden Surfaces.  
- **Sekundär:** ggf. **Smoke/Navigations-Verifikation** (kein Datenzusammenführungs-Block).  
- **Kein** Pflicht-Konsolidierungs-UI-Block, der Kennzahlen verschmilzt, solange kein separates Modus-/Mapping-Spec existiert (siehe `budget-vs-actual-service.ts` und FBAX2/FCMB1-Dokus).

## Scope-Grenze des Folgeblocks

- Keine neue **Migration** aus dieser Brücke heraus ableiten.
- Keine Änderung an FBAS1-Ist-Familien-Trennung ohne Finance-Architektur-Review.
