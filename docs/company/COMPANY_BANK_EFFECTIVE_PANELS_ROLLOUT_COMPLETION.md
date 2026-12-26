# Company Bank Effective Panels Rollout – Completion

**Spec:** company_bank_effective_panels_rollout_v1  
**Datum:** 2026-03-22

## 1. Ziel

Die EffectiveBankAccountCard wurde auf allen real vorhandenen relevanten Finance-Dokument-Detailseiten ausgerollt. Ziel war eine konsistente Anzeige der wirksamen Firmenbankverbindung mit identischem Verhalten für Live-Auflösung, Snapshot-Freeze und Source-Badge.

## 2. Nicht-Ziele

- Keine neuen Migrationen
- Keine neuen Resolver oder Bank-Auflösungslogik
- Keine Nutzung von `tenant_settings.bank_*` in Dokumentresolvern
- Keine neuen Detailseiten oder Mock-Routen
- Keine Vendor/Customer-Bankdaten (fachlich separat)

## 3. Geänderte Dateien

| Datei | Änderung |
|-------|----------|
| `src/app/(main)/dashboard/finance/finance-core-credit-notes/[creditNoteId]/page.tsx` | getEffectiveCompanyContext, toEffectiveBankCardData, effectiveBank an CreditNoteDetailClient |
| `src/app/(main)/dashboard/finance/finance-core-credit-notes/[creditNoteId]/CreditNoteDetailClient.tsx` | EffectiveBankAccountCard, effectiveBank-Prop |
| `src/app/(main)/dashboard/finance/finance-core-dunning/[dunningId]/page.tsx` | getEffectiveCompanyContext, EffectiveBankAccountCard |
| `src/app/(main)/dashboard/finance/finance-core-delivery-notes/[deliveryNoteId]/page.tsx` | getEffectiveCompanyContext, EffectiveBankAccountCard |
| `src/app/(main)/dashboard/finance/finance-core-proforma-invoices/[proformaInvoiceId]/page.tsx` | getEffectiveCompanyContext, EffectiveBankAccountCard |
| `src/app/(main)/dashboard/finance/finance-core-receipts/[receiptId]/page.tsx` | getEffectiveCompanyContext, EffectiveBankAccountCard |
| `src/app/(main)/dashboard/finance/finance-core-payment-confirmations/[paymentConfirmationId]/page.tsx` | getEffectiveCompanyContext, EffectiveBankAccountCard |
| `src/app/(main)/dashboard/finance/finance-core-expense-receipts/[expenseReceiptId]/page.tsx` | getEffectiveCompanyContext, EffectiveBankAccountCard |
| `docs/company/COMPANY_BANK_TEMPLATE_SELECTION_AUDIT.md` | Abschnitt H erweitert, I ergänzt |
| `scripts/audit/company-bank-template-selection-grep.mjs` | Checks für EPR-Seiten ergänzt |

## 4. Umsetzungs-Matrix

| Dokumentart | Detailseite vorhanden | Panel umgesetzt | Consumer | Snapshot-Freeze relevant | Status |
|-------------|------------------------|-----------------|----------|---------------------------|--------|
| Invoice | ✓ | ✓ | invoice_pdf | ja | Vorhanden |
| Offer | ✓ | ✓ | quote_pdf | ja | Vorhanden |
| Credit Note | ✓ | ✓ | credit_note_pdf | ja | EPR umgesetzt |
| Dunning | ✓ | ✓ | dunning_pdf | ja | EPR umgesetzt |
| Delivery Note | ✓ | ✓ | delivery_note_pdf | ja | EPR umgesetzt |
| Proforma Invoice | ✓ | ✓ | proforma_invoice_pdf | ja | EPR umgesetzt |
| Receipt | ✓ | ✓ | receipt_pdf | ja | EPR umgesetzt |
| Payment Confirmation | ✓ | ✓ | payment_confirmation_pdf | ja | EPR umgesetzt |
| Expense Receipt | ✓ | ✓ | expense_receipt_pdf | ja | EPR umgesetzt |
| Order | ✓ (Listen-/Detailstruktur) | — | order_confirmation_pdf | ja | Nicht im Fokus dieses Pakets; Order-Detailseite hat anderen Kontext |
| customers/[customerId] | ✓ | — | — | — | Ausgenommen (Vendor/Customer-Banking) |

## 5. Umgesetzte EPR-Blöcke

- **EPR-01:** Ist-Zustand aller Finance-Dokument-Detailseiten erfasst
- **EPR-02:** EffectiveBankAccountCard auf allen relevanten Seiten
- **EPR-03:** Resolver-Vertrag je Seite (korrekter Consumer, Snapshot/Live, kein tenant_settings.bank_*)
- **EPR-04:** UI-Konsistenz analog zu Rechnung/Angebot (Card im Metadatenbereich)
- **EPR-05:** Tests – bestehende Tests unverändert; kein neuer Test in diesem Paket (minimale Änderungen)
- **EPR-06:** Audit-Dokument und -Skript aktualisiert
- **EPR-07:** Completion-Dokument mit Matrix erstellt
- **EPR-08:** Verifikation (audit, test, build) siehe unten

## 6. Bewusst nicht umgesetzt

- Order-Detailseite: fachlich anderer Kontext; Consumer order_confirmation_pdf existiert, Ausrollen ggf. eigenes Paket
- customer/vendor-Bankdaten: explizit ausgenommen
- Neue Tests: fokussiert auf minimale Änderung; Resolver-Wiring ist über bestehende effective-context-Logik abgedeckt

## 7. Prüfergebnisse

- `npm run audit:company-bank-template-selection`: **OK** – alle Checks bestanden (inkl. EPR-Seiten)
- `npm run test`: **OK** – 136 Test-Dateien bestanden
- `npm run build`: **OK** – Build erfolgreich
