import { describe, expect, it } from "vitest";
import type { VendorPaymentGovernancePolicy } from "./vendor-payment-governance";
import type { VendorPaymentRunApprovalRecord } from "./vendor-payment-governance-service";
import {
  AUDITABILITY_BLOCK_REASON_KEYS,
  buildVendorPaymentGovernanceAuditabilitySnapshot,
} from "./vendor-payment-governance-auditability";
import type { VendorPaymentRunExport } from "./vendor-payment-run-types";

function mkSepaExport(over: Partial<VendorPaymentRunExport> = {}): VendorPaymentRunExport {
  return {
    id: "exp-sepa",
    tenantId: "t1",
    runId: "run-1",
    bankAccountId: "ba",
    exportArtifactType: "sepa_credit_transfer_pain_001_001_03_prepared",
    exportArtifactVersion: "1",
    exportFileName: "sepa.xml",
    exportGeneratedAt: "2025-01-01T00:00:00.000Z",
    exportGeneratedBy: null,
    exportChecksumSha256: null,
    exportPayloadMetadata: {},
    createdAt: "2025-01-01T00:00:00.000Z",
    approvalStatus: "approved",
    isReleased: true,
    artifactVersion: "1",
    ...over,
  };
}

function mkApproval(over: Partial<VendorPaymentRunApprovalRecord>): VendorPaymentRunApprovalRecord {
  return {
    id: "a1",
    tenantId: "t1",
    runId: "run-1",
    exportId: "exp-sepa",
    approvalScope: "export_approval",
    approvalStage: "first",
    actorUserId: "u1",
    actorRoleCode: "finance_manage",
    decision: "approved",
    decisionNote: null,
    decidedAt: "2025-01-01T00:00:00.000Z",
    createdAt: "2025-01-01T00:00:00.000Z",
    ...over,
  };
}

const policyDual: VendorPaymentGovernancePolicy = {
  requiresDualApproval: true,
  openApprovalStage: null,
  hasFirstApproval: true,
  hasSecondApproval: true,
  actorAlreadyApprovedStage: false,
  actorCanApprove: true,
  blockReason: null,
  warnings: [],
};

const policySingle: VendorPaymentGovernancePolicy = {
  requiresDualApproval: false,
  openApprovalStage: null,
  hasFirstApproval: true,
  hasSecondApproval: false,
  actorAlreadyApprovedStage: false,
  actorCanApprove: true,
  blockReason: null,
  warnings: [],
};

const baseRun = {
  status: "validated" as const,
  executionStatus: "not_submitted" as const,
};

describe("buildVendorPaymentGovernanceAuditabilitySnapshot", () => {
  it("SEPA: approved + released + Dual-Kette vollständig → executionSubmit eligible, keine Block-Keys", () => {
    const sepa = mkSepaExport({ approvalStatus: "approved", isReleased: true });
    const approvals = [
      mkApproval({ approvalStage: "first", exportId: sepa.id }),
      mkApproval({ id: "a2", approvalStage: "second", actorUserId: "u2", exportId: sepa.id }),
    ];
    const snap = buildVendorPaymentGovernanceAuditabilitySnapshot({
      run: baseRun,
      lastExport: null,
      lastSepaExport: sepa,
      approvals,
      governancePolicy: policyDual,
    });
    expect(snap.executionSubmit.eligible).toBe(true);
    expect(snap.executionSubmit.blockReasonKeys).toEqual([]);
  });

  it("SEPA: fehlende erste Freigabe (pending) → nicht eligible + sepaFirstApproval", () => {
    const sepa = mkSepaExport({ approvalStatus: "pending", isReleased: false });
    const snap = buildVendorPaymentGovernanceAuditabilitySnapshot({
      run: baseRun,
      lastExport: null,
      lastSepaExport: sepa,
      approvals: [],
      governancePolicy: policyDual,
    });
    expect(snap.executionSubmit.eligible).toBe(false);
    expect(snap.executionSubmit.blockReasonKeys).toContain(AUDITABILITY_BLOCK_REASON_KEYS.sepaFirstApproval);
  });

  it("SEPA: approved aber nicht released → nicht eligible + sepaNotReleased", () => {
    const sepa = mkSepaExport({ approvalStatus: "approved", isReleased: false });
    const approvals = [
      mkApproval({ approvalStage: "first", exportId: sepa.id }),
      mkApproval({ id: "a2", approvalStage: "second", actorUserId: "u2", exportId: sepa.id }),
    ];
    const snap = buildVendorPaymentGovernanceAuditabilitySnapshot({
      run: baseRun,
      lastExport: null,
      lastSepaExport: sepa,
      approvals,
      governancePolicy: policyDual,
    });
    expect(snap.executionSubmit.eligible).toBe(false);
    expect(snap.executionSubmit.blockReasonKeys).toContain(AUDITABILITY_BLOCK_REASON_KEYS.sepaNotReleased);
  });

  it("kein Export-Artefakt → nicht eligible + noExportArtifact", () => {
    const snap = buildVendorPaymentGovernanceAuditabilitySnapshot({
      run: baseRun,
      lastExport: null,
      lastSepaExport: null,
      approvals: [],
      governancePolicy: policySingle,
    });
    expect(snap.executionSubmit.eligible).toBe(false);
    expect(snap.executionSubmit.blockReasonKeys).toContain(AUDITABILITY_BLOCK_REASON_KEYS.noExportArtifact);
  });
});
