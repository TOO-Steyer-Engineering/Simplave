# FMP2P1 — Finance Management Phase 2 Polish

**Bezug:** FPRI8, FMP2B, FMP2A1, FROAD1.

## Gewählter Scope

- **Snapshot-Bundle-Einstiegsparität** auf den Phase-2-Seiten, die zuvor **keinen** Header-Link hatten (analog **Management Layer Phase 2**): **Trend & Comparison**, **Expected Cash Flows**, **Receivables vs Liabilities Phase 2**, **Cash-In vs Cash-Out Phase 2**.  
- **Gemeinsamer Href-Helper:** `snapshotBundleQueryStringFromCentralSteeringQuery` in `finance-snapshot-bundle-query.ts` — gleicher GET-Vertrag wie die Snapshot-Bundle-Seite (`serializeFinanceSnapshotBundleQuery`, inkl. optionalem `grain` aus `CentralSteeringQuery.trendGranularity`).  
- **Management Layer Phase 2:** Snapshot-Link nutzt denselben Helper (statt nur `serializeCentralSteeringQuery`), damit **Woche/Monat** konsistent mit dem Bundle bleibt.  
- **i18n:** Entfernung der ungenutzten Keys `finance.snapshotBundle.navManagementLayer`, `navCentralSteering`, `navTrendComparison` in **allen 8** App-Locales (nach FMP2B-Header-Umstellung auf Phase-2-Hub-Strip).

## Seiten mit neuer / angepasster Parität

| Seite | Änderung |
|--------|-----------|
| `trend-comparison/page.tsx` | Header: Link `finance.navigation.snapshotBundle` + Query aus `central` (inkl. Trend-Grain) |
| `expected-cash-flows/page.tsx` | Header: gleicher Link + `query` |
| `receivables-vs-liabilities-phase-2/page.tsx` | Header: gleicher Link + `query` |
| `cash-in-vs-cash-out-phase-2/page.tsx` | Header: gleicher Link + `query` |
| `management-layer-phase-2/page.tsx` | Snapshot-URL über Helper |

## Semantische Grenzen (unverändert)

- **Kein** neues KPI-Verhalten, **kein** Treasury, **keine** Ist-Vermischung, **kein** BvA-/Monatsanker auf diesen Flächen.  
- Nur **CentralSteeringQuery**-kompatible Seiten wurden angebunden; **Central Steering** selbst bleibt außerhalb dieses Polish (bereits eigener Einstieg ins Bundle-Ökosystem über andere Navigation).

## Tests

- `src/lib/finance/__tests__/finance-snapshot-bundle-query-fmp2p1.test.ts` — Grain-Serialisierung und Parse-Roundtrip.

## Explizit zurückgestellt

- Weitere Übersetzungs- oder Key-Bereinigung außerhalb `snapshotBundle.nav*`.  
- Zusätzliche Management-Widgets oder zweite Navigationsleisten.

## Verifikation

- `npm run lint`, `npm run build`  
- `npx vitest run src/lib/finance/__tests__/finance-snapshot-bundle-query-fmp2p1.test.ts`  
- Manuell: jede genannte Phase-2-Seite → Snapshot Bundle mit erwarteten Query-Parametern; Trend mit `grain=week` → Bundle übernimmt `grain`.
