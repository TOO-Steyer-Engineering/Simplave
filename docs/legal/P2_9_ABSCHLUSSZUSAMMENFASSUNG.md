# P2.9 – Approval Policies, Resolution Workflow & Compliance Closure

**Abschlusszusammenfassung** | Spec: `p2_9_approval_policies_resolution_workflow_compliance_closure.json`

---

## Umgesetzte Arbeitspakete

| ID | Titel | Status |
|----|-------|--------|
| P2.9-01 | Approval Policy Model | ✅ |
| P2.9-02 | Resolution Workflow Model | ✅ |
| P2.9-03 | Compliance Closure Rules | ✅ |
| P2.9-04 | Approval, Resolution & Closure Actions | ✅ |
| P2.9-05 | Resolution & Closure UI | ✅ |
| P2.9-06 | Decision Audit Trail & Closure Traceability | ✅ |
| P2.9-07 | Tests für Approval, Resolution & Closure | ✅ |
| P2.9-08 | Documentation, i18n, Build & Abschluss | ✅ |

---

## Dateiliste

### Neu
- `supabase/migrations/20260320054406_legal_p29_approval_resolution_closure.sql`
- `src/lib/legal/approval-policies.ts`
- `src/lib/legal/resolution-workflow.ts`
- `src/lib/legal/closure-rules.ts`
- `src/components/legal/LegalResolutionClosureCard.tsx`
- `src/lib/legal/__tests__/legal-p29-approval-resolution-closure.test.ts`
- `docs/legal/P2_9_APPROVAL_RESOLUTION_CLOSURE.md`
- `docs/legal/P2_9_ABSCHLUSSZUSAMMENFASSUNG.md`

### Geändert
- `src/lib/legal/actions.ts` – getResolutionsAction, transitionResolutionAction, closeResolutionAction, reopenResolutionAction, getComplianceEvidenceSnapshotsAction (mit resolutionStatus)
- `src/components/legal/LegalAuditDeliveryCard.tsx` – Resolution-Status, Close/Reopen, Sync Review→Resolution
- `src/app/(main)/settings/tenant/legal-runtime/page.tsx` – LegalResolutionClosureCard
- `src/i18n/messages/*.ts` (8 Sprachen) – P2.9-Keys

---

## Approval Policies

- Zentral in `approval-policies.ts`
- Erlaubte Aktionen pro Resolution-Status
- isClosureAllowed, isReopenAllowed

---

## Resolution Workflow

- `legal_compliance_resolutions` – case_type, case_id, resolution_status
- `legal_compliance_decision_events` – Audit-Trail
- getOrCreateResolution, transitionResolution, getResolutionsForCases

---

## Compliance Closure

- canClose, canReopen in `closure-rules.ts`
- Closure nur bei confirmed/exception_granted
- closure_reason Pflicht bei close

---

## Neue Tests: Approval/Resolution/Closure

- Approval Policies: isApprovalActionAllowed, isClosureAllowed, isReopenAllowed
- Resolution Workflow: isAllowedResolutionTransition, getOrCreateResolution, transitionResolution
- Closure Rules: canClose, canReopen
- UI Empty-State: noResolutions

---

## i18n-Keys

resolutionWorkflow, resolutionStatus, resolutionStatusOpen/InReview/Confirmed/ExceptionGranted/Rejected/Closed, approveClosure, closeCase, reopenCase, closureReason, closureReasonRequired, noResolutions, resolutionError.*

---

## Tests

18 Tests in `legal-p29-approval-resolution-closure.test.ts` – alle bestanden.

---

## Offene Hinweise

1. **Reopen-Begründung:** Optional reason bei reopen.
2. **Bulk-Close:** Keine Massenabschluss-Funktion.
