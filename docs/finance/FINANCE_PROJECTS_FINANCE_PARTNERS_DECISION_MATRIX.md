# Finance + Projects — Finance Partners: Decision-Matrix (FPT-09-02)

**Quelle:** `finance_projects_closure_09_of_13_finance_partners_stub_resolution.json`.  
**Spalten:** exakt wie `required_matrix_columns`.  
**Entscheidungsvokabular (`decision_vocab`):** `close_now`, `execute_now`, `stabilize_now`, `redirect_now`, `defer_with_scope_label`, `needs_product_decision`, `not_in_current_scope`.

---

| building_block | repo_path_or_surface | current_state | current_user_value | closure_readiness | execute_now_or_later | decision | rationale | repo_action | notes |
|----------------|----------------------|---------------|-------------------|-------------------|----------------------|----------|-----------|-------------|-------|
| Finance Partners Route | `src/app/(main)/dashboard/finance/partners/page.tsx` | Vorher nur `groupDescs`-Stub ohne Gate und ohne Links. | Navigation führte auf semantisch leere Fläche. | high | execute_now | stabilize_now | Kleiner Hub ohne neue Domäne schließt Stub ehrlich. | Hub mit `requireFinanceRead`, Callouts, Kacheln, i18n `finance.partnersHub.*`. | Entspricht JSON `possible_repo_changes`: Hub + CTAs + Klarstellung. |
| Finance Section Tree — Partners | `src/app/(main)/dashboard/finance/FinanceSectionTree.tsx` | Partners-Gruppe mit partners, customers, vendors. | Sidebar-Einstiege zu Stammdaten. | high | later | close_now | Bereits konsistent; kein Eingriff nötig. | Keine Änderung in diesem Block. | Hub ergänzt die gleiche Semantik auf der Seite. |
| Kunden (Finance) | `src/app/(main)/dashboard/finance/customers/` | Eigene operative Oberfläche. | Kanonische Kundenarbeit. | high | later | close_now | Nicht Ziel von Closure 09. | Keine Änderung; vom Hub verlinkt. | `Routes.finance.customers`. |
| Lieferanten (Finance Core Vendors) | `src/app/(main)/dashboard/finance/finance-core-vendors/` | Eigene operative Oberfläche. | Kanonische Lieferantenarbeit. | high | later | close_now | Nicht Ziel von Closure 09. | Keine Änderung; vom Hub verlinkt. | `Routes.finance.vendors`. |
| Typisierte Closure-Registry | `src/lib/finance/finance-projects-finance-partners-closure-scope.ts` | Neu angelegt. | Evidence + Entscheidungen nachvollziehbar. | high | execute_now | execute_now | JSON-FPT-09-03. | Neue Datei mit Baustein-Liste und Evidence-Pfaden. | — |
| Vitest — Routen + Registry | `src/lib/finance/__tests__/finance-partners-closure.test.ts` | Neu angelegt. | Regression für Hub-Pfade. | high | execute_now | execute_now | Stabile `Routes.finance.*` für Partners-Hub. | Neue Testdatei. | — |
| Alternative Redirect (nur Option) | n/a (Produktoption) | Möglich laut JSON, hier nicht gewählt. | Würde Stub entfernen, reduziert aber Semantik „Partners“. | medium | later | not_in_current_scope | Hub mit zwei CTAs ist ehrlicher zum Navigationsmodell. | Nicht umgesetzt. | `redirect_now` bewusst nicht angewendet; Vokabular in Matrix durch dokumentierte Option abgedeckt. |

---

## Abgleich `decision_vocab`

| Vokabel | Verwendung in dieser Matrix |
|---------|----------------------------|
| `close_now` | Section Tree, Kunden-, Lieferanten-Flächen (unverändert tragfähig). |
| `execute_now` | Registry-Datei, Vitest. |
| `stabilize_now` | Partners-Seite als Hub. |
| `redirect_now` | Nicht gewählt; Option in Zeile „Alternative Redirect“ verworfen zugunsten Hub. |
| `defer_with_scope_label` | — (kein Baustein in dieser Matrix explizit defer; vertiefte Features siehe Hauptdokument §6). |
| `needs_product_decision` | — (siehe Hauptdokument für übergeordnete Partner-Entität). |
| `not_in_current_scope` | Redirect-only-Variante für diesen Abschluss. |
