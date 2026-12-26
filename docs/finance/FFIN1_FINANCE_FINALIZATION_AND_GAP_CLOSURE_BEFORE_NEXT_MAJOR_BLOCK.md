# FFIN1 — Finance Finalization and Gap Closure Before Next Major Block

**Version:** 1.0  
**Modus:** Implementierung (Abschluss-/Kohärenz-Pass, kein neuer Major-Block)  
**Bezug:** `FFIN1_finance_finalization_and_gap_closure_before_next_major_block.json`, `FRAA1_FINANCE_REMAINING_GAPS_AND_MATURITY_AUDIT.md`

---

## 1. Must-fix Lücken (geschlossen)

| Thema | Maßnahme |
|-------|----------|
| **Plan/Budget & Budget-vs-Actual in der Finance-Vertikalnavigation (VTG-08)** | `FinanceSectionTree.tsx`: Routen `plan-budget` und `budget-vs-actual` in `salesPaths` und als erste Einträge unter „Vertrieb“-Baum (`salesItems`) mit `finance.navigation.planBudget` / `finance.navigation.budgetVsActual` — konsistent zur Haupt-Sidebar (`layout.tsx`). |
| **Vendor-Payment-Flächen im Vertikalbaum** | Dieselbe Datei: `vendorPaymentRuns` und `vendorPaymentReporting` in `controlPaths` und in der Control-Liste; Nutzer auf Vendor-Run- bzw. -Reporting-Seiten sehen wieder den Finance-Baum (vorher fiel die VTG-08 weg). |
| **Gegenlink Plan → BvA** | `plan-budget/page.tsx`: Link zu `budget-vs-actual` mit `month` (aktueller Kalendermonat), `scenarioId` und optionalem `projectId` aus der Plan-Seite; Beschriftung `finance.planBudget.linkBudgetVsActual`. |

---

## 2. Nice-to-have (eingeschlossen, begrenzt)

- **Nav-Labels Vendor:** `nav.vendorPaymentRuns` und `nav.vendorPaymentReporting` in allen unterstützten Locales ergänzt (u. a. für Management-Layer-Route-Titel und VTG-08), ohne neue Fachsemantik.
- **Gegenlink Plan → BvA:** ergänzt die bestehende Verknüpfung BvA → Plan (`finance.budgetVsActual.linkPlanBudget`).

---

## 3. Bewusst zurückgestellt (Major-Block / neue Semantik)

| Thema | Grund |
|-------|--------|
| Trend/Outflow-Scope-Lücke außerhalb Vendor-Run-Welt | Erfordert eigenes Alignment/JSON (FRAA1 Rang 2). |
| Operative AR-„Arbeitsliste“ über Mahn-/Collections | Eigener Scope; nicht Teil FFIN1. |
| Projects Cost-Forecast-Tiefenlogik | Keine semantische Erweiterung in FFIN1. |
| Weitere Ist-Quellen für BvA (AP, Cash-Zeitpunkt, …) | Nur nach separatem kanonischem Alignment (FBAS/FPBF-Folgeblöcke). |

---

## 4. Navigation / Routen (ausgerichtet)

- **Haupt-Sidebar:** unverändert (Plan/Budget, BvA, Control inkl. Vendor-Payment-Prefix wie zuvor).
- **Finance-Vertikalbaum:** Plan/Budget und BvA unter dem Finanzkern-Baum im Vertrieb-Block; Vendor Payment Runs und Vendor Payment Reporting unter Control — **gleiche** Ziel-URLs wie in `Routes.finance`.

---

## 5. Wording / Kohärenz

- Neue/angepasste sichtbare Texte nur über i18n: `finance.planBudget.linkBudgetVsActual`, `nav.vendorPaymentRuns`, `nav.vendorPaymentReporting` (de, en, es, fr, it, nl, pl, ru).
- Ausschluss- und Scope-Hinweise auf BvA/Plan-Seiten **nicht** entfernt; Deferred-Semantik bleibt explizit.

---

## 6. Nach FFIN1 noch offen

- Siehe FRAA1 Roadmap (Trend-Gap, AR-Schicht, BvA-Erweiterungen) — nur nach **neuem** Major-JSON.
- Dunning-Brücke ohne Mapping-Zeile: fachlich unverändert; kein UX-Schein-„Abschluss“ in FFIN1.

---

## 7. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| VTG-08 / Navigation | `src/app/(main)/dashboard/finance/FinanceSectionTree.tsx` |
| Plan/Budget UI | `src/app/(main)/dashboard/finance/plan-budget/page.tsx` |
| i18n | `src/i18n/messages/{de,en,es,fr,it,nl,pl,ru}.ts` |

---

## 8. Verifikation

- `npm run lint` und `npm run build` müssen nach Merge grün sein (CI-lokal).
