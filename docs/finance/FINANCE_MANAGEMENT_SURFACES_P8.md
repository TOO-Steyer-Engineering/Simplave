# Document Creation and Management Surfaces (P8)

**Version:** 2026-03-10

## Verwaltungsflächen-Übersicht

| Dokumenttyp | Listenseite | Detail-Seite | Create/New | Navigation | Status |
|------------|------------|-------------|------------|-----------|--------|
| Offers | ✅ `/finance-core-offers` | ✅ `[offerId]` | ✅ `/new` | ✅ | Produktiv |
| Orders | ✅ `/finance-core-orders` | ✅ `[orderId]` (P2) | ✅ `/new` | ✅ | Produktiv |
| Invoices | ✅ `/finance-core-invoices` | ✅ `[invoiceId]` | ✅ `/new` | ✅ | Produktiv |
| Credit Notes | ✅ `/finance-core-credit-notes` (P3) | ✅ `[creditNoteId]` (P3) | ✅ `/new` (P6) | ✅ (P6) | Produktiv |
| Dunning | ❌ | ❌ | ❌ | ❌ | Library-ready (P7) |
| Delivery Notes | ❌ | ❌ | ❌ | ❌ | Library-ready (P7) |

## Vollständig verwaltbare Dokumenttypen

### Angebote (Offers)
- **Erstellen**: `/dashboard/finance/finance-core-offers/new`
- **Verwalten**: `/dashboard/finance/finance-core-offers`
- **Details**: `/dashboard/finance/finance-core-offers/[offerId]`
- **Permission**: `requireFinanceRead` (Liste), `requireFinanceWrite` (Create)

### Aufträge (Orders)
- **Erstellen**: `/dashboard/finance/finance-core-orders/new`
- **Verwalten**: `/dashboard/finance/finance-core-orders`
- **Details**: `/dashboard/finance/finance-core-orders/[orderId]`
- **Permission**: `requireFinanceRead` (Liste/Detail)

### Rechnungen (Invoices)
- **Erstellen**: `/dashboard/finance/finance-core-invoices/new`
- **Verwalten**: `/dashboard/finance/finance-core-invoices` + `/dashboard/finance/invoices`
- **Details**: `/dashboard/finance/invoices/[invoiceId]`
- **Permission**: `requireFinanceRead` (Liste/Detail)

### Gutschriften (Credit Notes)
- **Erstellen**: `/dashboard/finance/finance-core-credit-notes/new`
- **Verwalten**: `/dashboard/finance/finance-core-credit-notes`
- **Details**: `/dashboard/finance/finance-core-credit-notes/[creditNoteId]`
- **Permission**: `requireFinanceRead` (Liste/Detail), `requireFinanceWrite` (Create)

## Noch nicht verwaltbare Dokumenttypen

### Mahnungen (Dunning)
- **Status**: Library-ready (DocumentChainType, Consumer, Chain-Mapping registriert)
- **Fehlend**: DB-Tabelle, UI-Routen, Server Actions
- **Begründung**: Fachliche Anforderungen für Mahnungen erfordern Bezug zu überfälligen Rechnungen; UI-Implementierung bei konkretem Bedarf

### Lieferscheine (Delivery Notes)
- **Status**: Library-ready (DocumentChainType, Consumer, Chain-Mapping registriert)
- **Fehlend**: DB-Tabelle, UI-Routen, Server Actions
- **Begründung**: Lieferscheine erfordern Bezug zu Aufträgen/Bestellungen; UI-Implementierung bei konkretem Bedarf

## Navigationsstruktur Finance

```
Finance
├── Übersicht
├── Kunden
├── Lieferanten
├── Angebote          → /finance-core-offers
├── Aufträge          → /finance-core-orders
├── Rechnungen        → /finance-core-invoices
├── Gutschriften      → /finance-core-credit-notes
├── [Plus] Steuern
├── [Plus] Templates
├── [Plus] Benutzerdefinierte Felder
└── Audit-Log
```

## Keine Migration erforderlich

P8 erstellt keine neuen Datenbankänderungen.
