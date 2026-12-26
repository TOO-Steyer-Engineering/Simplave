# Vendor Payment Runs – SEPA/Export Operationalization (VPSO)

**Stand:** Nach Umsetzung von `company_vendor_payments_sepa_operationalization_v1.json`  
**Ziel:** Produktive SEPA-/Export-Stufe mit explizitem Export-Contract, Artefaktmodell, Readiness, Guardrails und Audit-Abdeckung.

---

## Umgesetzte Blöcke

| Block | Status | Kurzbeschreibung |
|-------|--------|-------------------|
| VPSO-01 | ✅ | Export-Contract und Artefaktmodell: vendor_payment_run_exports, EXPORT_ARTIFACT_TYPES |
| VPSO-02 | ✅ | Aktiver Datei-Export: generateExportArtifact, Export-Route aus Artefakt |
| VPSO-03 | ✅ | SEPA-CT Validierung: computeExportReadinessForSepaCt, strukturierte Reason-Codes |
| VPSO-04 | ✅ | UI: Export-Bereich mit letztem Artefakt, Checksumme, Generierungszeit |
| VPSO-05 | ✅ | Usage: vendorPaymentRunExportsLive/Snapshot in Buckets, Banking-UI |
| VPSO-06 | ✅ | Guardrails: Capability-Änderung blockiert bei Vendor-Payment-Refs |
| VPSO-07 | ✅ | Audit: VPSO-Checks, Abschnitt R in COMPANY_BANKING_DEPENDENCY_AUDIT |
| VPSO-08 | ✅ | Tests: Export-Contract, Buckets, Capability-Conflict |
| VPSO-09 | ✅ | Doku: Architektur erweitert, Completion-Dokument |
| VPSO-10 | ✅ | Abschlussprüfung |

---

## Geänderte / neue Dateien

### Migration
- `supabase/migrations/20260401120000_vendor_payment_run_exports.sql` – Export-Artefakt-Tabelle

### Typen und Service
- `src/lib/company/vendor-payment-run-types.ts` – EXPORT_ARTIFACT_TYPES, VendorPaymentRunExport
- `src/lib/company/vendor-payment-run-export.ts` – generateExportArtifact, getLastExportForRun, countExportsForRun
- `src/lib/company/vendor-payment-run-export-readiness.ts` – computeExportReadiness, Reason-Codes
- `src/lib/company/vendor-payment-run-service.ts` – markVendorPaymentRunExported erfordert Artefakt

### Usage und Guards
- `src/lib/company/company-bank-account-types.ts` – vendorPaymentRunExportsLive/Snapshot
- `src/lib/company/company-bank-usage.ts` – countVendorPaymentRunExportsLive/Snapshot
- `src/lib/company/company-bank-guards.ts` – evaluateCapabilityConflictForCapabilityUpdate

### UI und Actions
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/actions.ts` – generateVendorPaymentRunExportAction, Capability-Update-Guard
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/page.tsx` – lastExport
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx` – Export-Bereich, Generate-Button
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.json/route.ts` – Serve aus Artefakt

### Banking
- `src/app/(main)/company/banking/actions.ts` – Capability-Conflict-Check vor Update
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` – vendorPaymentRunExports im Tooltip

### I18n (8 Locales)
- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` – financeVendorPaymentRun, vendorPaymentRunExports, capabilityConflictVendorPaymentsOnUpdate

### Audit und Doku
- `scripts/audit/company-banking-dependency-grep.mjs` – VPSO-Checks
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` – Abschnitt R
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` – VPER/VPSO-Abschnitt
- `docs/company/COMPANY_VENDOR_PAYMENTS_EXPORT_OPERATIONALIZATION_COMPLETION.md` – dieses Dokument

### Tests
- `src/lib/company/__tests__/vendor-payment-run.test.ts` – VPSO Export-Contract-Tests
- `src/lib/company/__tests__/company-bank-usage-traceability.test.ts` – vendorPaymentRunExports in Mock

---

## WARNINGS / bewusst offen

| Punkt | Status |
|-------|--------|
| SEPA pain.001 XML-Export | **PREPARED** – nur Platzhalter-Eintrag, keine bankproduktive Datei |
| Bank-Upload / EBICS / PSD2 | **NICHT IMPLEMENTIERT** |
| Echter SEPA Credit Transfer | **NICHT IMPLEMENTIERT** |

---

## Prüfergebnisse

| Prüfung | Ergebnis |
|---------|----------|
| `npm run audit:company-banking` | ✅ Alle Checks bestanden |
| `npm run test` | ✅ 1570 Tests bestanden |
| `npm run build` | ✅ Build erfolgreich |

---

## Nächste sinnvolle Ausbaustufe

1. **SEPA pain.001-Generator:** Vollständige XML-Generierung für sepa_credit_transfer_pain_001_001_03
2. **Vendor IBAN/BIC-Validierung:** Strikt prüfen vor SEPA-Export
3. **Export-Historie-UI:** Alle Artefakte je Run auflisten (derzeit nur letztes)
