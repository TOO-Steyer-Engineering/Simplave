# FSEQ: Finance-Dokumenttypen – Sequence-Runtime (Abschlussdokumentation)

Bezug: `cursor_finance_document_types_sequence_runtime_completion.json` (FSEQ-01–FSEQ-10).

## FSEQ-01 / FSEQ-02 – Typen und Vergabepunkte

| Dokumenttyp | DB-Tabelle (Schema) | Nummerfeld | Sequence-`type` (core) | Vergabezeitpunkt |
|-------------|---------------------|------------|-------------------------|------------------|
| Rechnung (Core) | `finance.invoices` | `invoice_number` | `invoice` | `assignInvoiceNumber` / `finance_next_invoice_number` (Core-Sequenz bevorzugt, sonst Legacy-Zähler) |
| Angebot | `finance.offers` | `offer_number` | `offer` | Beim Senden (`setOfferStatusSent`), falls noch leer |
| Auftrag | `finance.orders` | `order_number` | `order` | Beim Anlegen (`createOrder` Server Action) |
| Mahnung | `finance.dunning_notices` | `dunning_number` | `dunning` | Beim Anlegen (`createDunningNotice`) |
| Lieferschein | `finance.delivery_notes` | `delivery_note_number` | `delivery_note` | Beim Anlegen (`createDeliveryNote`) |
| Gutschrift | `finance.credit_notes` | `credit_note_number` | `credit_note` | Beim Anlegen (`createCreditNote`) |
| Quittung | `finance.receipts` | `receipt_number` | `receipt` | Beim Anlegen (`createReceipt`), optional manuell |
| Ausgabenbeleg | `finance.expense_receipts` | `expense_number` | `expense_receipt` | Beim Anlegen (`createExpenseReceipt`), optional manuell |
| Zahlungsbestätigung | `finance.payment_confirmations` | `confirmation_number` | `payment_confirmation` | Beim Anlegen (`createPaymentConfirmation`), optional manuell |
| Proforma | `finance.proforma_invoices` (geplant) | `proforma_number` | `proforma_invoice` | *Noch keine produktive Create-Migration/UI in diesem Repo – Typ in Konstanten/DB-Check vorhanden.* |

## FSEQ-03 – Konstanten

`FINANCE_SEQUENCE_TYPES` in `src/lib/sequences/constants.ts` deckt alle produktiv angebundenen Typen ab.

## FSEQ-04 / FSEQ-05 – Umsetzung

- Zentrale Hilfe: `resolveFinanceDocumentNumber` / `deterministicFinanceNumberFallback` in `src/lib/sequences/finance-document-sequence.ts` (nutzt `nextSequenceNumberOrFallback` → `try_next_core_sequence_number`).
- Neue Create-Flows: `finance-core-orders/new`, `finance-core-dunning/new`, `finance-core-delivery-notes/new`, `finance-core-credit-notes/new` (jeweils `actions.ts` + Formular).

## FSEQ-06 – Altlogik

- Rechnungen: bewusst `finance_next_invoice_number` (Core + Legacy-Fallback) unverändert.
- Mahnung/Lieferschein: frühere RLS nur `app.tenant_id` → Migration `20260322200000_finance_dunning_delivery_rls_finance_role.sql` auf `current_tenant_id()` + `has_finance_role()` wie `finance.orders`.

## FSEQ-07 – Templates

`document.number` in `document-template-integration.ts`: Kommentar verweist auf persistierte Runtime (Sequenzen/RPCs), nicht auf isolierte Preview-Logik.

## FSEQ-08 – Fallback

Kein aktiver Nummernkreis: `nextSequenceNumberOrFallback` liefert deterministischen Fallback (`PREFIX-YYYY-XXXXXXXX`), kein Throw.

## FSEQ-09 – Tests

- `src/lib/sequences/finance-document-sequence.test.ts` (explizit, RPC, Fallback).
- `src/lib/sequences/constants.test.ts` (bestehend).

## FSEQ-10 – Manuelle Checks (Kurz)

- Auftrag / Mahnung / Lieferschein / Gutschrift neu anlegen mit leerer Nummer → Wert aus Sequenz oder Fallback.
- Quittung / Zahlungsbestätigung / Ausgabenbeleg ohne Nummernfeld → automatische Vergabe.
- Optional: gleiche Flows mit manuell gesetzter Nummer (Override).

## Build / Migration

- `npm run build`
- Migration `20260322200000_*` auf Ziel-DB anwenden (`db push` / CI).

## Abschluss / Verifikation / Proforma-Tracking

Siehe **`FCL_FINANCE_SEQUENCES_CLOSURE_VERIFICATION_PROFORMA.md`** (FCL-01–05): Ziel-DB-Ausrollung, manuelle E2E-Checkliste, Template-Konsistenz, expliziter Proforma-Restfall, Gesamtstatus.
