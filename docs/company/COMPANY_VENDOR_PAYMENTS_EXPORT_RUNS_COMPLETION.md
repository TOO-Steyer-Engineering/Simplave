# Vendor Payment Runs – Completion (VPER Follow-up)

**Stand:** Nach Umsetzung von `company_vendor_payments_export_runs_followup_v1.json`  
**Ziel:** Operative Härtung der Vendor-Payment-Run-Grundlagen – Usage-Traceability, Audit, Tests, Dokumentation, Abschlussprüfung.

---

## Umgesetzte Blöcke

| Block | Status | Kurzbeschreibung |
|-------|--------|-------------------|
| VPER-07 | ✅ | Usage-Traceability: vendorPaymentRunsLive/Snapshot in company-bank-usage.ts, UI-Anzeige in Banking |
| VPER-09 | ✅ | Audit-Skript um VPER-Checks erweitert; COMPANY_BANKING_DEPENDENCY_AUDIT.md Abschnitt Q |
| VPER-10 | ✅ | Vitest-Tests für Statusvertrag, Buckets, Export-Struktur |
| VPER-11 | ✅ | COMPANY_BANKING_ARCHITECTURE.md erweitert; Completion-Dokument erstellt |
| VPER-12 | ✅ | Audit, Tests, Build ausgeführt – alle grün |
| SEPA-REPORT-CHECK | ✅ | Reifegrad explizit dokumentiert (WARNING: nur interner Export, kein SEPA/Bank) |

---

## Geänderte / neue Dateien

### VPER-07 (Usage)
- `src/lib/company/company-bank-account-types.ts` – Buckets vendorPaymentRunsLive, vendorPaymentRunsSnapshot; computeTotal/Live/SnapshotFromBuckets
- `src/lib/company/company-bank-usage.ts` – countVendorPaymentRunsLive, countVendorPaymentRunsSnapshot
- `src/app/(main)/company/banking/actions.ts` – UsageSummaryMap buckets erweitert
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` – vendorPaymentRuns in Usage-Tooltip
- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` – company.banking.usage.vendorPaymentRuns

### VPER-09 (Audit)
- `scripts/audit/company-banking-dependency-grep.mjs` – VPER-Checks (Migration, Service, Usage, Actions, UI, Export)
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` – Abschnitt Q

### VPER-10 (Tests)
- `src/lib/company/__tests__/vendor-payment-run.test.ts` – neu
- `src/lib/company/__tests__/company-bank-usage-traceability.test.ts` – Bucket um vendorPaymentRuns erweitert; Mock für vendor_payment_runs (vendorPaymentRunsCount) ergänzt

### VPER-11 (Doku)
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` – Vendor Payment Runs Abschnitt, Live/Snapshot-Tabellen
- `docs/company/COMPANY_VENDOR_PAYMENTS_EXPORT_RUNS_COMPLETION.md` – dieses Dokument

---

## WARNINGS / bewusst offen

| Punkt | Status | Erläuterung |
|-------|--------|-------------|
| SEPA Credit Transfer Export | **PREPARED ONLY** | Kein echter SEPA-XML-Export; Modell/Capabilities vorbereitet |
| SEPA Direct Debit Export | **PREPARED ONLY** | Kein produktiver DD-Export |
| Bankdatei-Generierung | **NICHT IMPLEMENTIERT** | Nur interner JSON-Export |
| Externer Bank-Upload | **NICHT IMPLEMENTIERT** | Kein EBICS, PSD2, pain.001/pain.008 |
| Usage reporting je Vendor Payment Run | **OK** | vendorPaymentRunsLive, vendorPaymentRunsSnapshot in Buckets |

---

## Prüfergebnisse

| Prüfung | Kommando | Ergebnis |
|---------|----------|----------|
| Audit | `npm run audit:company-banking` | ✅ Alle Checks bestanden |
| Tests | `npm run test` | ✅ (inkl. vendor-payment-run, company-bank-usage-traceability) |
| Build | `npm run build` | ✅ |

---

## Nächste sinnvolle Ausbaustufe

1. **SEPA-CT-Generator:** Wenn produktiver Dateiexport gewünscht – pain.001-Generierung, Format-Validierung
2. **EBICS/PSD2-Anbindung:** Nur bei explizitem Produktziel
3. **Vendor-Payment-Candidates:** Automatische Kandidaten aus offenen Rechnungen/AP (falls AP-Modell existiert)

---

## Klarstellung SEPA/Zahlungs-Export

**Derzeit produktiv:** Interner JSON-Export für validierte/exportierte Runs. Metadaten, Konto, Items, Summen, Disclaimer.

**Nicht produktiv:** SEPA Credit Transfer, SEPA Direct Debit, Bankdatei-Generierung, externer Upload, produktives Payment-Rail.
