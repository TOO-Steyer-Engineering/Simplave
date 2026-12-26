# Document Audit Timeline Rules (D26)

**Version:** 2026-03-08

## Zweck

Wichtige Dokumentereignisse werden für Nutzer nachvollziehbar als Timeline dargestellt.
Die Timeline erfindet keine Businessregeln neu, sondern macht bestehende Zustands- und Entscheidungsdaten transparent.

## Timeline-Elemente

| Event | Quelle | Verfügbarkeit |
|-------|--------|---------------|
| Dokument erstellt | `created_at` | Immer |
| Snapshot erstellt | `company_snapshot IS NOT NULL` | Ab Status ≥ sent |
| Status geändert | Status-Feld + sent_at | Aus aktuellem Status ableitbar |
| Versand durchgeführt | `sent_at` | Wenn vorhanden |
| Revision erzeugt | `revision_number > 1`, `parent_document_id` | Wenn Revision > 1 |
| Rechtsträger zugeordnet | `legal_entity_id IS NOT NULL` | Wenn zugeordnet |

## UI-Regeln

- Chronologische Reihenfolge (älteste zuerst)
- Fehlende Daten: reduzierte Timeline statt Fehler
- Einheitliche, übersetzbare Status-/Quell-Labels
- Keine technischen IDs in der Nutzeransicht, nur Kurzreferenzen

## Datenregeln

- Keine neue Persistenz nötig – alle Daten sind aus bestehenden Feldern rekonstruierbar
- Heuristisch abgeleitete Events (z.B. "Snapshot erstellt" aus Snapshot-Präsenz) werden als solche nicht gesondert markiert
- Verlässliche Events: created_at, sent_at, status
- Heuristische Events: Snapshot-Erstellung (aus Snapshot-Präsenz abgeleitet)
