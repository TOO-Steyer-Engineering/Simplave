# Finance + Projects — Regional / Currency: Umsetzungszusammenfassung (RC-10-04)

**Quelle:** `finance_projects_closure_10_of_13_regional_currency_hardening.json` (Deliverable RC-10-04).

---

## 1. Kurz: echte Repo-Umsetzung

- **Zwei Codepfade:** stilles **`"EUR"`** bei fehlender Rechnungswährung entfernt → **`regionalSettings.defaultCurrencyCode`** (`loadEffectiveRegionalSettings` war bereits im Aufrufkontext).
- **UX-Klarstellung:** neuer i18n-String **`projectFinanceTracking.kpis.displayCurrencyWhenNoInvoices`** (8 Locales), angezeigt wenn **keine** Rechnung verknüpft ist.
- **Nachweis:** typisierte Registry RC-10-03 + Vitest-Datei mit Datei-Invarianten.

---

## 2. `final_decision_requirements.must_include_lists`

### `changed_files`

- `src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx`
- `src/i18n/messages/de.ts`
- `src/i18n/messages/en.ts`
- `src/i18n/messages/es.ts`
- `src/i18n/messages/fr.ts`
- `src/i18n/messages/it.ts`
- `src/i18n/messages/nl.ts`
- `src/i18n/messages/pl.ts`
- `src/i18n/messages/ru.ts`

### `new_files`

- `src/lib/finance/finance-projects-regional-currency-closure-scope.ts`
- `src/lib/finance/__tests__/finance-projects-regional-currency-closure.test.ts`
- `docs/finance/FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE.md`
- `docs/finance/FINANCE_PROJECTS_REGIONAL_CURRENCY_DECISION_MATRIX.md`
- `docs/finance/FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE_SUMMARY.md`

### `closed_now`

- Dokumentierter **EUR-Fallback** in **ProjectFinanceTrackingOverview** und **budget-forecast** für **Primär-Anzeisewährung ohne Rechnung** — **ersetzt** und in der Overview **erklärt**.
- **ProjectHoursForecastCommercialsCard** + **formatCurrencyRegional**-Vertrag — **als stabil bestätigt** (RC-10).

### `remaining_later_items`

- **Globale FX-/Multi-Currency-Produkttiefe** (gemischte Rechnungsportfolios, erweiterte Szenarien) — außerhalb RC-10 (`must_not`).
- **Formular-Placeholder `EUR`** in PCAR1-Mapping — bewusst **Eingabebeispiel**, kein KPI-Fallback; keine Änderung nötig für RC-10-Ziel.

---

## 3. `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Welche Bausteine wurden gehaertet oder als stabil bestätigt? | Gehärtet: **Overview**, **budget-forecast**. Bestätigt: **Hours-Forecast-Karte**, **Regional-Formatter-Vertrag**. |
| Welche echten Repo-Änderungen? | Siehe **`changed_files`** / **`new_files`**. |
| Wie wurde der EUR-Fallback-/Anzeigebefund behandelt? | **Entfernt** zugunsten **Tenant-Display-Default** + **sichtbarem Hinweis** (Overview, keine Rechnungen). |
| Was bleibt später? | Siehe **`remaining_later_items`**. |
