# Expected Cash Positioning — sichtbare UI (read-only)

**Version:** 2026-03-28 (FFEC1: Foundation-Badges, kanonische Deep-Links, Zeit-Bucket-Hinweis; **FFEC2:** nutzerlesbare Tier-Labels, Deep-Link-/Basisrouten-Zeile, Closure-Non-Goals in „Grenzen“)  
**Foundation:** `finance-expected-forecast-foundation.ts`, `FINANCE_FORECAST_EXPECTED_CASH_FLOWS_AUDIT.md`  
**Implementierungs-Doku:** [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md)  
**Closure:** [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md) (FFEC2 — formaler Abschluss, Boundary-Lock)  
**Route:** `/dashboard/finance/expected-cash-flows`

## Zweck

Read-only, expected-nuancenah: **kein** Forecast-Engine-UI, **keine** Garantie für Zahlungstermine. Metriken nur als `expected_candidate` / `expected_limited` aus der Foundation.

## Gezeigte Blöcke

| Modul | Kontrakte (Code, nicht als Rohstrings in der UI) | Datenpfad |
|-------|--------------------------------------------------|-----------|
| Expected Inflow | `expected_ar_due_window_open_amounts` | Open Items / AR-Snapshot zum `asOf` |
| Expected Outflow | `expected_ap_due_window_open_amounts` | `finance_accounts_payable` Aggregate zum `asOf` |
| Planned Outflow (limited) | `expected_planned_outflow_process_window` | `vendor_payment_run_items` pending/submitted, Anker **created_at** |
| Boundaries | lokalisierte Kurztexte | Hinweise no_due_date, MC, keine Forecast-Sprache |
| Observed movement strip (reference) | `observed_cash_in_reference`, `observed_executed_outflow_reference` | Prozessfenster: `getPaymentPeriodTotals` (succeeded, invoice-linked) bzw. `ap.executedOutflow` aus AP-Liabilities-Steering — **kein** Netto, keine Konsolidierung über die beiden Größen |

## Boundary-/Display-Polish (Phase 2a)

- **Keine** sichtbaren `foundationTier`-, `readiness`- oder `reasonCode`-Texte — Scope-Hinweise sind kurze, lokalisierte Nutzersätze.
- **Multi-Currency:** Gesamtfenster-Banner (`evaluateExpectationMixedCurrencySum` über AR + Prozess-Währungen) bleibt; AR- und AP-KPI-Zellen nutzen pro Domäne entweder die eindeutige ISO-Währung oder — bei mehreren Codes — **nur die dominante Währung** (größtes offenes Volumen nach Absolutbetrag) mit erklärendem Hinweis, statt stiller „EUR“-Darstellung.
- **Observed-Referenz:** ein kompakter Block mit Links zum Trend-/Vergleichs-Hub und Cash Phase 2 — nur Kontext, klar nicht als Forecast-Headline.

## Phase 2b (vorsichtiger Zusatzumfang)

- **Observed movement strip:** Zwei nebeneinanderliegende Referenzkarten im gleichen Block wie die Observed-Links: Cash-In (Zahlungseingänge im Prozessfenster, gleiche Semantik wie Central Steering) und ausgeführter Outflow (Vendor-Runs, Währung aus dem Steering-Datensatz). Expliziter Asymmetrie-Hinweis: keine Netto-Lesart, keine Zahlungsplan-Garantie.
- **Vergleichskontext:** Zusätzlicher Link zu Receivables vs Liabilities Phase 2 (gleiche GET-Parameter); weiterhin Trend-Hub und Cash Phase 2.

## Query / Loader

- `src/lib/finance/finance-expected-cash-flows-query.ts` — gleiches Schema wie Central Steering (teilbare GET-Links).
- `src/lib/finance/finance-expected-cash-flows-loader.ts` — komponiert `listOpenItems`, `loadApLiabilitiesSteeringData`, `listAccountsPayableItems` (für AP-Währungs-/Dominant-Logik), `getPaymentPeriodTotals` (Cash-In-Referenz im Prozessfenster), `computeArSnapshotFromItems`, `deriveArDisplayForExpectedCashFlows` / `deriveApDisplayForExpectedCashFlows`; liefert Foundation-Kontrakte inkl. `observed_cash_in_reference` und `observed_executed_outflow_reference`.

## Grenzen

- Multi-Currency: `evaluateExpectationMixedCurrencySum` — bei gemischten ISO-Codes im ausgewerteten Fenster Banner; zusätzlich domänenspezifische Währungsanzeige wie oben.
- Planned Outflow: ausdrücklich **nicht** Fälligkeitskalender, nicht `executed_at`.

## Verknüpfungen

- Finanzkern-Navigation, Trend- & Vergleich-Hub, Central Steering (Header-Links); Observed-Referenzblock verlinkt Trend-Hub und Cash Phase 2 mit gleichen Filterparametern.
- **FFEC2:** Kontextbox mit zweitem Absatz zu Drilldown vs. Basisroute; unter Vendor-Runs-Links kurzer Hinweis, wenn nur die generische Liste ohne Fenster-Kontext geöffnet wird (Zielroute setzt das Prozessfenster nicht fort).

## FFEC2 (Abschluss, ohne neue Logik)

- Siehe [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md): Phasenfolge FFEC0→FFEC1→FFEC2, explizite Non-Goals (Budget, Szenarien, Treasury, BI), Stoppunkt für diesen Major-Block.
