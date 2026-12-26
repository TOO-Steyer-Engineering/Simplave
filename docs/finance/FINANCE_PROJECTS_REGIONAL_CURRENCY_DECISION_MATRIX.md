# Finance + Projects — Regional / Currency: Decision-Matrix (RC-10-02)

**Quelle:** `finance_projects_closure_10_of_13_regional_currency_hardening.json`.  
**Spalten:** exakt wie `required_matrix_columns`.  
**Entscheidungsvokabular (`decision_vocab`):** `close_now`, `execute_now`, `stabilize_now`, `confirm_as_stable`, `defer_with_scope_label`, `needs_product_decision`, `not_in_current_scope`.  
**Issue-Typen (`issue_type_vocab`):** `formatting_consistency`, `currency_fallback`, `regional_copy_clarity`, `display_semantics`, `fx_context_hint`, `scope_confirmation`.

---

| building_block | repo_path_or_surface | issue_type | current_state | closure_readiness | decision | repo_action | rationale | notes |
|----------------|----------------------|------------|---------------|---------------------|----------|-------------|-----------|-------|
| ProjectFinanceTrackingOverview — KPI-Währung | `…/commercials/ProjectFinanceTrackingOverview.tsx` | currency_fallback | Vor RC-10: `?? "EUR"` für KPI-`primaryCurrency`. | high | stabilize_now | Fallback → `regionalSettings.defaultCurrencyCode`; i18n-Hinweis wenn keine Rechnungen. | Audit-basierter Befund; kein neues Architektur-Pattern. | Multi-Currency-Summe weiterhin nicht behauptet. |
| Budget-Forecast — Primärwährung | `…/commercials/budget-forecast/page.tsx` | currency_fallback | Vor RC-10: `?? "EUR"` bei fehlender Rechnung im Foundation-Context. | high | stabilize_now | Gleicher Tenant-Default wie Overview. | Konsistenz Commercials-Pfade; Settings bereits geladen. | PCAR1/FX-Logik unangetastet. |
| ProjectHoursForecastCommercialsCard | `…/commercials/ProjectHoursForecastCommercialsCard.tsx` | scope_confirmation | `formatCurrencyRegional` + Read-Model-Währung, kein EUR-Literal. | high | confirm_as_stable | Keine Änderung. | JSON: Stabilität explizit bestätigen. | Bestehende FX-/Mehrwährungs-Copy in i18n. |
| formatCurrencyRegional / Settings-Loader | `src/lib/regional/format.ts`, Loader | display_semantics | Zentraler Vertrag unverändert tragfähig. | high | confirm_as_stable | Keine Änderung. | RC-10 nutzt Vertrag, erfindet keinen neuen. | Letzter ISO-Fallback nur in dokumentierten Kernpfaden. |
| FX-Engine / Portfolio-Tiefe | n/a (Backlog) | fx_context_hint | Spätere Produkt-/Architekturarbeit. | low | defer_with_scope_label | Nicht umgesetzt. | JSON `must_not`: keine neue FX-Engine. | UI-Hinweise bleiben bestehen. |
| RC-10 Registry + Vitest | `src/lib/finance/finance-projects-regional-currency-closure-scope.ts`, `…/finance-projects-regional-currency-closure.test.ts` | scope_confirmation | Neu. | high | execute_now | Registry + Regressionstest für verbotenes `?? "EUR"` auf zwei Pfaden. | Nachvollziehbarer Closure-Nachweis. | — |

---

## Abgleich `decision_vocab` (Kurz)

| Vokabel | Matrix |
|---------|--------|
| `stabilize_now` | Overview, Budget-Forecast |
| `confirm_as_stable` | Forecast-Karte, Regional-Core |
| `execute_now` | Registry + Tests |
| `defer_with_scope_label` | FX-/Portfolio-Tiefe |
| `close_now` | — (nicht benötigt für diese Zeilen) |
| `needs_product_decision` / `not_in_current_scope` | — |
