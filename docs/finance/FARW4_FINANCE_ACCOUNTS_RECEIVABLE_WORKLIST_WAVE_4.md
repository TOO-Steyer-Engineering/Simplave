# FARW4 — Finance accounts receivable worklist wave 4

## Gewählter Scope (eine enge Verbesserung)

**Reporting-Zusammenfassung → kanonische Arbeitsliste:** Auf **Receivables reporting** sind die beiden **Summary-KPI-Kacheln** („Offene Posten gesamt“, „Überfällig“) jetzt **Links** zu **Open Items** mit denselben **URL-Filtern** wie die bestehenden Schnellzugriffe (`/` bzw. `?overdue=1`). Damit schließen die mandantenweiten Summen (**`getOpenItemsAggregates` / `listOpenItems`**) direkt an die operative Arbeitsliste an.

**Schnellzugriff „Bald fällig“:** Im Reporting-**Operations-Strip** gibt es einen weiteren Button **`dueSlice=due_soon`** — gleicher kanonischer Parameter wie auf der Open-Items-Seite (`parseOpenItemsDueSlice`).

**Open Items — Kohärenz-Zeile:** Kurzer **FARW4**-Hinweis mit Link zurück zum Reporting, dass die **Summary-KPIs** dort in die Arbeitsliste springen (keine zweite Datenquelle; Tabellen-Zeilencap und CSV explizit genannt in `summaryDrillHint`).

## Warum das kanonisch bleibt

- Keine neuen Tabellen, keine neue Ist-Familie, keine Mahn-„Wahrheits“-Vereinheitlichung.
- Nur **Navigation + erklärende Texte** auf bestehenden Pfaden (`Routes.finance.openItems`, bestehende Query-Keys).

## Brücken / Grenzen (unverändert explizit)

- **Legacy-Dunning** bleibt separat gekennzeichnet; FARW4 führt kein automatisches Dunning-Mapping ein.
- **Aggregat vs. Tabellenzeilen:** `summaryDrillHint` weist auf den **eigenen Row-Cap** der Arbeitsliste und **CSV-Export** hin — weiterhin kein Collections-Produkt.

## Geänderte Artefakte

| Bereich | Änderung |
|---------|----------|
| `receivables-reporting/page.tsx` | Summary-Kacheln als `Link`; Strip `operationsStripDueSoon`; `summaryDrillHint` |
| `open-items/page.tsx` | FARW4-Kohärenzzeile |
| `src/i18n/messages/*` (8 Locales) | `financeReceivablesReporting.summaryDrillHint`, `operationsStripDueSoon`; `financeOpenItems.farw4ReportingDrillCoherence*` |

## Bewusst zurückgestellt

- Collections-Workflow-Engine, Scoring, Treasury, breites AR-Redesign.
- Weitere KPI-Kacheln auf Reporting mit komplexen kombinierten Filtern ohne eigenes JSON.

## Verifikation

- `npm run lint`, `npm run build`
- Manuell: Reporting → Summary-Kacheln klicken → Open Items mit/ohne `overdue=1`; Strip „Bald fällig“; Open Items FARW4-Zeile.
