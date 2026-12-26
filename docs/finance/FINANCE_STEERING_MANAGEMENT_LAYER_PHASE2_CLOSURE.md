# Finance — Steering / Management Layer — Phase-2-Abschluss (FSML2)

**Version:** 1.0  
**JSON:** `finance_steering_management_layer_phase2_polish_drilldown_closure`  
**Vorgänger:** FSML0 (Alignment) → FSML1 (Implementierung) → **FSML2 (Polish, leichte Drilldown-Kohärenz, formaler Abschluss)**

---

## 1. Phasenfolge und Status

| Phase | Dokument / Inhalt | Status |
|-------|-------------------|--------|
| **Alignment** | [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE0_ALIGNMENT.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE0_ALIGNMENT.md) | Scope-Vertrag Option A (Finance Executive Dashboard) |
| **FSML1** | [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md) | Kanonische Route `/dashboard/finance/central-steering`, KPI-Leiste, eingebettetes Trend-/Outflow-Panel |
| **FSML2** | dieses Dokument | Polish, Deep-Link-/Query-Vorbelegung auf **bestehende** operative Flächen, Microcopy, **formeller Kernblock-Abschluss** |

Der Steering-/Management-Layer in der hier beschriebenen **Basic-Kernblock**-Linie gilt mit FSML2 als **abgeschlossen**. Ein nächster Major-Block (z. B. Trend-/Outflow-Vertiefung laut Priorisierungs-Audit) oder ein späteres **eigenes** Plus-/Forecast-/Budget-JSON ist **kein** impliziter Folgeschritt derselben Scope-Linie.

Ein **separater** Forecast-/Expected-Cash-Flows-Zuschnitt (ohne FSML zu erweitern) ist in [FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md) (FFEC0) beschrieben — **keine** Wiedereröffnung dieses Kernblocks.

Ein **eigenes** Alignment zu Budget-vs-Ist / Planwerten / Szenarien (ohne FSML zu erweitern) liegt in [FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md) (FBAS0) — **kein** impliziter FSML-Folgeschritt.

Die **monetäre Plan-/Budget-Foundation** (Soll-Quelle) ist in [FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md) (FPBF0) beschrieben — **kein** Executive-Dashboard- und kein Budget-vs-Ist-Vergleich in diesem Strang.

---

## 2. Finaler Scope (FSML1 + FSML2)

- **Kanonische Executive-Fläche:** weiterhin nur `/dashboard/finance/central-steering` — **keine** zweite Dashboard-Architektur, kein alternativer Executive-Hub.
- **Source of Truth:** unverändert bestehende Services und Loader (`loadCentralSteeringData`, `loadFinanceTrendComparisonPageData`, `central-steering-query`, `finance-trend-comparison-query`); keine zweite Filtersemantik, keine „zweite Wahrheit“.
- **FSML2-Ergänzungen:** sprachliche Schärfung (KPI-Bestand vs. Bewegungszeitraum, Trend Metrik A/B, Basic-vs-Plus), Kontextzeile zur Einordnung von Stichtag/Bewegungsfenster, **Deep-Link-Helfer** `central-steering-drilldowns.ts` für kanonische Query-Parameter der Zielseiten (Open Items: `asOf`, `customer`, `dueSlice`; AP-Liste: `asOf`, `vendorId`, `legalEntityId`, `status`).

---

## 3. Bewusste Grenzen (Non-Goals dieses Kernblocks)

Explizit **nicht** Teil des abgeschlossenen Steering-/Management-Kernblocks:

- Forecast, erwartete Zahlungsströme als Engine- oder Forecast-UI
- Budget-vs-Ist, Szenarien, Planwerte
- Erweiterter Governance-/Compliance-/Auditability-Block (abgesehen von Verweisen auf bestehende Stränge)
- Globale BI-/Analytics-Plattform oder Netto-KPI über Domänen hinweg
- Neue operative Workflows in Open Items, AP, Dunning oder Vendor Payments
- Migrationen, sofern kein echter repo-naher Zwang besteht

**Vendor-Runs / Expense-Receipts / Reporting:** Links von der Executive-Fläche bleiben dort, wo die Zielseiten **keine** kompatible URL-Vorbelegung für den Steering-Steuerungskontext anbieten, **generisch** (Basis-Route). Keine erfundenen Query-Parameter.

---

## 4. Technische Artefakte (FSML2)

| Artefakt | Rolle |
|----------|--------|
| `src/components/finance/CentralSteeringExecutiveDashboard.tsx` | KPI-Kontextzeile, Trend-Metrik-Hinweise, Aria-IDs FSML2 |
| `src/lib/finance/central-steering-drilldowns.ts` | `buildOpenItemsDrilldownHref`, `buildAccountsPayableListDrilldownHref` |
| `src/app/(main)/dashboard/finance/central-steering/page.tsx` | Verwendung der Helfer; keine neue Route |
| `src/i18n/messages/*.ts` | `financeCentralSteering.*` Polish (u. a. `kpiStripContextLine`, `trendMetricACaption`, `basicVsPlusNote`) |

---

## 5. Verifikation

| Prüfung | Erwartung |
|---------|-----------|
| `npm run lint` | grün |
| `npm run build` | grün |
| Tests | Optional `src/lib/finance/__tests__/central-steering-drilldowns.test.ts` bei Mapping-Änderungen |

---

## 6. Querverweise

- [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE0_ALIGNMENT.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE0_ALIGNMENT.md)
- [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md)
- [FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md) — nächster strategischer Block **nicht** automatisch FSML3; separat priorisiert
- [FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md](./FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md)
