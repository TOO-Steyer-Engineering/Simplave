# Company Vendor Payments – Rollout / Handover Completion (VPRH)

**Stand:** VPRH abgeschlossen

## Umgesetzte VPRH-Blöcke

| ID | Titel | Status |
|----|-------|--------|
| VPRH-01 | Master Rollout Guide | ✓ |
| VPRH-02 | Go-Live-Checkliste | ✓ |
| VPRH-03 | Troubleshooting | ✓ |
| VPRH-04 | In-App Operations Hinweise | ✓ |
| VPRH-05 | Readiness-/Rollout-Status | ✓ |
| VPRH-06 | Audit VPRH-Block | ✓ |
| VPRH-07 | Abschlussdokument | ✓ |
| VPRH-08 | Architektur-/Audit-Doku | ✓ |
| VPRH-09 | Abschlussprüfung | siehe unten |

## Geänderte / neue Dateien

- `docs/company/COMPANY_VENDOR_PAYMENTS_ROLLOUT_GUIDE.md` – neu
- `docs/company/COMPANY_VENDOR_PAYMENTS_GO_LIVE_CHECKLIST.md` – neu
- `docs/company/COMPANY_VENDOR_PAYMENTS_TROUBLESHOOTING.md` – neu
- `docs/company/COMPANY_VENDOR_PAYMENTS_ROLLOUT_HANDOVER_COMPLETION.md` – neu
- `src/components/company/VendorPaymentRunOperationsHint.tsx` – neu
- `src/components/company/VendorPaymentRolloutStatusCard.tsx` – neu
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/page.tsx` – VendorPaymentRunOperationsHint eingebunden
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-reporting/page.tsx` – VendorPaymentRolloutStatusCard, getPrimaryCompanyBankAccount
- `scripts/audit/company-banking-dependency-grep.mjs` – VPRH-Prüfungen
- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` – vprhOpsHint*, vendorPaymentRollout*

## Bewusst verbleibende WARNINGs

- Kein echter Bank-Upload; pain.001 nur Download
- Organisatorische Freigaben (Vier-Augen) nur dokumentarisch, nicht technisch

## Organisatorisch zu entscheiden

- Freigabe-Prozesse und -Verantwortliche
- Regelmäßige Prüfung offener Gaps
- Handover an Betrieb

## Verifikationsergebnisse (VPRH-09)

| Check | Ergebnis |
|-------|----------|
| npm run audit:company-banking | ✓ OK – alle VPRH-Checks bestanden |
| npm run test | ✓ OK – 1680 Tests bestanden |
| npm run build | ✓ OK – Next.js Production Build erfolgreich |
