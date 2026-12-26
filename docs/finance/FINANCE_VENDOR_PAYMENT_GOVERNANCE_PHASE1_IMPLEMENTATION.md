# Finance — Vendor Payment Governance — Phase-1-Implementierung

**Version:** 2026-03-28 (Abschluss/Closure: `finance_governance_vendor_payment_closure_phase.json`)  
**JSON-Basis:** `finance_governance_vendor_payment_controls_phase1_implementation.json`  
**Follow-ups:** `finance_governance_vendor_payment_auditability_followup_and_polish_phaseA_B2.json` (Phase A + B2)  
**Alignment:** `FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md` (Modell B)

---

## VPGC — Formaler Abschluss / Closure (schmaler Governance-Strang)

**Status:** Dieser Strang (**Vendor Payment Runs** — Freigaben, Release, Export-/SEPA-Kontext, run-scoped Auditability) gilt für den **vorgesehenen engen Scope** als **abgeschlossen**. Es wurde **keine Migration** hinzugefügt; kanonisch bleiben bestehende Tabellen/Felder und abgeleitete Logik.

### Phasenfolge (geliefert)

1. **Alignment (Modell B)** — `FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md`: bevorzugter repo-naher Kern = Freigabe- & Kontrollpfade rund um Vendor Payment Runs (keine globale GRC-/Approval-Plattform).
2. **Phase 1 — Controls** — Execution-Submit-Guard (SEPA: approved + released), Lifecycle-Helfer, Service/UI/Liste gemäß Phase-1-JSON.
3. **Phase A — Auditability** — VPGA-01: lesender Snapshot aus Run/Export/Approvals (`vendor-payment-governance-auditability.ts`); **keine zweite persistierte Wahrheit**.
4. **Phase B2 — Polish** — Timeline-/SEPA-i18n und verwandte UX ohne neue Geschäftsregeln.
5. **Tests / Verifikation** — u. a. `vendor-payment-run-execution-lifecycle.test.ts`, `vendor-payment-governance-auditability.test.ts`; Repo-Checks siehe unten.

### Source-of-Truth-Modell (ohne „zweite Wahrheit“)

- **Freigaben** und **Release** aus `vendor_payment_run_exports` / `vendor_payment_run_approvals` (plus Policy in Code).
- **Export-/SEPA-Kontext** am Lauf; **SEPA-aware Guard** bei `submitVendorPaymentRun` konsistent mit `canSubmitVendorPaymentRun` / Snapshot-Block-Keys.
- **Run-scoped Auditability** nur als **Ableitung** für Explainability — nicht als persistierter Parallel-Status.

### Bewusster Stoppunkt

Dieser Strang wird hier **geschlossen**, **ohne** zu einer globalen GRC-, SoD- oder universellen Approval-**Plattform** auszuweiten. Ein **Governance-Operations-Hub** oder breiter **Compliance-/Auditability-Block** ist **kein** ausstehender nächster Schritt **für diesen Strang**; weiteres Produkt-Engineering verweist auf den **nächsten großen Finance-Block** (siehe `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`).

### Grenzen — bewusst außerhalb dieses Strangs (Non-Goals)

- Globale **Approvals** über Vendor Payment Runs hinaus, **SoD-Rahmenwerk** als Querschnitt, **Governance-Hub** als neues Meta-Produkt.
- **Receivables / Dunning / Collections**-Governance, **KPI-/Trend-/Forecast-/Management-Vermischung** in diesem Strang.
- **Neue Migration**, neues persistiertes Governance-„Audit-Modell“ neben den genannten Fakten.

### Später (unverbindlich, außerhalb Closure-Scope)

Mögliche künftige Themen **ohne** Verpflichtung: anderer **großer Finance-Block** nach Priorisierungs-Audit; **nicht-Vendor-Payment**-Governance nur mit **eigenem** Scope-JSON; vereinzeltes **UX-Polish** bei Bedarf — **kein** neues Freigabe-Architektur-Papier aus diesem Abschnitt.

### Verifikation auf Closure-Ebene

| Prüfung | Ergebnis (Closure-Bundle) |
|---------|---------------------------|
| `npm run lint` | grün |
| `npm run build` | grün |
| Migration | **keine** (explizit) |

---

## P1-AUDIT — Ist-Stand vor Umsetzung (Delta)

| Bereich | Bereits vorhanden | Ergänzt in Phase 1 |
|--------|---------------------|---------------------|
| **Daten** | `vendor_payment_runs.approval_status`, `vendor_payment_run_exports` (approval, `is_released`), `vendor_payment_run_approvals` | **Keine neue Migration** — bestehende Felder tragen Phase 1 |
| **Policy** | `vendor-payment-governance.ts` (Dual-Approval, Vier-Augen) | Unverändert |
| **Service** | `approveExport`, `persistApprovalDecision`, `submitVendorPaymentRun` | **Guard:** `submitVendorPaymentRun` blockiert, wenn SEPA-Export existiert und nicht **approved + released** |
| **Execution-Lifecycle** | `canSubmitVendorPaymentRun` ohne SEPA-Bezug | **Dritter Parameter** `sepaGovernance`; Hilfsfunktion `isSepaGovernanceSatisfiedForExecutionSubmit` |
| **UI Detail** | `VendorPaymentRunGovernancePanel`, Freigabe-Buttons | **Banner** bei blockierter Execution, **Timeline** aus `vendor_payment_run_approvals`, i18n für Blockgründe |
| **UI Liste** | Nur Status-Filter | **Spalte Governance**, **Filter** nach `governanceStatus` (über `getGovernanceStatusForRuns`) |
| **Reporting** | Governance-Filter/KPIs | Unverändert (bereits VPGH-06) |

---

## P1-CONTRACT — Technischer Phase-1-Vertrag

1. **Lifecycle vs. Governance:** Business-Status (`draft` … `exported`) und Execution-Status (`not_submitted` …) bleiben **kanonisch**; Governance ergänzt **keine** zweite Statusmaschine, sondern **Ableitungen** aus SEPA-Exportzeile + `vendor_payment_run_approvals`.
2. **Execution-Submit (`submitVendorPaymentRun`):** Liegt ein **SEPA pain.001**-Export (`sepa_credit_transfer_pain_001_001_03_prepared`) vor, ist Einreichung zum Execution-Tracking **nur** zulässig bei `approval_status === 'approved'` **und** `is_released === true`. Ohne SEPA-Export gelten die bisherigen Regeln (validiert/exportiert + beliebiges Export-Artefakt).
3. **Manuelle Bank-Submission** (`markVendorPaymentRunSubmittedManually`) bleibt **eigenständig** und war bereits an freigegebenen SEPA gebunden.

---

## P1-DATA

**Keine Migration:** Explizit dokumentiert — die vorhandene Datenbasis reicht für Phase 1.

---

## P1-SERVICE-ACTIONS / P1-UI / P1-AUDITABILITY

- **Server:** `src/lib/company/vendor-payment-run-service.ts` — `submitVendorPaymentRun` lädt letzten SEPA-Export via `getLastExportForRun` und wendet den Guard an; Fehlerschlüssel `executionSubmitGovernanceBlocked`.
- **Client Detail:** `VendorPaymentRunDetailClient.tsx` — `canSubmit` mit SEPA-Snapshot; Hinweisbanner; `VendorPaymentRunGovernanceTimeline`.
- **Liste:** `finance-core-vendor-payment-runs/page.tsx` — Governance-Spalte + Query `governance`.
- **Panel:** `VendorPaymentRunGovernancePanel.tsx` — Blockgründe und offene Stufen vollständig über i18n (`company.vendorPaymentGovernance.*`).

---

## P1-I18N

Neue/erweiterte Schlüssel unter `financeVendorPaymentRun.*` und `company.vendorPaymentGovernance.*` in **de, en, es, fr, it, nl, pl, ru**.

---

## P1-TESTS-VERIFY

- Unit: `vendor-payment-run-execution-lifecycle.test.ts` (VPG1-01).
- Unit: `vendor-payment-governance-auditability.test.ts` (VPGA-01 — Snapshot/Block-Keys: SEPA approved+released, fehlende Freigabe, nicht released, kein Export-Artefakt).
- Befehle: `npm run lint`, `npm run build`, gezielte `vitest run` für die genannten Dateien (siehe Abschluss im Repo).

---

## Bewusst nicht umgesetzt (Non-Goals des JSON)

- Globale GRC-/Approval-Plattform, SoD-Matrix, generischer Policy-Hub, Receivables-/Dunning-Governance, KPI-/Forecast-/Management-Vermischung, Meta-Hub als Primär-UI.

---

## Phase A — Auditability / Traceability (Vendor Payment Runs, VPGA-01)

**Keine zweite persistierte Wahrheit:** Ein Run-Detail-Snapshot wird **nur** aus Run-, Export- und Approval-Fakten abgeleitet (`buildVendorPaymentGovernanceAuditabilitySnapshot` in `src/lib/company/vendor-payment-governance-auditability.ts`). Blockgründe für Execution-Submit sind **i18n-Keys** (`AUDITABILITY_BLOCK_REASON_KEYS` / `financeVendorPaymentRun.auditability.*`), konsistent mit `canSubmitVendorPaymentRun` / SEPA-Guards.

**UI:** `VendorPaymentGovernanceAuditabilityPanel.tsx` auf der Run-Detailseite; Actor-Anzeigenamen werden serverseitig geladen und durchgereicht (keine doppelte Governance-Banner-Logik neben dem Snapshot).

## Phase B2 — UX-Polish (ohne neue Geschäftsregeln)

- **Timeline:** `VendorPaymentGovernanceTimeline.tsx` — Labels für Scope/Stage (i18n), Actor-Label inkl. `actorRoleCode` wo sinnvoll.
- **SEPA-Aktionen:** Platzhalter und Schaltflächen am Detail über `financeVendorPaymentRun.*`-Keys (u. a. Generate/Download/Approve/Reject/Manual-Hinweis/Submission).

---

## Verifikation (kompakt)

| Prüfung | Erwartung |
|---------|-----------|
| Lint | grün |
| Build | grün |
| Execution-Submit mit SEPA pending | serverseitig abgewiesen (`executionSubmitGovernanceBlocked`) |
| Execution-Submit ohne SEPA | wie bisher (bei Export-Artefakt) |
| UI | Banner + Liste + Timeline sichtbar angebunden |

**Handover:** Nach diesem Abschluss-Dokument ist der schmale Vendor-Payment-Governance-Strang **fertig dokumentiert**; nächste strategische Arbeit am Finance-Produkt **nicht** als Fortsetzung dieses Strangs, sondern gemäß `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`.
