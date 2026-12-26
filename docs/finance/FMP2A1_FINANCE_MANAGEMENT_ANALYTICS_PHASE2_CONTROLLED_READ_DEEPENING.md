# FMP2A1 — Finance Management Analytics Phase 2 Controlled Read Deepening

## Gewählter Scope (kleinster starker Schritt)

Ein **einheitlicher Phase-2-/Management-Hub** über bestehende read-only Flächen:

- **Gemeinsame Deep-Link-Erzeugung** (`buildPhase2ManagementHubHrefs`) mit dem **CentralSteeringQuery**-GET-Vertrag (`asOf`, `procFrom`/`procTo`, Kontextfilter) für Executive Dashboard, Expected Cash, Management Layer, Receivables vs Liabilities (Phase 2) und Cash-In vs Cash-Out (Phase 2).
- **Korrekte Trend-URL**: Trend & Comparison nutzt **`from`/`to`** (Finance Steering) über `centralSteeringQueryToFinanceSteeringQuery` + `serializeFinanceTrendComparisonQuery` — Behebung der zuvor falschen Verwendung von rohen Central-Steering-Parametern in der Trend-URL (z. B. Management Layer, Expected Cash).
- **UI**: `FinancePhase2ManagementHubStrip` mit **Fenster-Zusammenfassung** (Stichtag + Bewegungsfenster) und **Fußnote** zu Nicht-Treasury / keine Netto-Cash-Wahrheit / keine Ist-Vermischung.
- **i18n**: `finance.phase2Hub.*` in allen **8** App-Locales (de, en, es, fr, it, nl, pl, ru).
- **Tests**: `finance-phase2-management-hub.test.ts` für Parameter-Propagation und Trend-Mapping.

## Hinzugefügte read-only Kohärenz (keine neuen KPI-Zahlen aus neuen Quellen)

- **Mechanismus**: konsistente Navigation bei **gleichem Filtervertrag**.
- **Zusammenfassung**: eine Zeile **aktives Fenster** (Bestand per `asOf`, Bewegung `processFrom`–`processTo`), aus dem bereits auf der Seite geltenden Query — keine zusätzliche Aggregation.

## Erweiterte Oberflächen / Routen

- `central-steering`, `receivables-vs-liabilities-phase-2`, `cash-in-vs-cash-out-phase-2`, `management-layer-phase-2`, `expected-cash-flows`, `trend-comparison` (Server-Pages).
- Bibliothek: `src/lib/finance/finance-phase2-management-hub.ts`, Komponente: `src/components/finance/FinancePhase2ManagementHubStrip.tsx`.

## Verbesserung der Kohärenz

- Nutzer sehen auf den genannten Seiten dieselbe **Navigationsleiste** und dieselbe **Fensterbeschreibung**; Wechsel zwischen Flächen erhält **kompatibles** Trend-Fenster (from/to).

## Explizit bleibende semantische Grenzen

- **Kein** Treasury-Dashboard, **keine** Netto-Cash-„Wahrheit“, **keine** verschmolzene Ist-Kennzahl: Fußnote und bestehende Seiten-Hinweise bleiben maßgeblich.
- **Unterschiedliche** inhaltliche Anker pro Surface (z. B. Expected Cash vs. Cash Phase 2) werden nicht durch eine gemeinsame Überschrift vereinheitlicht — nur der **GET-Vertrag** und die **Navigationskohärenz** sind ausgerichtet.

## Warum dies nicht Treasury, Blending oder neue Ist-Familie ist

- Es wurden **keine** neuen monetären Summen aus neuen Joins eingeführt, **keine** Schema-Migration, **keine** neue Actual-Family — nur URL-Abbildung, UI-Strip und Texte.
- Trend bleibt auf **bestehendem** Steering-Modell; Phase-2-Seiten auf **bestehenden** Read-Modellen.

## Follow-up

- Weitere bounded Schritte gemäß Roadmap nach erneuter Prüfung der Management-/Phase-2-Flächen.
