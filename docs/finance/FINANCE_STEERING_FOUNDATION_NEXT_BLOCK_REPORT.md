# Finance Steering Foundation — Next Standalone Block (FSF)

**Spec:** `finance_steering_foundation_next_block` · **Datum Report:** 2026-03-28 · **Projekt:** Easy_ERP

## Zielbild und Scope

- **Ziel:** Zentrale Finance-Steuerungs-/Übersichtsebene (Basic) über vorhandene operative Finance-Pfade — KPI-Leiste, großes Trend-/Vergleichspanel (Metrik A + B), globale Filter, Teaser zu Detailbereichen.
- **Umgesetzt im Codebasis-Stand:** Eine **Finanzübersicht** unter `Routes.finance.root` (`/dashboard/finance`) mit globalem Steering-Filter, KPI-Karten und Detailmodulen; die modulare **Zentralsteuerung** unter `Routes.finance.centralSteering` (`/dashboard/finance/central-steering`) mit Executive-KPI-Leiste, Trendsektion und AR/AP/Cash-Teasern. Navigation: `FINANCE_NAV_TREE_CORE_ORDER` in `src/lib/finance/finance-core-nav.ts`, Sidebar `FinanceSectionTree`.
- **Explizit nicht dieser Basic-Block (laut Spec):** Forecast/Szenarien, gespeicherte Ansichten als Produktkern dieses Berichts, komplexe Drilldowns, Multi-Company über belastbare Grundlogik hinaus, Budget-vs-Ist solange Basisdaten nicht kanonisch geklärt.

## Source-of-Truth-Matrix je KPI

Die **Basic-KPI-Leiste** der Central-Steering-Route ist auf **vier** Kennzahlen festgelegt (`FINANCE_STEERING_BASIC_KPI_STRIP_IDS` in `src/lib/finance/finance-steering-foundation-basic.ts`). Resolver: `loadCentralSteeringData` in `src/lib/finance/finance-central-steering-service.ts`.

| KPI (Basic Strip) | Kanonische Quelle | Filter / Grenzen | Lücken / Basic-Tauglichkeit |
|-------------------|-------------------|------------------|-----------------------------|
| **AR offen (Bestand)** | `listOpenItems` → `open-items-service` — gleicher Pfad wie Open-Items-Listen; Aggregation `computeArSnapshotFromItems` / `openTotal` | `asOf` (Bewertungsstichtag), optional `customerId` über Central-Query | Multi-Währung: `OpenAmountMinorByCurrencyAggregate` kann `mixed_without_total` sein — UI zeigt Hinweis, **kein** stiller Einheitstotal (Spezifikation Multi-Currency Aggregation). `limit: 2000` bei Open-Items-Load: bei sehr großen Beständen keine Vollständigkeitsgarantie — in der Matrix als bekanntes Limit dokumentiert. |
| **AP offen (Bestand)** | `loadApLiabilitiesSteeringData` → `getAccountsPayableAggregates` / `finance_accounts_payable` | `asOf`, optional `vendorId`, `legalEntityId`, `apStatus` | In Tenant-Anzeigewährung für Gesamtbeträge konsolidiert entlang bestehender AP-Logik — Detail siehe `ap-liabilities-steering-service.ts`. |
| **Cash-In (Bewegung)** | `getPaymentPeriodTotals` (`finance-steering`) — erfolgreiche Zahlungen im Fenster `processFrom`–`processTo` | `customerId` optional (invoice→Kunde), Fensterdatum | Kein FX-Mix: einheitliche Summe nur mit klarer Währungslage; sonst Split-Anzeige. |
| **Cash-Out ausgeführt (Bewegung)** | `loadApLiabilitiesSteeringData` → ausgeführter Outflow im Prozessfenster (Lieferanten-Zahlungsläufe) | `processFrom`/`processTo`, vendor/legal optional | Bewegungs-KPI asymmetrisch zu Cash-In (andere Quelle); **keine** Netto-Kennzahl über Domänen (Doku im Central-Steering-Footer). |

**Weitere Module auf `/dashboard/finance/central-steering` (nicht die vier KPI-Karten, aber Basic-Teaser):** Mahnung/Überfälligkeit nutzt denselben AR-Snapshot (`overdue`); geplante Outflows, Spesen separat aus AP-Service (siehe Seitenmodule).

**Finanzübersicht** (`page.tsx`): nutzt u. a. `getFinanceOverviewAggregates`, `getOpenItemsAggregatesForFilters`, `getPaymentPeriodTotals`, `loadApLiabilitiesSteeringData` — konsistente Ökonomie, anderer Query-Typ (`parseFinanceSteeringQuery` vs. Central-Steering-Query). Für den **gleichen KPI-Namen** sind die Datenpfade anzugleichen, wenn eine Zahlenidentität erwartet wird (derzeit zwei Einstiege mit leicht unterschiedlichem Filtermodell).

## Basic-vs-Plus-Abgrenzung

- **Basic (verankert im Code):** `src/lib/finance/finance-steering-foundation-basic.ts` — KPI-IDs, Filter-Schlüssel, `buildBasicSteeringKpiStripReadModel`; Anzeige in `ExecutiveDashboardKpiStrip` (`CentralSteeringExecutiveDashboard.tsx`).
- **Plus / später:** Analytics (`finance-plus-receivables-analytics`), Steuer-Plus, Templates, ggf. gespeicherte Steering-Ansichten (`finance-steering-saved-views` o. ä.), Management-Layer Phase 2, Expected-Cash-Flows-Seite als vertiefter Einstieg — **nicht** Teil des verbindlichen Basic-KPI-Vertrags der vierer Leiste.

## Routen / Seiten / Resolver

| Route | Datei | Resolver / Loader |
|-------|--------|-------------------|
| `/dashboard/finance` | `src/app/(main)/dashboard/finance/page.tsx` | `getFinanceOverviewAggregates`, Open-Items- und Payment-Aggregate, `loadApLiabilitiesSteeringData`, Trendpanel-Loader parallel |
| `/dashboard/finance/central-steering` | `src/app/(main)/dashboard/finance/central-steering/page.tsx` | `loadCentralSteeringData`, `loadFinanceTrendComparisonPageData` |
| Query Central | `src/lib/finance/central-steering-query.ts` | `parseCentralSteeringQuery` / `serializeCentralSteeringQuery` |
| Trend-Mapping | `src/lib/finance/finance-trend-comparison-query.ts` | `centralSteeringQueryToFinanceSteeringQuery` |

## Tests und ausgeführte Checks

**Ausgeführt (grün):**

- `npx eslint --no-error-on-unmatched-pattern "src/app/(main)/dashboard/finance/**/*.tsx" "src/components/finance/**/*.tsx" "src/lib/finance/**/*.ts"` — Exit 0.
- `npm test -- --run src/lib/finance` — 95 Dateien / 424 Tests, alle grün.

**Empfohlen laut Spec, Build:**

- `npm run build` — in dieser Session nicht bis zum Abschluss gelaufen (lange Laufzeit beim Schritt „Creating an optimized production build“). **Kein grünes Ergebnis dokumentiert.**

**Pflichtcheck laut Spec `npx tsc --noEmit -p tsconfig.json`:**

- In dieser Umgebung: **fehlgeschlagen** mit `TS2688: Cannot find type definition file for 'chai 2'` (und weiteren `* 2`-Einträgen). Das betrifft die globale `tsconfig`-Auflösung und nicht die geänderten Finance-Dateien — **Keine grüne Bestätigung** bis die Root-Typauflösung repariert ist.

## Offene Risiken

1. **Open-Items-Limit 2000** für Central Steering kann KPI „AR offen“ bei großen Mandanten verzerren.
2. **Zwei Einstiege** (Übersicht mit `parseFinanceSteeringQuery` vs. Central Steering mit `parseCentralSteeringQuery`) können bei gleichlautenden Kennzahlen abweichen — bei Bedarf explizite Angleichung oder nur ein „offizieller“ Basis-Einstieg kommunizieren.
3. **tsc** projektweit derzeit nicht grün — CI sollte das Verhalten verifizieren, sobald die Typdefinitionen-Fehler behoben sind.

## Fazit

Der Basic-Block ist im Produkt **bereits als sichtbare Finanzübersicht und Central-Steering-Seite** umgesetzt; dieser Nachzug liefert den **expliziten Basic-KPI- und Filtervertrag** (`finance-steering-foundation-basic.ts`), **Tests** für KPI-Projektion und Filter-Grain sowie den **Bericht** hier. Für vollständige Release-Sicherheit: `npm test -- --run src/lib/finance`, `npm run build` und eine **funktionierende projektweite `tsc`-Prüfung** nachholen.

## Dokumentierte Unklarheiten (Spec → Umsetzung)

- Die Spec fordert eine „neue“ zentrale Seite; im Repo existiert sie bereits unter **Finanzübersicht** und **Central Steering**. Es wurde **keine zusätzliche Route** erzeugt, damit keine Parallelwahrheit entsteht — die Abdeckung erfolgt über den bestehenden **Dual-Einstieg** plus klarem Basic-Vertrag.
- Ob **nur eine** der beiden Seiten als „kanonisch“ für alle Basiskennzahlen gelten soll, ist eine **Produktentscheidung** und nicht im JSON festgelegt.
