# FROAD1 — Finance Roadmap Execution (nach FRAA2 Re-Audit)

**Bundle-ID:** FROAD1  
**Baseline:** `docs/finance/FRAA2_FINANCE_COMPACT_MATURITY_AND_REMAINING_GAPS_REAUDIT.md`  
**Zweck:** Umsetzung der Top-3-Roadmap aus FRAA2 in begrenzter, architektur-sicherer Form; Must-do vs. bewusst zurückgestellt dokumentiert.

---

## Umgesetzte Pakete (begrenzt)

### Paket A — Trend/Vergleich / Outflow (kontrollierte Vertiefung)

- **Loader:** `sumExecutedOutflowSeriesWindow` in `src/lib/finance/finance-outflow-time-series-loader.ts` (Summe über die gleiche kanonische Balken-Serie + Zeilenzählung).
- **UI:** Fenster-Summen-Zeile unter dem Outflow-Chart in `FinanceOutflowExecutedSeriesSection`; Labels über i18n (`finance.trendComparison.outflowSeries.window*`).
- **Einbindung:** `trend-comparison/page.tsx`, `CentralSteeringExecutiveDashboard.tsx` (gleiche Label-Menge).
- **Tests:** `src/lib/finance/__tests__/finance-outflow-time-series-loader.test.ts`.

**Grenzen:** Keine Vermischung von Zeitankern; kein Treasury-/Reconciliation-Block; Scope bleibt explizit.

### Paket B — Operative AR-Schicht über FARW1

- **UI:** Zusätzliche Operations-Schnellzugriffe auf `open-items` (`overdue=1&priority=high`; optional Central Steering mit gleichem `asOf`, wenn Stichtag gesetzt).
- **Datei:** `src/app/(main)/dashboard/finance/open-items/page.tsx`  
- **i18n:** `financeOpenItems.operationsQuickOverdueHighPriority`, `operationsQuickCentralSteering` (alle unterstützten Locales).

### Paket C — Eine Richtung: Finance↔Projects Review-Links

**Gewählt:** Boundary-/Review-Integration (kein zweites Ausführungs-Truth in Projects).

- **Komponente:** `ProjectFinanceReviewLinksCard.tsx` — Links zu Plan/Budget, BvA, Actual-Families-Vergleich (Parameter `month`, `projectId`, `scenarioId` wo zutreffend).
- **Seite:** `commercials/page.tsx` eingebunden.
- **i18n:** `projectCommercials.financeReview*` (alle Locales).

**Dokumentationsbezug:** FPIBAT0 (Grenzen Freigabe/Fakturierung); Nutzerhinweis auf Legal-Entity auf der Actual-Families-Seite.

---

## Must-do vs. optional (dieses Bundle)

| Must-do (JSON) | Status |
|----------------|--------|
| FRAA2-Datei im Repo | Erledigt |
| Paket A | Erledigt (begrenzt) |
| Paket B | Erledigt (begrenzt) |
| Paket C (eine Richtung) | Erledigt (Review-Links) |
| Lint / Build | Siehe CI lokal `npm run lint`, `npm run build` |

Kleine Tests/Helper und i18n-Ergänzungen: im Sinne der JSON-„optional_if_cleanly_possible“-Liste.

---

## Bewusst zurückgestellt (kein Major-Block in diesem Bundle)

Entspricht `defer_if_it_would_open_a_new_major_block` im FROAD1-JSON:

- Treasury / Reconciliation-Ausbau  
- Collections-Engine als Produkt  
- Große Projects–Finance-Architektur-Neuauflage  
- Einheitliche „One-Number“-Ist-Verwaltung über Familien hinweg (Blending)  
- Payroll-/Lohnkosten-Engine-Semantik  

---

## Verifikation (Definition of Done)

- FRAA2 existiert als kompakte Baseline.  
- Pakete A/B/C sind in begrenzter Form umgesetzt; keine versteckte semantische Vermischung.  
- Zurückgestellte Punkte sind oben benannt.  
- `npm run lint` und `npm run build` müssen grün sein.

---

## Follow-up (nach JSON)

- Kurze Priorisierungsprüfung nach dem Bundle, falls nötig.  
- Nächsten großen Finance-Block aus dem post-Bundle-Zustand wählen.
