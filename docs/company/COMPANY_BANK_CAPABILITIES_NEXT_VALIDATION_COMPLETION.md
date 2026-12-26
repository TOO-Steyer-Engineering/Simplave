# Company Bank Capabilities Next Validation – Completion (CBNV-03 bis CBNV-10)

**Stand:** Umsetzung gemäß `company_banking_capabilities_next_block_v3.json`  
**Ziel:** Offene Restarbeiten CBNV-03 bis CBNV-10 vollständig umsetzen; CBNV-02-Validierung bleibt erhalten und wird in UI, Guards, Readiness, Resolver, Audit, Tests und Abschlussdoku verdrahtet.

---

## Umgesetzte Blöcke

| Block | Titel | Status |
|-------|-------|--------|
| CBNV-03 | UI Payment-/Export-Profilbereich schärfen | OK |
| CBNV-04 | Delete/Deactivate-Guards um Capability-Konflikte | OK |
| CBNV-05 | Readiness-Reporting je Verwendungszweck | OK |
| CBNV-06 | Resolver- und Payment-Zweck-Grenzen | OK |
| CBNV-07 | Audit verschärfen | OK |
| CBNV-08 | Tests für Readiness und Guards | OK |
| CBNV-09 | Completion-Dokument erstellen | OK |
| CBNV-10 | Abschlussprüfung | OK |

---

## Geänderte/Neue Dateien

| Datei | Änderung |
|-------|----------|
| `src/lib/company/company-bank-capabilities-types.ts` | EXPORT_PROFILE_CODES: camptix_standard, camptix_b2b, camptix_custom, manual; PAYMENT_REFERENCE_RULES: invoice_number, invoice_id, custom, none; REMITTANCE_RULES: structured, unstructured, hybrid, none |
| `src/app/(main)/company/banking/CompanyBankingClient.tsx` | Dropdowns für Export-/Payment-/Remittance-Felder, Badges, Readiness-Zeile, Hinweis preparedNoActiveExport |
| `src/app/(main)/company/banking/actions.ts` | readinessMap, Capability-Konflikt-Guards bei Delete/Deactivate |
| `src/lib/company/company-bank-readiness.ts` | **Neu:** computeReadinessForAccount, Status ready/warning/blocked/not_applicable je Zweck |
| `src/lib/company/company-bank-purpose-matrix.ts` | **Neu:** checkAllowedForCustomerDocuments, checkAllowedForVendorPayments, checkAllowedForSepaCreditTransfer, checkAllowedForSepaDirectDebit, checkExportProfileSet |
| `src/lib/company/company-bank-guards.ts` | evaluateCapabilityConflictForDelete, evaluateCapabilityConflictForDeactivate, capabilityConflictCustomerDocuments, capabilityConflictVendorPayments |
| `src/lib/company/effective-context.ts` | Kommentar Alignierung mit Zweck-Matrix |
| `src/i18n/messages/{de,en,es,it,nl,pl,ru,fr}.ts` | Capabilities-Labels, readiness, preparedNoActiveExport, neue Error-Keys |
| `scripts/audit/company-banking-dependency-grep.mjs` | CBNV-03 bis CBNV-07 Checks |
| `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` | Abschnitt P – CBNV-03 bis CBNV-06 |
| `src/lib/company/__tests__/company-bank-capabilities.test.ts` | CBNV-08: Enum-Validierung |
| `src/lib/company/__tests__/company-bank-capabilities-readiness.test.ts` | **Neu:** Readiness-Tests |
| `src/lib/company/__tests__/company-bank-purpose-matrix.test.ts` | **Neu:** Zweck-Matrix-Tests |
| `src/lib/company/__tests__/company-bank-operations-hardening.test.ts` | CBNV-08: Capability-Konflikt-Guard-Tests |

---

## Entscheidungen

1. **Exportprofil-Readiness:** Status `warning` mit Reason `prepared_only`, solange kein aktiver Dateiexport existiert (`HAS_ACTIVE_FILE_EXPORT = false`). Exportprofil wird nicht fälschlich als vollständig operativ dargestellt.

2. **Zweck-Matrix:** Zentrale technische Regel in `company-bank-purpose-matrix.ts`. effective-context behält bestehende `checkAccountAllowedForCustomerDocs`-Logik; dokumentiert Alignierung mit Zweck-Matrix.

3. **Capability-Konflikte:** Delete/Deactivate blockiert bei (a) can_use_for_customer_documents=true und dokumentrelevante Referenzen; (b) can_use_for_vendor_payments=true und (export/SEPA) und Readiness vendorPayments/exportProfile ready/warning.

4. **Keine Fake-Flows:** Kein produktiver Vendor-Payment-Resolver, kein SEPA-Dateiexport. Nur Prüf-Helfer und Readiness-Modell; UI kennzeichnet „Vorbereitet – derzeit kein aktiver Dateiexport“.

---

## Verbleibende WARNINGs / Grenzen

| Thema | Status | Hinweis |
|-------|--------|---------|
| SEPA-Dateiexport | WARNING | Kein echter SEPA-XML-Export im Repo; Modell und Capabilities vorbereitet. |
| Vendor-Payment-Batches | WARNING | Keine produktiven Vendor-Payment-Flows; Readiness und Guards vorbereitet. |
| DB-Migration für alte Enum-Werte | — | Bestehende Werte (z. B. none, sepa_credit_transfer in export_profile_code) werden beim Laden zu null normalisiert (parseExportProfileCode). Kein Datenverlust; UI zeigt „Kein Exportprofil“. |

---

## Prüfergebnisse (CBNV-10)

| Prüfung | Befehl | Ergebnis |
|---------|--------|----------|
| Audit | `npm run audit:company-banking` | OK |
| Tests | `npm run test` | OK |
| Build | `npm run build` | OK |

---

## Abschluss

CBNV-03 bis CBNV-10 sind umgesetzt. Echter SEPA-/Dateiexport und produktive Vendor-Payment-Flows existieren weiterhin nicht; die Architektur ist vorbereitet und konsistent dokumentiert.
