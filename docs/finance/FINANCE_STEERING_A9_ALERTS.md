# Finance Steering A9 — Alert- und Watchlist-Katalog

**Status:** Implementierter erster Scope (kein Notification-Transport)  
**Code:** `src/lib/finance/finance-steering-alert-rules.ts`, `src/lib/finance/finance-steering-watchlists.ts`

**Abgrenzung A9b vs. A10b:** **A9b** bezeichnet ausschließlich Hardening/Productization dieses Katalogs (Alerts, Watchlists, Proactive Zone). Hardening des In-App-Notification-/Eskalationsblocks nach A10 ist kanonisch **A10b** — siehe `docs/finance/FINANCE_STEERING_A10_NOTIFICATIONS.md` und `docs/finance/finance_steering_a10b_notifications_escalation_hardening_productization.json`.

## Alert-Regeln (Starter)

| Regel-ID | Kontext | Severity | Quelle / Bedingung |
|----------|---------|----------|-------------------|
| `a9_overdue_open_items` | Overview & Steering (Modul) | critical | `overdueCount > 0` (Open-Items-Aggregate bzw. `open_receivables`-Modul) |
| `a9_open_receivables_mixed_overview` | Overview | attention | `valuationMode === mixed_without_total` (Forderungen) |
| `a9_cash_in_mixed_overview` | Overview | attention | Cash-In-Fenster `mixed_without_total` |
| `a9_dunning_eligible_queue` | Overview | attention | `dunningEligible.eligibleCount > 0` |
| `a9_outflow_exceeds_cash_in_window_unified` | Overview | attention | Gleiche ISO-Währung, unified Cash-In-Total gesetzt, `executedOutflow > cashIn` |
| `a9_comparison_blocked_steering:*` | Steering | attention | `currencyNoticeState` enthält `comparison_blocked` (A4) |
| `a9_currency_mixed_cash_in_steering` | Steering | attention | Hinweis `cash_in_mixed_window` |
| `a9_currency_mixed_open_rec_steering` | Steering | attention | Hinweis `open_receivables_mixed_window` |
| `a9_document_display_mode_steering` | Steering | info | `display_currency_mode=document` |
| `a9_project_forecast_risk_steering` | Steering | attention | Projekt gewählt, Forecast-Modul `limited` / `unavailable` |
| `a9_outflow_series_currency_steering` | Steering | info | Outflow-Serie `mixedCurrencyInWindow` |

## Watchlists

- **System:** keine automatischen Watchlist-Zeilen; Nutzer/Admin anlegen explizit.
- **Organisation:** Tenant- und Team-Watchlists nur mit entsprechenden Finance-Rechten.
- **Signal vs. Persistenz:** Watchlist speichert nur den Query-Envelope, keine Snapshot-/KPI-Werte.

## A10 — In-App-Benachrichtigungen (Anknüpfung)

Persistente Zustellung und Eskalation zu denselben Regeln: siehe `docs/finance/FINANCE_STEERING_A10_NOTIFICATIONS.md` (source_type `FINANCE_STEERING_A10`).

## A9b — Hardening / Productization (Abschluss)

- **Validierung:** `npx tsc --noEmit`, `npm run lint`, fokussierte Vitest-Pfade unter `src/lib/finance/__tests__/` und `src/components/finance/__tests__/` inkl. `FinanceSteeringTrendPanel.test.tsx`, sowie `npm run build`.
- **Integration:** `FinanceSteeringProactiveZone` auf der Finance-Übersicht (`variant="dashboard"`) und auf der Steering-Single-View (`variant="steering"` + `footerSlot` mit `FinanceSteeringWatchlistManage`); `FinanceSteeringWatchlistQuickAdd` nur auf der Steering-Seite. Alerts: `evaluateFinanceSteeringAlertsForOverview` bzw. `evaluateFinanceSteeringAlertsForSnapshot`; Watchlists: kanonischer Query-Envelope über `createFinanceSteeringWatchlist`; Währungspfad: dieselbe Regional-/Formatter-Logik wie die umgebenden Seiten (`loadEffectiveRegionalSettings` / `regionalFormatters` auf den Pages), **kein** `getTenantCurrencyCode` in `finance-steering-alert-rules.ts` (Contract-Test).
- **UX / A11y:** Leer-/Fehlerzustände und Severity-Tooltips in `finance.steeringA9.*`; Archiv vs. Löschen: erläuternde Intro-Zeile + `aria-label` auf den Buttons (`archiveAria`, `deleteAria`, `restoreAria`); Quick-Add: `aria-busy`, deaktivierte Felder während Save, `data-testid` für Harness.
- **Tests:** UI-nah: Proactive Zone (Fehler, Footer-Hint, CTA, Trust-Zeilen), Quick Add (Erfolg, Fehlercode, Pending-Zustand), Watchlist-Manage (Archiv, Löschen, Restore, Aktionsfehler ohne doppeltes Übersetzungs-Wrapper). Contract: Overview- und Snapshot-Signal-Keys unter `finance.steeringA9.signal.*` / `trust.*`, Währungs-Guard „Outflow vs. Cash-In“ nur bei gleicher ISO-Währung, statischer Guard gegen `getTenantCurrencyCode` im Regelmodul.

## A11c — Querverweis

- Release-nähes Hardening und Ops über den gesamten Strang (inkl. A10/A11a/A11b): `docs/finance/FINANCE_STEERING_A11C_CROSS_SCOPE.md`, `docs/finance/FINANCE_STEERING_A11C_OPS_RUNBOOK.md`.

## Bewusst offen (spätere Ausbaustufe)

- **Push** und weitergehende Eskalations-Workflows außerhalb der bestehenden A10/A11a-Zustellung.
- **Frei konfigurierbare Schwellen** pro Tenant ohne vorgesehene Schema-Erweiterung in diesem Block.
- **Zusätzliche Trend-Regeln** (z. B. Verschlechterung über Zeitreihen): eigener Daten- und Regelvertrag, nicht Teil von A9b.
