# P42b – Payment Confirmation Vorbereitung

**Status:** Vorbereitet, nicht parallel gestartet.

## Fachliche Definition

| Eigenschaft | Definition |
|------------|-----------|
| **Typ-Name** | `payment_confirmation` |
| **Label (de)** | Zahlungsbestätigung |
| **Zweck** | Bestätigung eines abgeschlossenen Zahlungsvorgangs, verknüpft mit Invoice |
| **Abgrenzung zu Receipt** | Receipt = allgemeine Empfangsquittung. Payment Confirmation = explizite Zuordnung zu einer Rechnung |
| **Abgrenzung zu Invoice** | Invoice fordert Zahlung. Payment Confirmation bestätigt Zahlungseingang |
| **Statusmodell** | `draft` → `confirmed` → `void` |
| **Pflichtfelder** | confirmation_number, amount_minor, currency_code, payment_date, payment_method, payer_name |
| **Optionale Felder** | invoice_id, reference_text, notes_internal, customer_id |
| **Signatur** | not_applicable |
| **Compliance** | standard |
| **Snapshot** | Standard-Regeln (confirmed → Snapshot) |
| **Attachments** | Optional |

## Erwartete Wiederverwendung

- Receipt-Patterns (List, Detail, Create)
- Invoice/Proforma Meta-Patterns
- Registry-Integration
- KPI-Aggregation
- Status-/Compliance-Patterns
- DocumentActionBar, DocumentAttachmentList, DocumentStatusBadge

## Risiken

- Gering: Enge Verwandtschaft zu Receipt minimiert Architekturrisiko
- Keine externe Abhängigkeit

## Empfohlene Reihenfolge

1. **Zuerst P42a (Expense Receipt) abschließen**
2. Danach P42b als eigenständige Produktivierungsphase starten
3. Keine gleichzeitige Vollumsetzung mit P42a

## Voraussetzung für Start

- P42a vollständig abgeschlossen (Build grün, Tests grün, Docs fertig)
- Keine offenen Regressionen
