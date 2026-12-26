# FMP2B — Finance Management Phase 2: kontrollierter Follow-up

**Bezug:** FPRI6, FMP2A1, FMAT1, FRAA2, FROAD1, FCMB1.

## Gewählter Scope (kleinster starker Schritt)

- **Snapshot Bundle ↔ FMP2A1 Phase-2-Hub:** Die Snapshot-Bundle-Seite nutzt jetzt dieselbe **`FinancePhase2ManagementHubStrip`**-Komponente und **`buildPhase2ManagementHubHrefs`** wie die übrigen Phase-2-/Management-Flächen — **keine** parallele manuelle Link-Erzeugung mehr für Central Steering, Trend, Expected Cash, Management Layer, RvL Phase 2, Cash Phase 2.
- **Query-Parität:** Neue Hilfsfunktion **`financeSnapshotBundleQueryToCentralSteeringQueryForPhase2Hub`** — setzt `trendGranularity` aus dem Bundle explizit in den für den Hub verwendeten `CentralSteeringQuery`, sodass **`serializeCentralSteeringQuery(hubQuery)`** mit **`serializeFinanceSnapshotBundleQuery(bundleQuery)`** für dieselbe Bundle-Abfrage **identisch** ist (inkl. optionalem `grain=week`). Damit entfällt Drift zwischen Bundle-GET und Hub-Links.
- **Drilldown-Links in Sektion 4:** `FinanceSnapshotBundleSection` erhält `hrefs` aus **`buildPhase2ManagementHubHrefs(phase2HubQuery)`** — dieselbe Quelle wie der Strip.

## Optionaler zusätzlicher Leseschritt auf genau einer Phase-2-Fläche

- **Nicht umgesetzt (bewusst zurückgestellt):** Es wurde **keine** zusätzliche KPI-Zeile auf RvL/Cash/Management o. Ä. ergänzt; der Hebel liegt auf **Wartbarkeit** und **Navigationskohärenz**. Ein separater JSON-Block kann eine kanonisch abgesicherte Zusatzzeile definieren.

## Geänderte Artefakte

| Bereich | Änderung |
|---------|----------|
| `finance-snapshot-bundle-loader.ts` | `financeSnapshotBundleQueryToCentralSteeringQueryForPhase2Hub` |
| `snapshot-bundle/page.tsx` | Hub-Strip, `buildPhase2ManagementHubHrefs`, Entfernung der drei Header-Einzellinks |
| `finance-snapshot-bundle-phase2-hub-coherence.test.ts` | Serialisierungs-Parität + Trend-Grain in Hub-Hrefs |

## Wie Snapshot Bundle und Phase-2-Hub kohärenter wurden

- **Gleiche Komponente** und **gleicher Href-Builder** wie FMP2A1.
- **Gleiche Fenster-Zusammenfassung und Fußnote** (`finance.phase2Hub.*`) auf der Bundle-Seite (print: Strip ausgeblendet wie zuvor sinnvoll für Drucklayout).

## Semantische Grenzen (unverändert explizit)

- **Kein** Treasury, **keine** Netto-Cash-Wahrheit, **keine** Ist-Vermischung, **keine** neuen Actual-Families — Fußnote des Strips und Seitenhinweise bleiben maßgeblich.
- **Keine** Vermischung von BvA-/Monatsankern mit `CentralSteeringQuery` (Bundle und Hub bleiben im Steering-/Bewegungsfenster-Modell).

## Kleinere Nachbarschafts-Optimierungen

- Keine weiteren; Entfernung redundanter Header-Links zugunsten des Strips zählt zur **gleichen** Kohärenz-Story.

## Explizit zurückgestellt (eigenes JSON)

- Erweiterung des Strips um Snapshot-Bundle-Rücklink auf **allen** Phase-2-Seiten (nur Management Layer hat dies bereits).
- Breitere Bereinigung Duplikat-Navigation außerhalb Snapshot Bundle.
- Zusätzliche Management-KPI ohne schmales Zielbild.

## Verifikation

- `npm run lint`, `npm run build`
- `npx vitest run src/lib/finance/__tests__/finance-snapshot-bundle-phase2-hub-coherence.test.ts`
- Manuell: Snapshot Bundle öffnen — Strip zeigt dieselben sechs Links wie z. B. Central Steering; bei `grain=week` müssen Phase-2-Ziele `grain=week` tragen; Trend-Link mit `from`/`to`.
