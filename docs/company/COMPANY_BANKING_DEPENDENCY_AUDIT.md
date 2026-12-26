# Company Banking – Dependency Audit (RB-02)

Stand: manuell/automatisiert geprüft im Rahmen der Restarbeiten **company_banking_v2_restarbeiten_only**.  
Status: **OK** = fachlich/technisch konsistent, **WARNING** = bewusste technische Schuld oder Grenzfälle, **ERROR** = Regelverletzung oder Blocker.

**Nachprüfung (npm):** `npm run audit:company-banking`

---

## A — Direkte produktive Nutzung von `tenant_settings.bank_*` (Legacy)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| A1 | `getCompanyDefaults` liest **keine** `tenant_settings.bank_*`; nur `getPrimaryCompanyBankAccount`. | **OK** | `src/lib/company/defaults.ts` (LGR-Cutover). |
| A2 | Profil-Ladung nutzt **keine** Legacy-Bankfelder mehr; nur kanonisches Primärkonto oder null. | **OK** | `src/app/(main)/company/profile/actions.ts` (LGR-02). |
| A3 | Idempotenter SQL-Bootstrap aus `tenant_settings` / `hr_core_legal_entities` in die kanonische Tabelle (einmalig). | **OK** | `supabase/migrations/20260324121500_company_bank_accounts.sql`. |
| A4 | Keine produktive App-Nutzung von `tenant_settings.bank_*` oder `hr_core_legal_entities.bank_*`. Spalten fachlich deprecated (LGR-04). | **OK** | Migration `20260324160000_company_bank_legacy_deprecate.sql`. |

---

## B — `bank_account_id`-Consumer / Effective-Context ohne zentrale Resolver-Nutzung

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| B1 | `getEffectiveCompanyContext` wendet bei `bank_account_id`-Override `getCompanyBankAccountById` an; sonst `resolveBestCompanyBankAccountForContext` (Priorität explicit → location → legal entity → company). | **OK** | `src/lib/company/effective-context.ts`, `src/lib/company/company-banking.ts`. |
| B2 | `buildCompanySnapshotForConsumer` / `getSnapshotOrEffectiveContext` delegieren ausschließlich über `getEffectiveCompanyContext`. | **OK** | `src/lib/company/snapshot.ts`. |
| B3 | Dokument-Kette `getDocumentRenderContext` ruft `getSnapshotOrEffectiveContext` auf (kein paralleles Ad-hoc-Banking). | **OK** | `src/lib/company/document-chain.ts`. |

---

## C — Company-UI (nur kanonische Quelle)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| C1 | `/company/banking` nutzt ausschließlich `company_bank_accounts` (Loader + CRUD). | **OK** | `src/app/(main)/company/banking/page.tsx`, `actions.ts`, `CompanyBankingClient.tsx`. |
| C2 | Unternehmensprofil zeigt nur kanonische Bank aus `company_bank_accounts`. Ohne Primärkonto: leerer Zustand + Link zu `/company/banking`. | **OK** | `CompanyProfileForm.tsx`, `profile/actions.ts` (LGR-02). |
| C3 | Rechtsträger-UI enthält **keine** Bank-Inputs mehr; nur Hinweis auf zentrale Pflege unter `/company/banking`. | **OK** | `CompanyLegalEntitiesClient.tsx` (LGR-03). |

---

## D — i18n Company-Banking (DE / EN / ES / IT / NL / RU / PL / FR)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| D1 | Block `company.banking` (inkl. `bankingDesc`, Formular, Fehlercodes) in allen acht Locale-Dateien vorhanden (`bankingDesc` als Suchanker). | **OK** | `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts`. |
| D2 | Hardcodes ausschließlich über bestehende i18n-Keys (keine neuen UI-Strings in dieser Runde). | **OK** | — |

---

## E — Dokumenttypen / Snapshot-Builder / Render-Pipelines: Bank stabil, `location_id`-Durchreichung

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| E1 | Persistierter `company_snapshot` auf Dokumenten: bei gültigem Snapshot wird Bank eingefroren, kein stiller Live-Resolver (siehe Tests). | **OK** | `src/lib/company/snapshot.ts`, Tests unter `src/lib/company/__tests__/company-banking-snapshot-pipeline.test.ts`. |
| E2 | `getDocumentRenderContext` reicht `locationId` an `getSnapshotOrEffectiveContext` durch (Pipeline-Ende vorbereitet). | **OK** | `src/lib/company/document-chain.ts`, `document-render-pipeline.ts`, Test `document-chain-location-pass-through.test.ts`. |
| E3 | **`public.finance_invoices`:** Spalte **`location_id`** (uuid NULL, FK → `public.locations`) ergänzt; Invoice-Actions, PDF-Export und Entwurfs-UI reichen `locationId` an `buildCompanySnapshotForConsumer` / effektiven Kontext durch, wenn gesetzt. | **OK** | Migration `supabase/migrations/20260318103000_finance_invoices_location_id.sql`, Validierung `src/lib/company/invoice-location-context.ts`, `src/app/(main)/dashboard/finance/invoices/actions.ts`, `src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts`, `src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx`, `InvoiceDetailClient.tsx`. |
| E4 | **Angebote (`finance.offers`):** `site_id` → **`core.sites.location_id`** → **`public.locations`**. `setOfferStatusSent` löst Standort nur über diese FK-Kette auf und übergibt `locationId` an `buildCompanySnapshotForConsumer`, wenn gesetzt; sonst unveränderte Resolver-Fallbacks (kein Fake-Standort). Pflege: **`/settings/modules/finance/sites`**. | **OK** | Migration `supabase/migrations/20260319143000_core_sites_location_id.sql`, `src/lib/company/site-location-resolve.ts`, `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts`, UI `src/app/(main)/settings/modules/finance/sites/*`. |

---

## F — ComingSoon / Placeholder / Dummy / Alt-UI im Company-Banking-Bereich

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| F1 | Keine `ComingSoon`- oder Dummy-Sektionen in `/company/banking`. | **OK** | `src/app/(main)/company/banking/*`. |
| F2 | `selectPlaceholder` ist i18n (`company.banking.form.selectPlaceholder`), kein technischer Platzhalter-Code. | **OK** | `CompanyBankingClient.tsx`. |

---

## G — Locking/Guardrails (BDLG)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| G1 | Zentrale Regeldefinition für bank-context-editable vs. frozen. | **OK** | `src/lib/company/bank-context-locking.ts` — `isBankContextEditable`, `isBankContextFrozen`. |
| G2 | Serverseitiger Guard für `updateInvoiceLocation`: blockiert bei frozen Status. | **OK** | `src/app/(main)/dashboard/finance/invoices/actions.ts` — nutzt `isBankContextEditable`, `BANK_CONTEXT_FROZEN_ERROR_KEY`. |
| G3 | Keine weiteren dokumentseitigen Mutationspfade für `bank_account_id`/`legal_entity_id`/`location_id` identifiziert (Credit Note, Dunning, etc. haben keine Edit-Actions für diese Felder). | **OK** | Stichprobe finance/*/actions.ts. |
| G4 | effective-context: persisted snapshot > live resolution für frozen Dokumente dokumentiert. | **OK** | `src/lib/company/effective-context.ts` — BDLG-03-Kommentar. |
| G5 | UI: Standort-Editor nur bei bank-context-editable. | **OK** | `InvoiceDetailClient.tsx` — `isBankContextEditable`. |
| G6 | EffectiveBankAccountCard zeigt `snapshotFrozen` bei eingefrorenem Kontext. | **OK** | `EffectiveBankAccountCard.tsx`. |
| G7 | Serverseitiger Guard für `updateInvoiceBankAccount`: blockiert bei frozen Status; validiert aktives Konto und Tenant. | **OK** | `src/app/(main)/dashboard/finance/invoices/actions.ts` — `updateInvoiceBankAccount`. |

---

## H — Per-document bank override (DBO)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| H1 | **`public.finance_invoices.bank_account_id`** nullable UUID, FK → `company_bank_accounts`, Tenant-Trigger. | **OK** | Migration `supabase/migrations/20260324130000_finance_invoices_bank_account_id.sql`. |
| H2 | Invoice-Detail-UI: CompanyBankSelector bei draft; nur wenn `isBankContextEditable`. | **OK** | `src/app/(main)/dashboard/finance/invoices/[invoiceId]/InvoiceDetailClient.tsx`, `page.tsx`. |
| H3 | Server-Guard: `updateInvoiceBankAccount` prüft Tenant, aktiv, `isBankContextEditable`. | **OK** | `src/app/(main)/dashboard/finance/invoices/actions.ts`. |
| H4 | Snapshot/PDF: `buildCompanySnapshotForConsumer` und `getSnapshotOrEffectiveContext` reichen `bankAccountId` durch; persisted Snapshot hat Vorrang. | **OK** | `src/lib/company/snapshot.ts`, `setInvoiceStatusSent`, `export.pdf/route.ts`. |
| H5 | Keine `tenant_settings.bank_*`-Nutzung im Dokumentresolver. | **OK** | `effective-context.ts` nutzt nur `overrideData.bank_account_id` und `resolveBestCompanyBankAccountForContext`. |
| H6 | **Angebote (`finance.offers`):** `bank_account_id`-Override vollständig implementiert. | **OK** | Migration `20260324140000_offer_bank_account_id.sql`, `updateOfferBankAccount`, CompanyBankSelector in OfferDetailClient, `setOfferStatusSent` reicht `bankAccountId`, site→location weiterhin einzige Quelle für Standort. Siehe `COMPANY_BANK_OFFER_OVERRIDE_SELECTION_COMPLETION.md`. |

---

## I — Legacy Decommission / Guardrails (LGD) + Cutover (LGR)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| I1 | `getCompanyDefaults` liest keine `tenant_settings.bank_*`; nur `getPrimaryCompanyBankAccount`. | **OK** | `src/lib/company/defaults.ts`. |
| I2 | `getEffectiveCompanyContext` nutzt ausschließlich `company_bank_accounts`. | **OK** | `src/lib/company/effective-context.ts`. |
| I3 | Snapshot-Bank kommt ausschließlich aus Effective Context. | **OK** | `src/lib/company/snapshot.ts`. |
| I4 | Profil: Nur kanonische Bank; kein Legacy-Fallback mehr. | **OK** | `CompanyProfileForm.tsx` (LGR-02). |
| I5 | Legal Entities: Keine Bank-Inputs; nur `bankCentralHint` mit Verweis auf `/company/banking`. | **OK** | `CompanyLegalEntitiesClient.tsx` (LGR-03). |
| I6 | Audit-Script prüft produktive Legacy-Nutzung; Exit-Code 1 bei Verstoß. | **OK** | `scripts/audit/company-banking-dependency-grep.mjs` (LGR-05). |
| I7 | Erlaubte Ausnahme: Nur Bootstrap-Migration `20260324121500` liest Legacy-Spalten; keine App-Nutzung. | **OK** | `COMPANY_BANK_LEGACY_FIELD_REMOVAL_CUTOVER_COMPLETION.md`. |

---

## J — Legacy Field Removal Cutover (LGR)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|-------------------|
| J1 | Profile: Kein tenant_settings.bank_*-Select, kein buildProfileDefaultBankSummary. | **OK** | `profile/actions.ts`. |
| J2 | Legal Entities: Keine bank_iban/bank_bic/bank_name Inputs; Payload filtert Legacy-Keys aus. | **OK** | `CompanyLegalEntitiesClient.tsx`. |
| J3 | Datenmodell: Legacy-Spalten deprecated (COMMENT), nicht gedroppt (Bootstrap liest sie). | **OK** | `20260324160000_company_bank_legacy_deprecate.sql`. |
| J4 | Audit: Produktive Legacy-Nutzung führt zu Exit 1. | **OK** | `company-banking-dependency-grep.mjs`. |

---

### Zusammenfassung Status

- **ERROR:** keine verschwiegenen ERROR-Einträge in diesem Audit; offene Punkte sind als **WARNING** mit Pfad benannt.
- **E4 (Sites↔Locations):** geschlossen — siehe Zeile E4 oben (`core.sites.location_id` + Offer-Pfad).

---

## K — BCDR (Backfill, Cleanup, Drop-Readiness) – OK/WARNING/ERROR-Matrix

| # | Befund | Status | Hinweise |
|---|--------|--------|----------|
| K1 | Produktiver Code greift auf Legacy-Bankfelder zu | **ERROR** | Audit schlägt fehl; `effective-context` nutzt nur `company_bank_accounts`. |
| K2 | Nur Bootstrap/Migration liest Legacy | **OK** | Migration `20260325120000`, `20260324121500` – erlaubt. |
| K3 | Offene Review-Einträge / ungeklärte Konflikte | **WARNING** | `company_bank_migration_review.review_status = 'open'` → sichtbar im Admin. |
| K4 | Fehlendes aktives company-Primärkonto | **WARNING/ERROR** | Je dokumentrelevant: BankingStatusPanel zeigt `warning_no_company_primary` oder `error_no_resolvable`. |
| K5 | Physischer Drop der Legacy-Spalten noch nicht sicher | **WARNING** | Erst nach Auflösung aller offenen Reviews und Drop-Readiness-Report YES. |

---

## L — PLDG (Physical Legacy Drop Gate) – GO/WARNING/BLOCKED-Matrix

| # | Befund | Status | Hinweise |
|---|--------|--------|----------|
| L1 | Produktiver Legacy-Read im Code | **BLOCKED** | Audit Exit 1; `audit:company-banking-drop-readiness`. |
| L2 | Offene company_bank_migration_review (review_status=open) | **WARNING** | Drop möglich, aber manuell prüfen. |
| L3 | Bootstrap-Abhängigkeit blockiert Drop | **BLOCKED** | Siehe `COMPANY_BANK_BOOTSTRAP_DROP_DECOUPLING.md`. |
| L4 | Kein produktiver Legacy-Read, keine offenen Blocker | **GO** | Physischer DROP freigegeben. |

---

## M — Operations Hardening (CBH, post legacy drop)

| # | Befund | Status | Hinweise |
|---|--------|--------|----------|
| M1 | DB-Integrität: Migration `20260328120000_company_bank_accounts_integrity_hardening.sql` vorhanden | **OK** | CHECK-Constraints, partielle Unique-Indizes. |
| M2 | Usage-Helper: `company-bank-account-usage.ts` mit `getCompanyBankAccountUsage` und `getUsageSummariesForAccounts` | **OK** | Referenzquellen: Branding, Templates, Invoices, Offers. |
| M3 | Banking-Actions nutzen Usage-Helper für delete/deactivate | **OK** | `actions.ts` importiert und prüft vor Mutation. |
| M4 | Stabile Error-Keys: `company-bank-guards.ts` mit `COMPANY_BANK_ERROR_KEYS` | **OK** | i18n unter `company.banking.errors.*`. |
| M5 | UI: Usage-Chips auf `/company/banking` pro Konto | **OK** | `CompanyBankingClient` zeigt Branding/Templates/Invoices/Offers. |
| M6 | Tests: `company-bank-operations-hardening.test.ts` für Snapshot-Stabilität und Usage-Helper | **OK** | CBH-05 Case A–D, Error-Keys. |
| M7 | Usage-Traceability trennt live vs snapshot (CBUT) | **OK** | `company-bank-usage.ts`, `getUsageTraceabilityForAccounts`, `liveDirectCount`, `snapshotFrozenCount`, `deleteBlockerReason`. M7 fachlich aufgelöst. |

---

## N — Usage Traceability: live vs snapshot (CBUT)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| N1 | Typmodell: `liveDirectCount`, `snapshotFrozenCount`, `totalCount`, `CompanyBankUsageBucket`, `deleteBlockerReason` | **OK** | `src/lib/company/company-bank-account-types.ts`. |
| N2 | Resolver `getUsageTraceabilityForAccounts` / `getCompanyBankAccountUsageTraceability` klassifiziert live vs snapshot | **OK** | `src/lib/company/company-bank-usage.ts`. Live: Branding, Templates, Invoices draft, Offers draft/request. Snapshot: Invoices/Offers mit `company_snapshot.bank.id`. |
| N3 | Banking-Actions nutzen Usage-Traceability für delete/deactivate | **OK** | `actions.ts` nutzt `getUsageTraceabilityForAccounts`, `deleteBlockerReason`. |
| N4 | UI zeigt Live / Historie / Gesamt getrennt sowie „Nur historisch verwendet“ | **OK** | `CompanyBankingClient.tsx`. |
| N5 | Audit prüft Trennung live vs snapshot und neue Felder | **OK** | `scripts/audit/company-banking-dependency-grep.mjs`. |
| N6 | Tests für live vs snapshot Traceability | **OK** | `company-bank-usage-traceability.test.ts` (CBUT-08). |
| N7 | Unresolvable Snapshot References | **OK** | Keine; Invoices/Offers speichern `company_snapshot.bank.id` zuverlässig. |

---

## O — Capabilities & Reporting (CBNX)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| O1 | Migration `company_bank_account_capabilities` mit can_use_for_customer_documents, SEPA-Feldern | **OK** | `20260329120000_company_bank_account_capabilities.sql`. |
| O2 | company-bank-capabilities.ts Load/Save, Validierung | **OK** | `src/lib/company/company-bank-capabilities.ts`, `company-bank-capabilities-types.ts`. |
| O3 | Banking-UI Capabilities-Pflege und -Badges | **OK** | `CompanyBankingClient.tsx`. |
| O4 | effective-context prüft can_use_for_customer_documents | **OK** | `effective-context.ts` – bankAccountNotAllowedForCustomerDocuments bei Verstoß. |
| O5 | Usage-Breakdown je Dokumenttyp (Buckets) | **OK** | `company-bank-usage.ts` – brandingLive, templateLive, invoiceLive/Snapshot, offerLive/Snapshot. |
| O6 | SEPA-Export produktiv | **WARNING** | Kein echter SEPA-XML-Export im Repo; Modell vorbereitet. Siehe Completion-Dokument. |

---

## P — CBNV-03 bis CBNV-06: Capability-UI, Readiness, Guards, Zweck-Matrix

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| P1 | CBNV-03: exportProfileCode/paymentReferenceRule/remittanceRule als Dropdown/Select, kein Freitext | **OK** | `CompanyBankingClient.tsx` – EXPORT_PROFILE_CODES, PAYMENT_REFERENCE_RULES, REMITTANCE_RULES. |
| P2 | CBNV-03: Hinweis „Vorbereitet – derzeit kein aktiver Dateiexport“ sichtbar | **OK** | `CompanyBankingClient.tsx` – preparedNoActiveExport, i18n `company.banking.capabilities.preparedNoActiveExport`. |
| P3 | CBNV-03: Operative Badges in Karten- und Tabellenmodus | **OK** | Kundendokumente erlaubt/gesperrt, Lieferantenzahlung, SEPA CT, SEPA DD, Exportprofil gesetzt/kein Exportprofil. |
| P4 | CBNV-05: Zentrale Readiness-Library `company-bank-readiness.ts` | **OK** | `src/lib/company/company-bank-readiness.ts` – computeReadinessForAccount, customerDocuments/vendorPayments/sepa*/exportProfile. |
| P5 | CBNV-05: Readiness in loadCompanyBankingData und UI verdrahtet | **OK** | actions.ts, CompanyBankingClient.tsx – readinessMap, Doc/Vendor/CT/DD/Export-Zeile. |
| P6 | CBNV-05: Exportprofil als warning/prepared_only (kein aktiver Dateiexport) | **OK** | company-bank-readiness.ts – HAS_ACTIVE_FILE_EXPORT=false, exportProfile status warning. |
| P7 | CBNV-04: Delete/Deactivate-Guards referenzieren Capability-Konflikte | **OK** | `company-bank-guards.ts` – evaluateCapabilityConflictForDelete/Deactivate, actions.ts integriert. |
| P8 | CBNV-06: Zentrale Zweck-Matrix `company-bank-purpose-matrix.ts` | **OK** | checkAllowedForCustomerDocuments, checkAllowedForVendorPayments, checkAllowedForSepaCreditTransfer, checkAllowedForSepaDirectDebit, checkExportProfileSet. |
| P9 | CBNV-06: effective-context dokumentiert Alignierung mit Zweck-Matrix | **OK** | Kommentar in effective-context.ts. |
| P10 | Keine Legacy-Bankquelle für neue CBNV-Logik | **OK** | Readiness, Guards, Purpose-Matrix basieren ausschließlich auf company_bank_accounts/capabilities. |

---

## Q — Vendor Payment Runs (VPER)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| Q1 | Migration `vendor_payment_runs` + `vendor_payment_run_items` vorhanden | **OK** | `supabase/migrations/20260330120000_vendor_payment_runs.sql` |
| Q2 | Service mit Capability-Gates und CRUD | **OK** | `src/lib/company/vendor-payment-run-service.ts` – checkBankAccountAllowedForVendorPaymentRun, create/addItem/removeItem/validate/markExported/cancel |
| Q3 | Usage-Traceability: vendorPaymentRunsLive, vendorPaymentRunsSnapshot | **OK** | `company-bank-usage.ts` – Live = draft/validated, Snapshot = exported |
| Q4 | Banking-UI zeigt Vendor-Payment-Run-Referenzen | **OK** | `CompanyBankingClient.tsx` – buckets.vendorPaymentRunsLive/Snapshot in Usage-Tooltip |
| Q5 | Vendor-Payment-fähige Kontoauswahl (listVendorPaymentCapableAccountsAsCompanyBankAccounts) | **OK** | Service + Create-Form mit CompanyBankSelector auf gefilterte Konten |
| Q6 | Export-Route nur für validated/exported | **OK** | `finance-core-vendor-payment-runs/[runId]/export.json/route.ts` |
| Q7 | Export-Disclaimer „Interner systemischer Export“ | **OK** | JSON-Payload enthält `_meta.disclaimer` |
| Q8 | SEPA/Bank-Export produktiv | **WARNING** | Kein echter SEPA-XML- oder Bank-Dateiversand; nur interner JSON-Export. prepared_only. |

---

## R — Vendor Payment Runs SEPA Operationalization (VPSO)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| R1 | Migration `vendor_payment_run_exports` vorhanden | **OK** | `supabase/migrations/20260401120000_vendor_payment_run_exports.sql` |
| R2 | Export-Artefaktmodell mit typisierten Contract-Typen | **OK** | `EXPORT_ARTIFACT_TYPES`: internal_json_v1, sepa_credit_transfer_pain_001_001_03_prepared |
| R3 | markVendorPaymentRunExported erfordert Artefakt | **OK** | `noExportArtifact`-Fehler, countExportsForRun-Prüfung |
| R4 | Usage: vendorPaymentRunExportsLive/Snapshot | **OK** | `company-bank-usage.ts` – Export-Artefakte in Buckets |
| R5 | Capability-Änderung bei Vendor-Payment-Refs blockiert | **OK** | `evaluateCapabilityConflictForCapabilityUpdate` in company-bank-guards |
| R6 | SEPA-CT-/Bank-Export produktiv | **WARNING** | SEPA pain.001 nur vorbereitet; kein Bank-Upload. |

---

## S — Vendor Payment Execution Lifecycle (VPEL)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| S1 | Execution Panel in Run-Detail-UI | **OK** | `VendorPaymentRunDetailClient.tsx` – executionPanel, executionStatus, submittedAt, executionCounts |
| S2 | Submit/Mark Executed/Mark Failed/Mark Run Executed/Reverse Actions verdrahtet | **OK** | `finance-core-vendor-payment-runs/actions.ts`, `VendorPaymentRunDetailClient.tsx` |
| S3 | Execution-Lock blockiert Add/Remove/Cancel | **OK** | `isExecutionLocked` Guards in `VendorPaymentRunDetailClient.tsx` |
| S4 | Mark-as-exported weiterhin nur mit Export-Artefakt | **OK** | `noExportArtifact`, `countExportsForRun` in vendor-payment-run-service |
| S5 | Capability/Readiness-Check bei Submit und Execution-Actions | **OK** | `checkBankAccountAllowedForVendorPaymentRun` in submit, markItemExecuted, markItemFailed, markRunExecuted, reverse |
| S6 | Kein tenant_settings.bank_* in Vendor-Payment-Runs | **OK** | vendor-payment-run-service nutzt ausschließlich company_bank_accounts |
| S7 | Usage-Bucket vendorPaymentRunsExecutionTracked | **OK** | `company-bank-usage.ts` – Runs mit execution_status submitted/partially_executed/executed/failed/reversed |
| S8 | Readiness vendorPaymentExecution | **OK** | `company-bank-readiness.ts` – prepared/warning/ready für Execution |
| S9 | Audit-Skript prüft VPEL-Verdrahtung | **OK** | `company-banking-dependency-grep.mjs` – VPEL-Abschnitt, Exit 1 bei fehlender Pflichtverdrahtung |

---

## T — Vendor Payments SEPA Production Readiness (VPSR)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| T1 | sepa-pain-001-builder.ts deterministisch | **OK** | `src/lib/company/sepa-pain-001-builder.ts` – buildPain001Xml, CstmrCdtTrfInitn |
| T2 | Migration approval_status, bank_submission_status | **OK** | `20260403120000_vendor_payment_sepa_production_readiness.sql` |
| T3 | approveExport, rejectExport | **OK** | `vendor-payment-run-export.ts` |
| T4 | markVendorPaymentRunSubmittedManually | **OK** | `vendor-payment-run-service.ts` – nur mit approved final pain.001 |
| T5 | export.xml Route nur für approved | **OK** | `finance-core-vendor-payment-runs/[runId]/export.xml/route.ts` – getApprovedSepaExportWithXml |
| T6 | Guards blockieren Kontoänderungen bei approved/submitted | **OK** | `evaluateApprovedOrSubmittedRunsBlockAccountChange` in company-bank-guards |
| T7 | Usage vendorPaymentRunsApprovedOrSubmitted, vendorPaymentRunExportsApproved | **OK** | `company-bank-usage.ts` |
| T8 | Kein Fake „An Bank senden“ | **OK** | Nur „Als manuell eingereicht markieren“ |
| T9 | prepared_only bleibt WARNING | **OK** | Keine operative Produktionsbehauptung |

---

## U — Vendor Payments Bank Feedback & Reconciliation (VPBR)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| U1 | Migration vendor_payment_run_reconciliation_events | **OK** | `20260404120000_vendor_payment_run_reconciliation_events.sql` |
| U2 | Service vendor-payment-run-reconciliation.ts | **OK** | Loader, Summaries, createReconciliationEvent |
| U3 | Typmodell vendor-payment-run-reconciliation-types.ts | **OK** | Prioritätsregeln, source/event types |
| U4 | Actions: addReconciliationEvent, addItemOutcome, addSubmissionConfirmation | **OK** | `finance-core-vendor-payment-runs/actions.ts` |
| U5 | UI ReconciliationPanel auf Run-Detailseite | **OK** | VendorPaymentRunDetailClient, ReconciliationPanel |
| U6 | Readiness vendorPaymentReconciliation | **OK** | company-bank-readiness.ts |
| U7 | Usage vendorPaymentRunsWithReconciliation | **OK** | company-bank-usage.ts, company-bank-account-types.ts |
| U8 | Guards evaluateReconciliationActiveRunsBlockAccountChange | **OK** | company-bank-guards.ts, banking actions |
| U9 | Kein MT940/CAMT/Bank-API | **OK** | Manueller Flow, kein produktiver Kontoauszugsimport |

---

## V — Vendor Payments Bank Feedback Import (VPBI)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| V1 | Import-Typmodell + Validator | **OK** | `vendor-payment-run-bank-feedback-import-types.ts` |
| V2 | Preview-/Import-Service | **OK** | `vendor-payment-run-bank-feedback-import.ts` |
| V3 | Server Actions | **OK** | previewVendorPaymentRunBankFeedbackImportAction, importVendorPaymentRunBankFeedbackAction |
| V4 | UI Import-Panel | **OK** | BankFeedbackImportPanel auf Run-Detailseite |
| V5 | Keine Bank-API-Behauptung | **OK** | UI und Doku: „interner JSON-Import“ |
| V6 | Nutzung VPBR | **OK** | Import schreibt in vendor_payment_run_reconciliation_events |

---

## W — Vendor Payments Reconciliation Closure, Exception Handling & Reporting (VPCR)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| W1 | Closure-Modul mit computeVendorPaymentRunReconciliationClosure | **OK** | `vendor-payment-run-reconciliation-closure.ts` |
| W2 | Exception-Modul mit loadVendorPaymentRunExceptions, listVendorPaymentRunExceptionsForTenant | **OK** | `vendor-payment-run-exceptions.ts` |
| W3 | Manual Close/Reopen Actions (closeVendorPaymentRunManually, reopenVendorPaymentRun) | **OK** | `vendor-payment-run-service.ts`, `actions.ts` |
| W4 | Closure/Exceptions-Panel in Run-Detail-UI | **OK** | `ClosureExceptionsPanel.tsx`, `VendorPaymentRunDetailClient.tsx` |
| W5 | Reporting-Seite finance-core-vendor-payment-reporting | **OK** | `finance-core-vendor-payment-reporting/page.tsx` |
| W6 | Usage-Bucket vendorPaymentRunsWithFailedOrReturned | **OK** | `company-bank-usage.ts`, `company-bank-account-types.ts` |
| W7 | Guard evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange | **OK** | `company-bank-guards.ts`, banking `actions.ts` |
| W8 | Migration manual_closed_at, manual_closed_by, manual_close_resolution_note | **OK** | `20260406120000_vendor_payment_run_reconciliation_closure.sql` |

---

## X — Vendor Payments Finalization, Reporting, Operations (VPFO)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| X1 | Finalization-Modul computeVendorPaymentRunFinalization | **OK** | `vendor-payment-run-finalization.ts` |
| X2 | Migration finalized_at, finalized_by, finalization_note | **OK** | `20260407120000_vendor_payment_run_finalization.sql` |
| X3 | Finalize-/Reopen-Actions | **OK** | `finalizeVendorPaymentRunAction`, `reopenVendorPaymentRunFinalizationAction` |
| X4 | FinalizationPanel auf Run-Detailseite | **OK** | `FinalizationPanel.tsx`, unterhalb Reconciliation/BankFeedback |
| X5 | Reporting: Finalization-KPIs, Aging-Buckets, Filter | **OK** | `finance-core-vendor-payment-reporting/page.tsx` |
| X6 | Bank-Guards: nur non-finalized blockieren | **OK** | `company-bank-usage.ts` filtert finalized_at, `company-bank-guards.ts` VPFO-06 Kommentar |
| X7 | Usage vendorPaymentRunsFinalized, vendorPaymentRunsNonFinalized | **OK** | `company-bank-usage.ts`, `CompanyBankingClient.tsx` Tooltip |
| X8 | Audit VPFO-Block, Completion-Dokument | **OK** | `company-banking-dependency-grep.mjs`, `COMPANY_VENDOR_PAYMENTS_FINALIZATION_REPORTING_OPS_COMPLETION.md` |

---

## Y — Vendor Payments Consolidation, Reporting, Operational Hardening (VPCO)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| Y1 | Lifecycle-Summary-Modul getVendorPaymentRunLifecycleSummary | **OK** | `vendor-payment-run-lifecycle-summary.ts` |
| Y2 | Reporting-Helper getVendorPaymentRunGapFlags, getVendorPaymentRunOpsIndicators | **OK** | `vendor-payment-run-reporting.ts` |
| Y3 | Operations Summary Card auf Run-Detailseite | **OK** | `VendorPaymentRunOperationsSummaryCard.tsx` |
| Y4 | Reporting: VPCO-KPIs (validatedButNotExported, reconciledNotFinalized, etc.) | **OK** | `finance-core-vendor-payment-reporting/page.tsx` |
| Y5 | Guards dokumentieren VPCO-04 / Lifecycle-Abstimmung | **OK** | `company-bank-guards.ts` |
| Y6 | Keine Legacy-Bank in VP, keine Fake-Bank-API | **OK** | vprService, vpbrRecon |
| Y7 | Master-Completion-Dokument | **OK** | `COMPANY_VENDOR_PAYMENTS_MASTER_COMPLETION.md` |

---

## Z — Vendor Payments Rollout / Handover (VPRH)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| Z1 | Rollout-Guide vorhanden | **OK** | `COMPANY_VENDOR_PAYMENTS_ROLLOUT_GUIDE.md` |
| Z2 | Go-Live-Checkliste vorhanden | **OK** | `COMPANY_VENDOR_PAYMENTS_GO_LIVE_CHECKLIST.md` |
| Z3 | Troubleshooting-Dokument vorhanden | **OK** | `COMPANY_VENDOR_PAYMENTS_TROUBLESHOOTING.md` |
| Z4 | In-App Operations-Hinweise | **OK** | `VendorPaymentRunOperationsHint.tsx`, Run-Detailseite |
| Z5 | Rollout-Status-Panel auf Reporting | **OK** | `VendorPaymentRolloutStatusCard.tsx`, `finance-core-vendor-payment-reporting` |
| Z6 | Master-Completion / Rollout-Handover-Completion | **OK** | `COMPANY_VENDOR_PAYMENTS_MASTER_COMPLETION.md`, `COMPANY_VENDOR_PAYMENTS_ROLLOUT_HANDOVER_COMPLETION.md` |
| Z7 | Kein echter Bank-Upload; nur soweit produktisiert wie vorhanden | **OK** | pain.001 Download, keine Bank-API |
| Z8 | Organisatorische Freigaben dokumentarisch | **OK** | Rollout-Guide, Go-Live-Checkliste |

---

## AA — Vendor Payments Governance Approval Hardening (VPGH)

| # | Befund | Status | Pfade / Hinweise |
|---|--------|--------|------------------|
| AA1 | Governance-Modul vendor-payment-governance.ts | **OK** | requiresDualApproval, canActorApproveVendorPaymentRun |
| AA2 | Migration vendor_payment_run_approvals | **OK** | `20260408120000_vendor_payment_governance_approvals.sql` |
| AA3 | Dual-Approval-Logik (Vier-Augen) | **OK** | Trigger second_approver_must_differ, Policy |
| AA4 | Governance-Panel auf Run-Detailseite | **OK** | `VendorPaymentRunGovernancePanel.tsx` |
| AA5 | Reporting nutzt Governance-Indikatoren | **OK** | govAggregates, runsWaitingFirstApproval, Filter |
| AA6 | Export approve referenziert Governance | **OK** | actorContext, getVendorPaymentGovernancePolicy |
| AA7 | Guards evaluateGovernancePendingRunsBlockAccountChange | **OK** | company-bank-guards.ts, banking actions |
| AA8 | Usage vendorPaymentRunsWithGovernancePending | **OK** | company-bank-usage.ts |
| AA9 | Keine Legacy-Banknutzung in Governance | **OK** | vendor-payment-governance.ts |
| AA10 | Completion-Dokument | **OK** | `COMPANY_VENDOR_PAYMENTS_GOVERNANCE_APPROVALS_COMPLETION.md` |
| AA11 | VPGH-09 dedizierte Governance-Tests | **OK** | vendor-payment-governance.test.ts, vendor-payment-governance-reporting.test.ts, Guard-Tests in vendor-payment-run-guards-vpcr.test.ts |
