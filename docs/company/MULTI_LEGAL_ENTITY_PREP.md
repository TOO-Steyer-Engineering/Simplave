# Mehrrechtsträger-Vorbereitung (D11)

**Version:** 2026-03-08

## Regeln

### Default-Fall
- **Primary Legal Entity** ist der Standard-Rechtsträger für alle Company-Defaults.
- Ohne explizite Bindung wird immer der primäre Rechtsträger verwendet.

### Override-Fall
- **legal_entity_id** explizit gesetzt (z.B. am Projekt, Dokument) → dieser Rechtsträger gewinnt.
- Der Resolver lädt die Daten des angegebenen Rechtsträgers, sofern er zum Tenant gehört.

### Fallback-Fall
- Fehlende oder ungültige **legal_entity_id** → Fallback auf Primary Legal Entity.
- Warning: `invalidLegalEntityId`, `fallbackToPrimaryLegalEntity`.

## Schema-Vorbereitung

| Tabelle | Feld | Status | Zweck |
|---------|------|--------|-------|
| projects | legal_entity_id | optional | Projekt-Level Standard-Rechtsträger |
| finance_invoices | legal_entity_id | optional | Explizite Rechtsträger-Bindung für Rechnungen |

## Resolver-Verhalten

- `getEffectiveCompanyContext({ tenantId, consumer, legalEntityId })`:
  - legalEntityId gesetzt und gültig → Legal Entity aus dieser ID
  - legalEntityId ungültig/tenant-fremd → Fallback primary + Warning
  - legalEntityId nicht gesetzt → Primary Legal Entity

## Keine Ziele in D11

- Keine vollständige Multi-Entity-UI in allen Modulen
- Keine automatische Massenmigration bestehender Dokumente
- Kein Zwang, bestehende Single-Default-Consumer sofort umzubauen
