# Document Registry and Hub Consolidation (P16)

**Version:** 2026-03-10

## Konzept

Die Document Registry ist eine zentrale, modulübergreifende Übersichtsseite für alle Finance-Dokumenttypen. Sie aggregiert Daten aus den einzelnen Dokumenttabellen in eine einheitliche, filterbare Ansicht.

## Route

`/dashboard/finance/document-registry`

## Features

| Feature | Status |
|---------|--------|
| Aggregation über 6 Dokumenttypen | ✅ |
| Filter nach Dokumenttyp | ✅ |
| Suche nach Dokumentnummer | ✅ |
| Status-Badge (DocumentStatusBadge) | ✅ |
| Verlinkung zu Detail-Seiten | ✅ |
| Chronologische Sortierung | ✅ |
| Permission-Guard (requireFinanceRead) | ✅ |
| Navigation | ✅ |
| i18n (8 Sprachen) | ✅ |

## Abgedeckte Dokumenttypen

| Typ | Tabelle | Detail-Link |
|-----|---------|-------------|
| Offer | finance.offers | `/finance-core-offers/[id]` |
| Invoice | finance_invoices | `/finance/invoices/[id]` |
| Order | finance.orders | `/finance-core-orders/[id]` |
| Credit Note | finance.credit_notes | `/finance-core-credit-notes/[id]` |
| Dunning | finance.dunning_notices | `/finance-core-dunning` |
| Delivery Note | finance.delivery_notes | `/finance-core-delivery-notes` |

## Navigation

```
Finance
├── ...
├── Lieferscheine
├── Dokumenten-Registry    ← NEU
├── Audit-Log
└── [Plus] ...
```

## Design-Entscheidungen

- **Keine separate Sammelseite**: Die Registry erweitert den bestehenden Finance-Bereich
- **Serverseitige Aggregation**: Queries direkt an die jeweiligen Tabellen
- **Kein eigenes Datenmodell**: Keine neue Tabelle, nur Aggregation bestehender Daten
- **Verlinkung statt Duplikation**: Klick führt zur bestehenden Detail-Seite

## Keine Migration erforderlich

P16 aggregiert nur bestehende Daten.
