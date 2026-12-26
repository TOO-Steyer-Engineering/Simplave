# Dunning and Delivery Note Productization (P15)

**Version:** 2026-03-10

## Migration

**Datei:** `supabase/migrations/20260310150000_finance_dunning_delivery_notes.sql`

### Tabelle `finance.dunning_notices`

| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | UUID | Primary Key |
| tenant_id | UUID | FK → tenants |
| dunning_number | TEXT | Eindeutige Mahnnummer |
| status | TEXT | draft, sent, paid, void |
| dunning_level | INTEGER | 1–3 (Mahnstufe) |
| invoice_id | UUID | FK → finance.invoices (Bezugsrechnung) |
| customer_id | UUID | FK → finance.customers |
| outstanding_amount_minor | BIGINT | Offener Betrag in Cent |
| fee_amount_minor | BIGINT | Mahngebühr in Cent |
| due_date | DATE | Fälligkeitsdatum |
| legal_entity_id | UUID | FK → legal_entities |
| company_snapshot | JSONB | Absender-Snapshot |

### Tabelle `finance.delivery_notes`

| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | UUID | Primary Key |
| tenant_id | UUID | FK → tenants |
| delivery_note_number | TEXT | Lieferscheinnummer |
| status | TEXT | draft, finalized, void |
| order_id | UUID | FK → finance.orders (optional) |
| customer_id | UUID | FK → finance.customers |
| delivery_date | DATE | Lieferdatum |
| shipping_address | TEXT | Lieferadresse |
| legal_entity_id | UUID | FK → legal_entities |
| company_snapshot | JSONB | Absender-Snapshot |

## UI-Routen

| Route | Funktion |
|-------|---------|
| `/finance-core-dunning` | Mahnungen-Listenseite |
| `/finance-core-delivery-notes` | Lieferscheine-Listenseite |

## Navigation

- `Routes.finance.dunning` + `nav.dunning` in 8 Sprachen
- `Routes.finance.deliveryNotes` + `nav.deliveryNotes` in 8 Sprachen

## Capability-Matrix

| Capability | Dunning | Delivery Notes |
|-----------|---------|---------------|
| DB-Tabelle | ✅ | ✅ |
| Listenseite | ✅ | ✅ |
| Navigation | ✅ | ✅ |
| Status-Badge | ✅ | ✅ |
| Filter (Suche, Status) | ✅ | ✅ |
| i18n (8 Sprachen) | ✅ | ✅ |
| Permission | ✅ requireFinanceRead | ✅ requireFinanceRead |
| ChainType | ✅ (P7) | ✅ (P7) |
| Consumer | ✅ (P7) | ✅ (P7) |
| Detail-Seite | ⏳ | ⏳ |
| Create-Flow | ⏳ | ⏳ |
| PDF | ⏳ | ⏳ |
| Mail | ⏳ (Mahnversand) | ❌ (intern) |
