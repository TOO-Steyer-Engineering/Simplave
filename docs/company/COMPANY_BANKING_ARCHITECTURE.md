# Company Banking Architecture

## Domain separation (CBNV-01)

**Verbindliche Trennung:** `company_bank_accounts` enthält ausschließlich Firmen-/Niederlassungs-/Rechtsträgerkonten des ERP-nutzenden Unternehmens. Kunden-Bankdaten werden separat bei Kunden (Parties/Customers) gepflegt. Lieferanten-Bankdaten werden separat bei Lieferanten (Vendors) gepflegt.

| Domäne | Datenquelle | Verwaltung |
|--------|-------------|------------|
| Company | `public.company_bank_accounts` | `/company/banking` |
| Customer | Kundenstamm (Parties/Customers) | Kundenmodul |
| Vendor | Lieferantenstamm (Vendors) | Lieferantenmodul |

**Guardrail:** Kunden- und Lieferanten-Bankdaten dürfen niemals auf `/company/banking` erscheinen. Company-Banking ist ausschließlich für die Bankverbindungen des Unternehmens, seiner Niederlassungen und Rechtsträger.

## Datenmodell

- **Tabelle:** `public.company_bank_accounts` (Migration `20260324121500_company_bank_accounts.sql`)
- **Scopes:** `company` (kein `legal_entity_id`, kein `location_id`), `legal_entity` (`legal_entity_id` gesetzt), `location` (`location_id` gesetzt; `legal_entity_id` muss zur Location passieren, Trigger `company_bank_accounts_enforce_tenant_scope`).
- **Primärkonten:** Partielle Unique-Indizes pro aktivem Primär je Tenant / Legal Entity / Location.

## Auflösung (Priorität)

Implementierung: `resolveBestCompanyBankAccountForContext` in `src/lib/company/company-banking.ts`.

1. Explizite `bank_account_id` (wenn Consumer Overrides erlaubt)
2. Primärkonto für `location_id` (wenn gesetzt)
3. Primärkonto für `legal_entity_id`
4. Unternehmensweites Primärkonto

## Effective Context & Snapshots

- `getEffectiveCompanyContext` akzeptiert `locationId` und löst Bankdaten darüber auf (`src/lib/company/effective-context.ts`).
- `buildCompanySnapshotForConsumer` / `getSnapshotOrEffectiveContext` reichen `locationId` an `getEffectiveCompanyContext` durch (`src/lib/company/snapshot.ts`).
- Document Chain / Render-Pipeline: optionales `locationId` in `DocumentChainContextInput` und `DocumentRenderPipelineInput` für konsistente spätere Anbindung.

## Defaults & Profil

- **Kanonische Quelle:** `getCompanyDefaults` nutzt ausschließlich `company_bank_accounts` über `getPrimaryCompanyBankAccount` (`src/lib/company/defaults.ts`).
- **Profil:** Zeigt nur kanonische Bank aus `company_bank_accounts`. Ohne Primärkonto: leerer Zustand mit Verweis auf `/company/banking`. Keine Legacy-Darstellung mehr (LGR-Cutover).
- **Legacy-Felder:** `tenant_settings.bank_*` und `hr_core_legal_entities.bank_*` sind fachlich stillgelegt (Migration `20260324160000_company_bank_legacy_deprecate.sql`). Nur Bootstrap-Migration liest sie noch; keine App-Nutzung.

## UI

- Route: `/company/banking` (`Routes.company.banking`)
- Server Actions: `src/app/(main)/company/banking/actions.ts`
- Client: `CompanyBankingClient.tsx` (Karten/Tabellenansicht, Filter, Sortierung, CRUD, Primär setzen)

## Validierung

- IBAN (mod 97) und BIC: `src/lib/validation/bank.ts` (Platzhalter `MIGRATION_PLACEHOLDER_IBAN` aus Migration zulässig).

## Template-Variablen

- Erweitert in `resolveCompanyVariable`: `company.bank.accountLabel`, `scope`, `countryCode`, `accountPurpose`, `selectionSourceLevel`.

## TDS-02: Explizite Bank-Präferenz auf Template/Profil-Ebene

| Entität | Tabelle | Spalte | Verwendung |
|---------|---------|--------|------------|
| Template | `templates_core.template_definitions` | `bank_account_id` | Pro-Template-Fixierung; null = Resolver-Kette |
| Branding/Letterhead | `core.company_branding` | `bank_account_id` | Tenant-weites Briefpapier; null = Resolver-Kette |

**Consumer/Default-Matrix (Bank-Auflösung):**

1. **Explizit am Dokument** (`overrideData.bank_account_id`) – höchste Priorität
2. **Explizit am Template** (`template_definitions.bank_account_id`) – wenn Template als Quelle
3. **Explizit am Branding** (`company_branding.bank_account_id`) – wenn Branding als Quelle
4. **Standort-Primär** (`location_id` im Kontext)
5. **Rechtsträger-Primär** (`legal_entity_id` im Kontext)
6. **Unternehmens-Primär** (company-wide)

**LGD Guardrail:** `tenant_settings.bank_*` und `hr_core_legal_entities.bank_*` werden **nicht** für dokumentzeitliche Auflösung verwendet. Einzige operative Quelle: `company_bank_accounts`.

## Backfill, Review und Drop-Readiness

- **Reporting-Tabelle:** `public.company_bank_migration_review` (Migration `20260325120000_company_bank_backfill_review.sql`)
  - Spalten: `id`, `tenant_id`, `source_type`, `source_table`, `source_reference`, `detected_issue`, `review_status`, `details`, `created_at`
  - `source_type`: `incomplete`, `invalid`, `conflict`, `placeholder_iban`, `duplicate`
  - `review_status`: `open`, `resolved`, `dismissed`
- **Backfill:** Deterministischer, idempotenter Backfill aus `tenant_settings.bank_*` und `hr_core_legal_entities.bank_*` nach `company_bank_accounts`. Duplikate vermieden, Placeholder-IBAN nur als Review-Eintrag, keine stillen Konfliktentscheidungen.
- **Admin-Sichtbarkeit:** `/company/banking` zeigt `BankingStatusPanel` (OK/WARNING/ERROR) mit Zählern und CTAs.
- **Audit:** `npm run audit:company-banking` – BCDR-Blöcke prüfen produktive Legacy-Nutzung, offene Reviews, Drop-Readiness.
- **Report:** `npm run report:company-banking-drop-readiness` – lesbarer Statusbericht, Go/No-Go für physischen Legacy-Drop.

## Usage Traceability: live vs snapshot

Die Verwendung von Firmenkonten wird fachlich in **Live** (noch umstellbare direkte Referenzen) und **Snapshot** (eingefrorene Dokumenthistorie) getrennt. Ziel: WARNING M7 beseitigen – Delete-/Deactivate-Entscheidungen beruhen auf klaren Referenztypen.

**Implementierung:** `src/lib/company/company-bank-usage.ts`, `company-bank-account-types.ts`.

### Live-Referenzen

| Quelle | Tabelle / Ort | Kriterium |
|--------|----------------|-----------|
| Branding | `core.company_branding` | `bank_account_id` = Konto |
| Templates | `templates_core.template_definitions` | `bank_account_id` = Konto |
| Rechnungen | `finance_invoices` | `bank_account_id` = Konto, `status IN ('draft')` |
| Angebote | `finance.offers` | `bank_account_id` = Konto, `status IN ('draft','request')` |
| Vendor Payment Runs | `vendor_payment_runs` | `bank_account_id` = Konto, `status IN ('draft','validated')` |

### Snapshot-Referenzen

| Quelle | Tabelle / Ort | Kriterium |
|--------|----------------|-----------|
| Rechnungen | `finance_invoices` | `company_snapshot` NOT NULL, `status != 'draft'`, `company_snapshot.bank.id` = Konto |
| Angebote | `finance.offers` | `company_snapshot` NOT NULL, Status nicht draft/request, `company_snapshot.bank.id` = Konto |
| Vendor Payment Runs | `vendor_payment_runs` | `bank_account_id` = Konto, `status = 'exported'` |

### Typmodell und Guards

- **Typen:** `CompanyBankUsageTraceability`, `CompanyBankUsageUiSummary`, `CompanyBankUsageBucket` (live vs snapshot pro Quelle).
- **Felder:** `liveDirectCount`, `snapshotFrozenCount`, `totalCount`, `deleteBlockerReason` (none, live_only, snapshot_only, mixed, primary).
- **Guards:** Löschen blockiert bei jeder Verwendung; `deleteBlockerReason` unterscheidet live/snapshot/mixed für UI-Feedback.
- **UI:** `/company/banking` zeigt Live / Historie / Gesamt getrennt; Hinweis „Nur historisch verwendet“ für reine Snapshot-Konten.

### Unresolvable Snapshot References

Referenzquellen, die keine belastbare `bank.id` im Snapshot speichern oder nicht deterministisch auflösbar sind, werden **nicht** still zu live gezählt. Sie sind als `unresolvableSnapshotReferences` dokumentiert (falls vorhanden) und im Audit als WARNING geführt.

## Vendor Payment Runs (VPER / VPSO)

Vendor Payment Runs sind ein interner Vorbereitungsfluss für Lieferantenzahlungen. Sie nutzen Firmenkonten mit `can_use_for_vendor_payments` und Readiness. **Kein echter SEPA-Export, Bank-Upload oder produktives Payment-Rail.**

**Datenmodell:** `public.vendor_payment_runs` (FK `bank_account_id` → `company_bank_accounts`), `public.vendor_payment_run_items`, `public.vendor_payment_run_exports` (VPSO-01).

**Export-Artefaktmodell (VPSO-01):** Tabelle `vendor_payment_run_exports` speichert revisionssichere Export-Artefakte (export_artifact_type, export_file_name, export_checksum_sha256, export_payload_metadata). **Markierung exported** darf nur erfolgen, wenn mindestens ein Artefakt existiert.

**Export-Contract (strikt typisiert):**
| Typ | Bedeutung |
|-----|-----------|
| `internal_json_v1` | Interner JSON-Export – produktiv generiert, mit Checksumme und Metadaten |
| `sepa_credit_transfer_pain_001_001_03_prepared` | SEPA pain.001 vorbereitet – **nicht bankproduktiv**, nur syntaktisch konsistente Vorbereitung |

**Abhängigkeiten:**
- Capabilities: `checkAllowedForVendorPayments` in Purpose-Matrix
- Readiness: `vendorPayments`, `exportProfile` (prepared_only = warning)
- Usage: `vendorPaymentRunsLive` (draft/validated), `vendorPaymentRunsSnapshot` (exported), `vendorPaymentRunExportsLive`/`vendorPaymentRunExportsSnapshot` (VPSO-05)
- Guards: Delete/Deactivate/Capability-Änderung berücksichtigen Vendor-Payment- und Export-Artefakt-Referenzen

**Export:** Route `[runId]/export.json` – Serve aus letztem Artefakt (revisionssicher) oder Fallback On-the-fly. Nur für Status validated/exported. Action „Export erstellen“ erzeugt Artefakt; „Als exportiert markieren“ nur wenn Artefakt vorhanden.

**UI:** `/dashboard/finance/finance-core-vendor-payment-runs` – Liste, Detail mit Export-Bereich (Artefakttyp, Checksumme, Generierungszeit), Create; CompanyBankSelector auf vendor-payment-fähige Konten beschränkt.

### Vendor Payment Execution Lifecycle (VPEL)

Nach Erstellung des Export-Artefakts folgt der **Execution Lifecycle** – internes Tracking von Submission bis Execution/Reversal. **Keine echte Bank-Übermittlung**; alles bleibt systemisch.

**Run Execution Status:** `not_submitted` | `submitted` | `partially_executed` | `executed` | `failed` | `reversed`

**Item Execution Status:** `pending` | `submitted` | `executed` | `failed` | `reversed`

**Guardrails:**
- Submit nur bei Status validated/exported und mindestens einem Export-Artefakt
- Capability/Readiness-Check bei Submit und allen Execution-Actions (`checkBankAccountAllowedForVendorPaymentRun`)
- Nach Submit: Item-Komposition (Add/Remove) und Cancel blockiert (`isVendorPaymentRunExecutionLocked`)
- Mark failed erfordert `failure_reason`, Reverse erfordert `reversal_reason`

**Readiness:** `vendorPaymentExecution`-Bucket kombiniert vendorPayments + exportProfile; prepared_only bleibt WARNING, nie als voll produktionsbereit.

**Usage:** `vendorPaymentRunsExecutionTracked` zählt Runs mit execution_status in submitted/partially_executed/executed/failed/reversed für Capability-Guards.

**Implementierung:** `vendor-payment-run-execution-lifecycle.ts`, `vendor-payment-run-service.ts`, `VendorPaymentRunDetailClient.tsx`, `finance-core-vendor-payment-runs/actions.ts`.

### Vendor Payments SEPA Production Readiness (VPSR)

VPSR hebt den SEPA pain.001-Export von „vorbereitet“ auf produktionsreife Readiness an – **ohne echten Bank-Upload**. Fokus: deterministische pain.001-Erzeugung, Freigabe-Gate, manuelle Einreichungsmarkierung, unveränderliche Artefakte, Guards, Auditierbarkeit.

**Statusmodell:**
- Run: `approval_status` (not_required | pending | approved | rejected), `bank_submission_status` (not_submitted | submitted_manually), `execution_date`
- Export: `approval_status`, `is_released`, `artifact_version`

**Artefakte:** pain.001-Artefakte sind deterministisch, versioniert und unveränderlich. Neue Exporte erzeugen neue Versionen; genehmigte Artefakte bleiben historisch fix.

**Freigabe-Gate:** Vor finalem pain.001-Download ist ein expliziter Freigabe-Schritt erforderlich (`approveExport`). Bei exportrelevanten Änderungen am Run wird die Freigabe invalidiert.

**Bank-Submission:** Nur Aktion „Als manuell bei der Bank eingereicht markieren“ – **kein echter Upload**. Erfordert freigegebenes finales pain.001-Artefakt, `submission_reference` und optional `submitted_note`.

**Guards:** Kontoänderungen (Update, Delete, Deactivate) blockiert, wenn approved- oder submitted-manually-Runs mit dem Konto verknüpft sind.

### Bank feedback and reconciliation (VPBR)

Nach SEPA-Export, Approval und Submission ermöglicht der **Reconciliation-Block** eine strukturierte Erfassung von Bank-Feedback zu Vendor Payment Runs – **manuell, ohne Bank-API, ohne produktiven MT940/CAMT-Import**.

**Datenmodell:** Tabelle `public.vendor_payment_run_reconciliation_events` (Migration `20260404120000_vendor_payment_run_reconciliation_events.sql`) mit `run_id`, `run_item_id` (optional), `source_type` (manual | bank_file_import | internal_correction), `event_type` (submitted_confirmation | booking_confirmed | booking_failed | booking_rejected | booking_returned | reconciliation_note), Referenzen und Metadaten.

**Regeln:**
- `submitted_confirmation` ersetzt **nicht** den Execution-Lifecycle (`executed`); es dokumentiert nur die Submission-Bestätigung.
- Priorität für abgeleitetes Item-Outcome: `returned` > `rejected`/`failed` > `confirmed` > `unreconciled`.
- Item-Outcomes (booking_confirmed/failed/rejected/returned) erfordern `run_item_id`; Run-Level-Events (submitted_confirmation, reconciliation_note) nicht.

**Readiness:** `vendorPaymentReconciliation`-Bucket (spiegelt vendorPayments).

**Usage:** `vendorPaymentRunsWithReconciliation` – Runs mit mindestens einem Reconciliation-Event; Guards blockieren Kontodeaktivierung/-änderung bei reconciliation-aktiven Runs.

**UI:** ReconciliationPanel auf der Run-Detailseite – Status, Zähler, Event-Liste, Formulare für Submission-Bestätigung, Item-Outcomes, freie Notiz.

**Explizit:** Kein echter Kontoauszugsimport, kein produktiver MT940/CAMT-Kanal. Keine Bank-API.

### Interner Bank-Feedback-Import (VPBI)

Zusätzlich zum manuellen Erfassen von Reconciliation-Events gibt es einen **internen JSON-Import** für strukturierte Bank-Feedback-Daten. **Keine Bank-API, kein CAMT/MT940-Produktivimport, kein automatischer Dateipoller.**

**Format:** `VendorPaymentRunBankFeedbackImportPayload` mit `run_id`, optional `export_artifact_id`, `source_label` und `events[]`. Jedes Event: `item_id`, `event_type`, `source_type` (nur `bank_feedback_import`), optional amount, currency_code, booking_date, value_date, Referenzen, note, raw_status, outcome_code.

**Erlaubte event_type:** submission_confirmed, item_executed, item_failed, item_returned, run_partially_executed, run_executed, run_failed, run_reversed.

**Flow:** 1) JSON eingeben → 2) „Vorschau prüfen“ (nur Validierung, kein DB-Zugriff) → 3) „Importieren“ (nur bei erfolgreicher Preview). Import persistiert in `vendor_payment_run_reconciliation_events` mit `source_type=bank_feedback_import`.

**Guards:** run_id Tenant-Match, item_id im Run, export_artifact_id zum Run; Run-Status validated oder exported; Duplikaterkennung blockiert Import.

**UI:** Panel „Interner Bank-Feedback-Import“ auf der Run-Detailseite; klar gekennzeichnet als interner JSON-Import, nicht als echte Bankanbindung.

**Produktivgrenzen (explizit):** Kein echter Bank-Upload, keine Behauptung von pain.001-Zertifizierung gegen reale Banken. prepared_only bleibt WARNING.

**Implementierung:** `sepa-pain-001-builder.ts`, `vendor-payment-run-export.ts`, `vendor-payment-run-export-readiness.ts`, `export.xml/route.ts`, `company-bank-guards.ts`, `company-bank-usage.ts`.

### Reconciliation Closure, Exception Handling & Reporting (VPCR)

**Ziel:** Klarer Abschlussstatus für Vendor Payment Runs aus Execution + Reconciliation, strukturierte Ausnahmen, operatives Reporting, Guardrails.

**Reconciliation Closure Status:** `open` | `partially_reconciled` | `reconciled` | `exception` | `closed_manual`  
Priorität: exception > partially_reconciled > reconciled > closed_manual > open.  
`closed_manual` nur bei explizitem manuellem Abschluss; darf exception nicht verstecken.

**Reason Codes (strikt):** unreconciled_items, returned_items_present, failed_items_present, unmatched_feedback_present, missing_submission_confirmation, partial_execution_mismatch, manually_closed.

**Exception-Typen:** item_failed, item_returned, unmatched_feedback, missing_submission_confirmation, partial_execution_mismatch, manual_review_required. Severity: warning | blocker. Manual Close blockiert bei Blocker-Ausnahmen.

**Implementierung:**
- `vendor-payment-run-reconciliation-closure.ts` – computeVendorPaymentRunReconciliationClosure
- `vendor-payment-run-exceptions.ts` – loadVendorPaymentRunExceptions, listVendorPaymentRunExceptionsForTenant
- `vendor-payment-run-service.ts` – closeVendorPaymentRunManually, reopenVendorPaymentRun
- Closure/Exceptions-Panel in Run-Detail-UI; Reporting-Seite `/dashboard/finance/finance-core-vendor-payment-reporting`
- Usage-Bucket `vendorPaymentRunsWithFailedOrReturned`; Guard `evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange`

### Vendor Payments Governance Approval Hardening (VPGH)

**Ziel:** Technische Vier-Augen-Freigaben, revisionssichere Sign-off-Logik und Rollentrennung vor externer Bank-Produktivschaltung.

**Datenmodell:** Tabelle `public.vendor_payment_run_approvals` (Migration `20260408120000_vendor_payment_governance_approvals.sql`) mit `run_id`, `export_id`, `approval_scope`, `approval_stage`, `actor_user_id`, `actor_role_code`, `decision`, `decided_at`. Unique-Constraint: eine Person pro Stufe nur einmal; zweiter Approver muss andere Person sein.

**Policy:** SEPA pain.001 Export erfordert Dual-Approval (first + second). Submission nach Release: Single-Approval. Rollen admin, gf, finance_manage für Approval/Release; finance_write, office für Submission.

**Implementierung:** `vendor-payment-governance.ts`, `vendor-payment-governance-service.ts`, `VendorPaymentRunGovernancePanel.tsx`, `approveExport` mit actorContext, Reporting-KPIs (runsWaitingFirstApproval, etc.), Guard `evaluateGovernancePendingRunsBlockAccountChange`, Usage-Bucket `vendorPaymentRunsWithGovernancePending`.

**Abgrenzung (dokumentiert):** execution lifecycle = Submission bis Execution/Reversal; reconciliation events = Bank-Feedback/Manuell; closure status = abgeleiteter Abschluss; manual close = explizite Schließung mit resolution_note.

### Finalization, Operations Reporting & Guard-Differenzierung (VPFO)

**Ziel:** Revisionsklare Abschlussfähigkeit von Vendor Payment Runs, tenant-weites Operations-Reporting mit Finalization- und Aging-Perspektiven, saubere Trennung finalisiert vs. aktiv in Bank-Guards und Usage.

**Finalization Status:** `not_ready` | `ready_to_finalize` | `finalized` | `blocked`  
Berechnet aus Lifecycle, Execution, Closure, Exceptions. Reason-Codes: open_execution_items, unreconciled_exceptions, closure_not_resolved, missing_submission_reference, run_cancelled_not_finalizable, run_reversed_not_finalizable.

**Persistente Felder:** `finalized_at`, `finalized_by`, `finalization_note` in `vendor_payment_runs`.

**Implementierung:**
- `vendor-payment-run-finalization.ts` – computeVendorPaymentRunFinalization
- `vendor-payment-run-service.ts` – finalizeVendorPaymentRun, reopenVendorPaymentRunFinalization
- `FinalizationPanel` auf Run-Detailseite unterhalb Reconciliation/BankFeedback
- Reporting-Seite: KPIs finalisiert, bereit zur Finalisierung, blockiert, überfällige nicht finalisierte; Filter finalization_status, aging_bucket
- Aging-Buckets (0–2d, 3–7d, 8–30d, >30d); Referenz: finalized_at ?? exported_at ?? submitted_at ?? updated_at
- **Bank-Guards (VPFO-06):** approved/submitted-, reconciliation-, failed/returned-Guards zählen nur NICHT finalisierte Runs; finalisierte Referenzen blockieren Kontoänderungen nicht mehr
- Usage-Buckets `vendorPaymentRunsFinalized`, `vendorPaymentRunsNonFinalized` im Banking-Panel/Tooltip

### VPCO: Lifecycle-, Reporting- und Ops-Konsolidierung

**Ziel:** Zentrale Lifecycle-Summary, Gap-Buckets, konsolidierte Guards, Operations Summary Card. Kein echter Bank-Upload; pain.001/XML soweit produktisiert wie vorhanden.

**Lifecycle Summary:** `vendor-payment-run-lifecycle-summary.ts` – getVendorPaymentRunLifecycleSummary, isVendorPaymentRunMutable, canVendorPaymentRunBeSubmitted/Executed/Reconciled/Finalized. Prioritätsreihenfolge dokumentiert.

**Reporting-Helper:** `vendor-payment-run-reporting.ts` – getVendorPaymentRunGapFlags, getVendorPaymentRunLifecycleBucket, getVendorPaymentRunFinalizationReadiness, getVendorPaymentRunOpsIndicators. Gap-Flags: validatedButNotExported, exportedButNotSubmitted, submittedWithoutExecutionFeedback, reconciledNotFinalized.

**Operations Summary Card:** `VendorPaymentRunOperationsSummaryCard.tsx` – kompakte Übersicht auf Run-Detailseite (Lifecycle, Submission, Execution, Closure, Finalization, Exceptions, Gap-Indikatoren).

**Guards (VPCO-04):** Zählkriterien in company-bank-usage.ts sind mit Lifecycle-/Finalization-Logik abgestimmt. Keine funktionale Aufweichung.

**WARNING:** Kein echter Bank-Upload. Verbleibende Lücken als WARNING dokumentiert.

### Rollout, Betriebsgrenzen und Handover (VPRH)

**Ziel:** Betriebsreife, klare Nutzungsgrenzen, Admin-/Finance-Handreichung. Kein echter Bank-API-Upload. Nur soweit produktisiert, wie intern abbildbar.

**Dokumentation:**
- `COMPANY_VENDOR_PAYMENTS_ROLLOUT_GUIDE.md` – Zielbild, Nutzungsbereiche, Einführungsreihenfolge, Rollen, Stammdaten
- `COMPANY_VENDOR_PAYMENTS_GO_LIVE_CHECKLIST.md` – abhakbare Checkliste (technisch/organisatorisch)
- `COMPANY_VENDOR_PAYMENTS_TROUBLESHOOTING.md` – Problem / Ursache / Prüfen / Nächster Schritt

**In-App:**
- `VendorPaymentRunOperationsHint` – Betriebshinweise auf Run-Detailseite (interner Export, manuelle Submission, approved ≠ bankseitig, Finalized ≠ Buchungsprüfung)
- `VendorPaymentRolloutStatusCard` – Readiness-Überblick auf Reporting-Seite (Primärkonto, Vendor-Payment-Konten, Exportprofile, offene Runs, Finalisierungslücken, prepared_only)

**Organisatorisch:** Vier-Augen-Prüfung, Freigaben sind dokumentarisch; keine vollautomatisierte technische Umsetzung.

**Audit:** VPRH-Block in `company-banking-dependency-grep.mjs` prüft Rollout-Dokumentation und Hinweislogik.

## Operational rules after legacy drop (CBH)

Nach dem physischen Legacy-Drop gelten folgende operative Regeln für Company Banking:

1. **DB-Integrität:** Migration `20260328120000_company_bank_accounts_integrity_hardening.sql` – CHECK-Constraints und partielle Unique-Indizes sorgen dafür, dass pro Scope höchstens ein aktives Primärkonto existiert.
2. **Reference-aware Delete/Deactivate:** `deleteCompanyBankAccount` und `setCompanyBankAccountActive` prüfen über `getUsageTraceabilityForAccounts` (live vs snapshot), ob ein Konto noch referenziert ist. Löschen blockiert bei Referenzen; `deleteBlockerReason` differenziert live_only, snapshot_only, mixed. Deaktivieren blockiert, wenn das Konto das letzte aktive Primär im Scope wäre.
3. **Usage-Panel:** `/company/banking` zeigt pro Konto Live / Historie / Gesamt getrennt sowie `deleteBlockerReason`-Feedback; deaktiviert Löschen/Deaktivieren entsprechend `canDelete` / `canDeactivate`.
4. **Stabile Error-Keys:** `COMPANY_BANK_ERROR_KEYS` in `company-bank-guards.ts` – Server gibt Keys zurück, UI übersetzt über `company.banking.errors.*`.
5. **Snapshot-Stabilität:** Dokumente mit persistiertem `company_snapshot` nutzen den eingefrorenen Bank-Block; Änderungen am zugrunde liegenden `company_bank_account` wirken sich nicht rückwirkend aus.

## Payment capabilities and export profiles (CBNX)

**Bestandsaufnahme (Stand CBNX-01):** Im Repo existieren keine produktiven SEPA-/Zahlungs-/Export-Funktionen auf Firmenkonto-Ebene. Doku erwähnt SEPA-Gläubiger-ID konzeptionell; `createSEPADebitMandate` im PaymentProvider betrifft Plus-Checkout, nicht Company Banking. `finance.payment_confirmations` erfasst eingehende Zahlungen; keine ausgehenden Vendor-Batches, kein SEPA-XML-Export.

**Modellentscheidung:** 1:1-Erweiterungstabelle `public.company_bank_account_capabilities` mit FK zu `company_bank_accounts`. Stammdaten bleiben in der Haupttabelle; operative Fähigkeiten sauber getrennt.

**Scope-Abgrenzung:**

| Kategorie | Inhalt | Status |
|-----------|--------|--------|
| Reine Stammdaten | IBAN, BIC, Kontobezeichnung, Währung | `company_bank_accounts` |
| Operative Zahlungsfähigkeit | can_receive_incoming, can_send_outgoing, can_use_for_customer_documents, can_use_for_vendor_payments | `company_bank_account_capabilities` |
| Exportfähigkeit | export_profile_code, payment_reference_rule, remittance_rule | `company_bank_account_capabilities` |
| Länderspezifisch/SEPA | supports_sepa_credit_transfer, supports_sepa_direct_debit, sepa_creditor_id | `company_bank_account_capabilities` |

**Constraints:** `sepa_creditor_id` nur zulässig, wenn `supports_sepa_direct_debit = true`. Keine unvalidierten Freitextfelder ohne Zweck.

**Erlaubte Werte (CBNV-02):** Die Capability-Felder `export_profile_code`, `payment_reference_rule` und `remittance_rule` sind strikt typisiert. Nur folgende Werte sind gültig:

| Feld | Typ | Erlaubte Werte | Quelle |
|------|-----|----------------|--------|
| `export_profile_code` | ExportProfileCode | `camptix_standard`, `camptix_b2b`, `camptix_custom`, `manual` | `EXPORT_PROFILE_CODES` |
| `payment_reference_rule` | PaymentReferenceRule | `invoice_number`, `invoice_id`, `custom`, `none` | `PAYMENT_REFERENCE_RULES` |
| `remittance_rule` | RemittanceRule | `structured`, `unstructured`, `hybrid`, `none` | `REMITTANCE_RULES` |

Ungültige DB-Werte werden beim Laden zu `null` normalisiert (`parseExportProfileCode`, `parsePaymentReferenceRule`, `parseRemittanceRule`). Validierung beim Speichern erfolgt über `validateCapabilitiesInput`.

**Integration:** Capability-Felder sind im Repo vorbereitet; echte SEPA-Export- oder Zahlungsbatch-Flows existieren noch nicht. Siehe COMPANY_BANK_DEPENDENCY_AUDIT Abschnitt O sowie Completion-Dokument für WARNINGs.

## Physical Legacy Drop Gate (PLDG)

- **Resolver:** `src/lib/company/company-bank-drop-readiness.ts` – zentrale Auswertung GO/WARNING/BLOCKED mit Check-IDs.
- **Review-Lifecycle:** `company_bank_migration_review` hat resolution_note, resolved_at, resolved_by sowie erweiterte review_status-Werte (accepted_legacy_empty, accepted_keep_manual, resolved_migrated, dismissed_false_positive).
- **Admin-UI:** `/company/banking` zeigt DropReadinessPanel mit Gesamtstatus, Blocker- und Warn-Listen.
- **Audit:** `npm run audit:company-banking-drop-readiness` – Exit 1 bei produktivem Legacy-Read.
- **Physischer DROP:** Migration `20260327120000_company_bank_legacy_physical_drop.sql` – droppt tenant_settings.bank_* und hr_core_legal_entities.bank_* (nicht employees.bank_*, nicht parties.bank_*).
