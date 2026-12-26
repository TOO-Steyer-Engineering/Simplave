# Finance Steering — Repo-Integrität: Verlinkung, Abhängigkeiten, Datenherkunft, Währung

**Audit-ID:** `finance_steering_repo_integrity_linkage_dependency_currency_audit`  
**Version:** 1.0.0  
**Stand:** 2026-04-11  
**Bezug:** `FINANCE_STEERING_BASIC_SPEC.md`, `FINANCE_STEERING_KPI_CATALOG.md`, `FINANCE_STEERING_SOURCE_AND_AGGREGATION_MATRIX.md`, `FINANCE_STEERING_CURRENCY_REACTIVITY_AUDIT.md`, `REPO_CURRENCY_LITERAL_AUDIT.md`

---

## 1. Zusammenfassung

Die zentralen Finance-Steering-Pfade (Single-View `/dashboard/finance/steering`, Query/Snapshot, Trendpanel) sind **kanonisch in `Routes.finance`**, im **Finanzkern-Baum** (`FINANCE_NAV_TREE_CORE_ORDER` / `FinanceSectionTree`) und in **Tests** verankert. Daten fließen aus den in der **Quellenmatrix** genannten Loadern; die Single-View-Seite nutzt **`loadEffectiveRegionalSettings`** und **`regionalFormatters`** für die Anzeige — keine stillen EUR-Fallbacks in dieser Oberfläche.

**Direkt geschlossen in diesem Audit:**

1. **Haupt-Sidebar (layout):** Unter „Vertrieb“ fehlten `pathPrefix`-Einträge für mehrere Finanzkern-Routen (`central-steering`, `trend-comparison`, `expected-cash-flows`, `management-layer-phase-2`, `snapshot-bundle`, RvL/Cash Phase 2, `actual-families-comparison`). Dadurch konnte bei diesen URLs fälschlich die **Finanzübersicht** als aktiv markiert sein. → **Ergänzt** in `src/app/(main)/layout.tsx`.
2. **Währungs-Guard:** `steering/page.tsx` in die RC-05-Dateiliste von `repo-currency-literal-ui-guard.test.ts` aufgenommen (Regressionsschutz gegen `fmt.currency(..., "EUR")`).

---

## 2. Route- und Verlinkungsbefunde (AUD-01)

| Route / Bereich | Einbindung | Klassifikation |
|-----------------|------------|----------------|
| `/dashboard/finance/steering` | `Routes.finance.steering`; erste Position in `FINANCE_NAV_TREE_CORE_ORDER`; `FinanceSectionTree` salesPaths; Management-Layer-Karten; `finance-core-nav` Tests; Preset-Form `action={Routes.finance.steering}` | **Aktiv, korrekt verlinkt** |
| `/dashboard/finance/central-steering` | Tree + `FINANCE_NAV_TREE_CORE_ORDER` | **Aktiv** (nach Fix: Sidebar-„Vertrieb“-Highlight) |
| `/dashboard/finance/trend-comparison` | Tree + Core-Order; geteilter Trend-/i18n-Kontext mit Single-View | **Aktiv** (nach Fix: Sidebar) |
| `/dashboard/finance/expected-cash-flows`, `management-layer-phase-2`, `snapshot-bundle` | Tree + Core-Order | **Aktiv** (nach Fix: Sidebar) |
| `/dashboard/finance/receivables-vs-liabilities-phase-2`, `cash-in-vs-cash-out-phase-2` | Tree + Core-Order | **Aktiv** (nach Fix: Sidebar) |
| `/dashboard/finance/finance-plus-receivables-analytics` | Nur bei `financePlusEnabled` in Tree + Layout pathPrefix | **Bewusst Plus-gated** |
| `/dashboard/finance/receivables-reporting`, `open-items`, `payments`, … | Vertrieb-Tree, eigene Links | **Aktiv** |
| Settings-Routen (`Routes.finance.sequences` → `/settings/...`) | Nicht unter `/dashboard/finance/*`; korrekt separat | **Deep-link / Settings-IA** |

**Tote Seiten:** Keine der geprüften `page.tsx` unter `dashboard/finance` wirkten ohne zugehörige Route; **keine Löschung** empfohlen.

**Doppelte Einstiege:** Single-View Steuerung vs. Zentralsteuerung Phase-1 vs. Trend-Vergleich — **fachlich getrennt** (Spec), keine Dublette derselben Wahrheit in einer Route.

---

## 3. Abhängigkeits- und Integrationsbefunde (AUD-02)

| Komponente | Abhängigkeit | Status |
|------------|---------------|--------|
| `steering/page.tsx` | `parseFinanceSteeringSingleViewQuery`, `buildFinanceSteeringSingleViewSnapshot`, `FinanceSteeringSingleViewFiltersSection`, `FinanceSteeringTrendPanel` | **Konsistent** |
| `finance-steering-single-view-snapshot.ts` | `getPaymentInflowBuckets`, `getPaymentPeriodTotals`, `getOpenItemsAggregatesForFilters`, `loadExecutedOutflowTimeSeriesForTrend`, `loadProjectHoursForecastCommercialsSnapshot`, `resolveFinanceSteeringSingleViewComparison` | **Konsistent** |
| `reasonKey` (Projektmodul) | Flache Keys `finance.steeringSingleView.modules.needProject` usw. (i18n-Objekt `modules.needProject`) | **Abgestimmt** (kein verschachteltes `projectForecast.*` mehr) |
| `CentralSteeringExecutiveDashboard` / `trend-comparison` / `page.tsx` (Übersicht) | Wiederverwendung `finance.steeringSingleView.trend.cashInMixedBarsFootnote` | **Absicht: gemeinsame Fußnote** |
| Tests | `finance-core-nav.test.ts`, `finance-steering-single-view-query.test.ts`, `finance-steering-single-view-snapshot.test.ts`, `FinanceSteeringTrendPanel.test.tsx` | **Vorhanden** |

**Größere Strukturthemen:** Keine konkurrierenden Snapshot-Builder für dieselbe Single-View festgestellt.

---

## 4. Datenquellen- und Werteprüfung (AUD-03)

Abgleich mit `FINANCE_STEERING_SOURCE_AND_AGGREGATION_MATRIX.md` (stichhaltig für Single-View-Snapshot):

| Modul / KPI | Implementierte Quelle (Snapshot) | Bewertung |
|-------------|-----------------------------------|-----------|
| Cash-In Trend / Fenster | `getPaymentInflowBuckets`, `getPaymentPeriodTotals` → `finance_payments` / Steering-Pfad | **Matrix-konform** |
| Executed Outflow | `loadExecutedOutflowTimeSeriesForTrend`, `vendor_payment_run_items` | **Matrix-konform** |
| Open Receivables | `getOpenItemsAggregatesForFilters` / Open-Items-Pfad | **Matrix-konform** |
| Projekt monetär | `loadProjectHoursForecastCommercialsSnapshot` (PCAF P4/P6) | **Matrix-konform**; Blocked/Limited über `load_error` / fehlendes Projekt |
| Vergleichsmodi | `resolveFinanceSteeringSingleViewComparison` — explizite Block-Keys, kein stiller Fallback | **Dokumentierte Einschränkung** |

**Fehlverdrahtung:** Im Auditzeitraum keine neue festgestellt; **Company/Outflow-Scope** bleibt wie in Spec: UUID fürs AP-Fenster, Outflow-Serie tenant-weit bis Filtererweiterung (Hinweis in UI/i18n).

---

## 5. Currency-Befunde (AUD-04)

| Fläche | Befund |
|--------|--------|
| Single-View `steering/page.tsx` | `loadEffectiveRegionalSettings` + `regionalFormatters(regionalSettings)`; KPI/Trend via `fmt.currency(minor, code)` mit **dynamischem** ISO-Code | **Konform** |
| Mixed / per-currency | `PaymentInflowWindowAggregate`, Open-Items `byCurrency`, Outflow `mixedCurrencyInWindow` + Notices (`steeringSingleView.currency.*`) | **Konform** |
| Plus Receivables Analytics | Multi-Currency-Hinweise + Aggregation pro Währung (siehe A4b-Spec) | **Konform** (Guard-Dateien listen diese Page) |
| Regressionstests | `repo-currency-literal-ui-guard.test.ts` (RC-05/RCb), `format-currency-regional.test.ts` | **Erweitert um Steering-Page** |

**Harte EUR-Literale:** In den gelisteten Guard-Dateien unzulässig für `fmt.currency(..., "EUR")`; Steering-Page ergänzt.

---

## 6. Tote oder verwaiste Seiten — Bewertung (AUD-05)

| Muster | Empfehlung |
|--------|------------|
| Routen nur in `Routes.finance`, ohne `page.tsx` | Nicht festgestellt für geprüfte Dashboard-Finance-Pfade |
| Export-CSV/PDF unter `route.ts` | **Beibehalten** (Deep Links, keine Sidebar-Pflicht) |
| HR `employeesLegacy` vs `hr-core-employees` | **Legacy but reachable** — nicht Teil Finance-Steering; keine Änderung |

**Löschungen:** keine durchgeführt.

---

## 7. Direkte Closure-Fixes (Überblick)

1. `src/app/(main)/layout.tsx` — `pathPrefix` für Finance-Menüpunkt „Vertrieb“ um Steuerungs-Kernrouten erweitert.  
2. `src/lib/regional/__tests__/repo-currency-literal-ui-guard.test.ts` — `steering/page.tsx` in RC-05-Liste.

---

## 8. Bewusst offene / priorisierte Restpunkte

1. **Sidebar-Aktivzustand „Finanzübersicht“:** Der Eintrag `href: Routes.finance.root` matcht weiterhin alle Unterpfade von `/dashboard/finance/...` über `pathname.startsWith(href + "/")`. Spezifischere `pathPrefix`-Ergänzungen unter anderen Top-Items (z. B. eigene Markierung für reine Übersicht) wären ein **größeres IA-Thema** — nicht in diesem Patch.  
2. **Weitere Finance-Pages** optional in RC-05 aufnehmen (z. B. `central-steering/page.tsx`), wenn gewünscht gleiche Absicherung wie Steering.  
3. **PDF/Export** weiter über RCb und produktive Review-Pfade beobachten.  
4. **Vollständige** Abdeckung aller 82 Finance-`page.tsx` gegen `Routes` — bei Bedarf automatisierbar (Script), hier stichprobenartig als konsistent angenommen.

---

## 9. Validierung (AUD-06)

Auszuführen / erwartet grün:

- `npx tsc --noEmit`
- `npm run lint`
- `npm test -- --run src/lib/finance/__tests__/ src/lib/regional/__tests__/ src/components/finance/FinanceSteeringTrendPanel.test.tsx`
- `npm run build`

---

*Nächste Review:* Bei neuen Finance-Steering-Routen immer `Routes.finance`, `FINANCE_NAV_TREE_CORE_ORDER`, `FinanceSectionTree` **und** `layout.tsx` `pathPrefix` für die Vertrieb-Gruppe prüfen.
