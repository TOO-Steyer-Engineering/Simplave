# Finance + Projects — Regional / Currency Hardening: Closure-Hauptdokument (RC-10-01)

**Quelle:** `finance_projects_closure_10_of_13_regional_currency_hardening.json` (Deliverable RC-10-01).  
**Modus:** `decide_now_execute_where_ready` / `allowed_productive_changes: true` (ohne Migration, keine neue FX-Engine).  
**Registry:** `src/lib/finance/finance-projects-regional-currency-closure-scope.ts`.

---

## 1. Executive Summary

Die Audits hatten **Regional-/Währungsthemen** nicht als Gesamtkatastrophe, aber mit **konkretem UX-Risiko** beschrieben: In **`ProjectFinanceTrackingOverview`** wurde die KPI-Anzeigewährung bei fehlender Rechnung mit **`"EUR"`** hardcodiert (siehe `FINANCE_PROJECTS_MASTER_COMPLETION_AUDIT.md`). Parallel existierte dasselbe Muster auf **`commercials/budget-forecast/page.tsx`**. In diesem Block wurden beide Stellen auf den **bestehenden Projektvertrag** umgestellt: **`regionalSettings.defaultCurrencyCode`** aus **`loadEffectiveRegionalSettings`** (bereits im Page-Context). Zusätzlich gibt es bei **keiner verknüpften Rechnung** einen **expliziten i18n-Hinweis** (alle acht Locales), damit **kein stiller Euro-Fallback** suggeriert wird. **`ProjectHoursForecastCommercialsCard`** und **`formatCurrencyRegional`** wurden **als stabil bestätigt** (keine Änderung). FX-/Multi-Currency-Tiefe bleibt **bewusst später** (JSON `must_not`).

---

## 2. Problemabgrenzung

- **Im Scope:** In JSON genannte Bausteine — Commercials-/Finance-nah, **`ProjectFinanceTrackingOverview`**, **`ProjectHoursForecastCommercialsCard`**, **`formatCurrencyRegional`**, dokumentierter **EUR-Fallback** in projektbezogenen Pfaden.
- **Nicht im Scope:** Neue FX-Engine, globale Rechenlogik-Umschreibung, Migration, flächendeckendes Anfassen aller Währungsstellen ohne Befund.
- **Prinzip:** Vorhandene Formatter-/Settings-Patterns nutzen; keine neuen stillen EUR-Annahmen.

---

## 3. Relevante Regional-/Currency-Bausteine

| Baustein | Rolle |
|----------|--------|
| `ProjectFinanceTrackingOverview.tsx` | FPTRM1-KPIs; `formatCurrencyRegional`; vorher `?? "EUR"` für `primaryCurrency`. |
| `commercials/budget-forecast/page.tsx` | Primärwährung für Stunden-Monetarisierung / PCAF-Pfade; vorher `?? "EUR"`. |
| `ProjectHoursForecastCommercialsCard.tsx` | Read-Model-Währung + `formatCurrencyRegional`; ohne EUR-Literal-Fallback. |
| `format.ts` / `loadEffectiveRegionalSettings` | Zentraler Anzeige-/Fallback-Vertrag. |

---

## 4. Decision-Matrix

Vollständige Tabelle mit den vom JSON geforderten Spalten: **`docs/finance/FINANCE_PROJECTS_REGIONAL_CURRENCY_DECISION_MATRIX.md`**.

---

## 5. Direkt gehaertete oder bestätigte Punkte

- **EUR-Fallback entfernt** zugunsten von **`regionalSettings.defaultCurrencyCode`** in **Overview** und **Budget-Forecast-Page**.
- **Klarstellungstext** bei leerer Rechnungsliste in **Overview** (neuer i18n-Key `displayCurrencyWhenNoInvoices`).
- **Stabilität bestätigt:** Forecast-Karte, regionales Kern-Formatting (ohne Codeänderung in diesem Block).

---

## 6. Bewusst spätere oder ausgelagerte Punkte

- **Globale FX-/Multi-Currency-Produkttiefe** (Tenant-Szenarien, gemischte Portfolio-Gesamtsummen): `defer_with_scope_label` / eigene Produktdiskussion.
- **`Pcar1CreateMappingForm`** `placeholder="EUR"`: bewusst **Eingabebeispiel** (analog RC-Doku zu Formular-ISO-Optionen), **kein** Anzeige-Fallback — unverändert.

---

## 7. Auswirkung auf die bisherigen Audits

- Der in **`FINANCE_PROJECTS_MASTER_COMPLETION_AUDIT.md`** genannte Befund zu **`primaryCurrency` … `"EUR"`** ist **technisch und kommunikativ** adressiert.
- **REPO_CURRENCY_LITERAL_AUDIT** / Steering-Currency-Audits bleiben **obergeordnet gültig**; RC-10 ergänzt **Projects-Commercials-Konsistenz** ohne deren Architektur zu verwerfen.

---

## 8. Ehrliches Abschlussurteil für diesen Block

- **Ja:** Es gibt **messbare Repo-Härtung** (zwei Codepfade + i18n + Test + Registry + Doku) **ohne** Migration und **ohne** neue Engine.
- **Grenze:** Gemischte Rechnungswährungen auf einem Projekt und tiefe FX-Produktthemen sind **nicht** in einem Kleinblock lösbar — **explizit** nicht beansprucht.

---

## `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Welche Bausteine wurden gehaertet oder als stabil bestätigt? | Gehärtet: **Overview**, **budget-forecast** (Primärwährung). Bestätigt: **Hours-Forecast-Karte**, **formatCurrencyRegional**-Vertrag. |
| Welche echten Repo-Änderungen? | Siehe **`FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE_SUMMARY.md`**. |
| Wie wurde der EUR-Fallback-/Anzeigebefund behandelt? | **Ersetzt** durch **`defaultCurrencyCode`** + **sichtbare Erklärung** bei fehlender Rechnung in der Overview. |
| Was bleibt später? | FX-/Multi-Currency-Tiefe; siehe Summary `remaining_later_items`. |
