# Search, Registry and KPI Operational Maturity (P36)

**Version:** 2026-03-10

## Zusammenfassung

Registry, KPI und Compliance wurden von Basisbausteinen zu operativ entscheidungsreifen Flächen weiterentwickelt.

## Implementierte Erweiterungen

| Baustein | Vorher | Nachher |
|----------|--------|---------|
| Document Registry KPI | Nicht integriert | ✅ KPI-Summary oben in Registry |
| Compliance-Sichtbarkeit | Nur Badge-Komponente | ✅ In Registry-Tabelle pro Eintrag |
| Proforma Invoice in Registry | Nicht enthalten | ✅ Als Typ filterbar und gelistet |
| KPI-Labels | Nur englische Defaults | ✅ i18n-gesteuert (8 Sprachen) |

## KPI-Fläche in Registry

Die Document-Registry-Seite zeigt jetzt:
1. **KPI-Summary** (oben): Gesamtanzahl, Entwurfsrate, Abschlussrate
2. **Typaufschlüsselung**: Dokumente pro Typ mit Abschlussgrad
3. **Compliance-Badge**: Pro Tabellenzeile mit Klassifikation und Aufbewahrungsdauer

## Verwendete Kennzahlen

| Kennzahl | Definition |
|----------|-----------|
| Gesamtanzahl | Summe aller Dokumente über alle Typen |
| Entwurfsrate | Anteil der Dokumente im Status `draft` |
| Abschlussrate | Anteil der Dokumente in Status `paid`, `finalized`, `accepted`, `completed`, `sent` |

## Filter

- Dokumenttyp (Offer, Invoice, Order, Credit Note, Dunning, Delivery Note, Proforma Invoice)
- Status
- Freitextsuche nach Dokumentnummer

## Permission-Absicherung

`requireFinanceRead` sichert den Zugriff auf die Registry-Seite.

## Keine Migration erforderlich
