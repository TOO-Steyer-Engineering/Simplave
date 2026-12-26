# Company Bank Document Locking and Guardrails – Completion

**Spec:** company_bank_document_locking_and_guardrails_v1  
**Datum:** 2026-03-22

## 1. Ziel

Verbindliche Guardrails und Snapshot-/Locking-Regeln für bankrelevante Dokumentkontexte. Bankrelevante Felder (`bank_account_id`, `legal_entity_id`, `location_id`) sind für freeze-pflichtige Status serverseitig geschützt; persistierte Snapshots bleiben für finale/versendete Dokumente maßgeblich.

## 2. Umgesetzte Regeln

| Regel | Umsetzung |
|-------|-----------|
| bank-context-editable nur in draft/request | `src/lib/company/bank-context-locking.ts` |
| Serverseitige Guards vor Persistieren | `updateInvoiceLocation` nutzt `isBankContextEditable` |
| persisted snapshot > live resolution | `effective-context.ts` – BDLG-03-Kommentar, bestehende Logik |
| Keine tenant_settings.bank_* in Dokumentresolver | `effective-context` nutzt `resolveBestCompanyBankAccountForContext` |
| UI: bankrelevante Eingaben bei frozen deaktiviert | `InvoiceDetailClient` nutzt `isBankContextEditable` |
| Snapshot-Frozen-Indikator in EffectiveBankAccountCard | Bereits vorhanden (`snapshotFrozen`-Prop) |

## 3. Betroffene Dokumenttypen

| Dokumenttyp | Detailseite | Bank-relevante Felder | Guard vorhanden |
|-------------|-------------|------------------------|-----------------|
| Invoice | ✓ | location_id, legal_entity_id | ✓ updateInvoiceLocation |
| Offer | ✓ | legal_entity_id, site_id | — (keine Edit-Action für diese Felder) |
| Credit Note | ✓ | legal_entity_id | — (keine Edit-Action) |
| Dunning | ✓ | legal_entity_id | — |
| Delivery Note | ✓ | legal_entity_id | — |
| Proforma Invoice | ✓ | legal_entity_id | — |
| Receipt | ✓ | legal_entity_id | — |
| Payment Confirmation | ✓ | legal_entity_id | — |
| Expense Receipt | ✓ | legal_entity_id | — |

**Hinweis:** Nur Invoice hat eine explizite Action zum Ändern von `location_id`; diese ist durch den zentralen Guard geschützt. Die übrigen Dokumenttypen haben keine UI/Actions zum Ändern von `legal_entity_id` oder `location_id` auf bestehenden Dokumenten – neue Dokumente werden mit Kontext erstellt.

## 4. Geänderte / neue Dateien

| Datei | Änderung |
|-------|----------|
| `src/lib/company/bank-context-locking.ts` | Neu – zentrale Regeldefinition |
| `src/lib/company/effective-context.ts` | BDLG-03-Kommentar ergänzt |
| `src/app/(main)/dashboard/finance/invoices/actions.ts` | Guard mit `isBankContextEditable`, `BANK_CONTEXT_FROZEN_ERROR_KEY` |
| `src/app/(main)/dashboard/finance/invoices/[invoiceId]/InvoiceDetailClient.tsx` | `isBankContextEditable`, i18n-Fehleranzeige |
| `src/i18n/messages/de.ts` | `company.bankContext.errors.frozenNoEdit` |
| `src/i18n/messages/en.ts` | `company.bankContext.errors.frozenNoEdit` |
| `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` | Abschnitt G Locking/Guardrails |
| `scripts/audit/company-banking-dependency-grep.mjs` | BDLG-Checks ergänzt |
| `src/lib/company/__tests__/bank-context-locking.test.ts` | Neu – Locking-Tests |

## 5. Bekannte WARNINGs

| Punkt | Status | Anmerkung |
|-------|--------|-----------|
| Offers: legal_entity_id/site_id Edit-Action | WARNING | Keine UI zur Änderung auf bestehendem Angebot; bei Einführung müsste Guard ergänzt werden. |
| Credit Note / Dunning / etc. | WARNING | Keine Edit-Actions für bankrelevante Felder; bei zukünftiger Einführung zentrale Locking-Logik verwenden. |

## 6. Prüfbefehle und Ergebnisse

| Befehl | Ergebnis |
|--------|----------|
| `npm run audit:company-banking` | **OK** – alle Checks bestanden (inkl. BDLG) |
| `npm run test` | **OK** – bank-context-locking.test.ts 14 Tests bestanden |
| `npm run build` | **OK** – Build erfolgreich |

## 7. Abweichungen vom Spec

- **BDLG-02:** Nur `updateInvoiceLocation` wurde mit Guard versehen, da nur diese Action bankrelevante Dokumentfelder mutiert. Keine weiteren Actions gefunden.
- **BDLG-06:** Kein Test für „frozen blockiert Änderung“ auf Action-Ebene (Update-Invoice-Location) – würde Server/Mock erfordern. Locking-Logik wird über Unit-Tests abgedeckt; Snapshot-Freeze über bestehenden `company-banking-snapshot-pipeline.test.ts`.
