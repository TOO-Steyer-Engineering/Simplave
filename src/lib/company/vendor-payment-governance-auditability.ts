/**
 * VPGA-01: Run-scoped governance auditability snapshot — derived only from run/export/approval truth.
 * No persisted second state; no generic enterprise audit abstraction.
 */

import type { VendorPaymentGovernancePolicy } from "./vendor-payment-governance";
import type { VendorPaymentRunApprovalRecord } from "./vendor-payment-governance-service";
import { isExportApprovalChainComplete } from "./vendor-payment-governance-service";
import {
  canSubmitVendorPaymentRun,
  type SepaGovernanceForExecutionSubmit,
} from "./vendor-payment-run-execution-lifecycle";
import type { VendorPaymentRunExecutionStatus, VendorPaymentRunExport } from "./vendor-payment-run-types";

export const AUDITABILITY_BLOCK_REASON_KEYS = {
  alreadySubmitted: "financeVendorPaymentRun.auditability.blockAlreadySubmitted",
  runNotValidated: "financeVendorPaymentRun.auditability.blockRunNotValidated",
  noExportArtifact: "financeVendorPaymentRun.auditability.blockNoExportArtifact",
  sepaRejected: "financeVendorPaymentRun.auditability.blockSepaRejected",
  sepaFirstApproval: "financeVendorPaymentRun.auditability.blockSepaFirstApproval",
  sepaSecondApproval: "financeVendorPaymentRun.auditability.blockSepaSecondApproval",
  sepaApprovalPending: "financeVendorPaymentRun.auditability.blockSepaApprovalPending",
  sepaNotReleased: "financeVendorPaymentRun.auditability.blockSepaNotReleased",
} as const;

export type GovernanceMilestoneState = "satisfied" | "missing" | "rejected" | "not_applicable";

export type GovernanceMilestoneId =
  | "run_validated_or_exported"
  | "export_artifact_present"
  | "sepa_export_row"
  | "sepa_not_rejected"
  | "sepa_approval_chain"
  | "sepa_released"
  | "execution_submit";

export type GovernanceMilestoneRow = {
  id: GovernanceMilestoneId;
  state: GovernanceMilestoneState;
  /** i18n key: financeVendorPaymentRun.auditability.milestone.* */
  labelKey: string;
};

export type VendorPaymentGovernanceAuditabilitySnapshot = {
  /** Reproducible inputs (read-only mirror of source facts) */
  inputs: {
    runStatus: string;
    executionStatus: string;
    hasAnyExportArtifact: boolean;
    sepaExportPresent: boolean;
    sepaApprovalStatus: string | null;
    sepaIsReleased: boolean | null;
    requiresDualApproval: boolean;
    sepaFirstApproved: boolean;
    sepaSecondApproved: boolean;
  };
  executionSubmit: {
    eligible: boolean;
    /** Full i18n keys; empty when eligible */
    blockReasonKeys: string[];
    readyKey: "financeVendorPaymentRun.auditability.executionSubmitReady";
  };
  milestones: GovernanceMilestoneRow[];
};

function sepaApprovalFlagsForExport(
  approvals: VendorPaymentRunApprovalRecord[],
  exportId: string
): { first: boolean; second: boolean } {
  const relevant = approvals.filter(
    (a) =>
      a.approvalScope === "export_approval" &&
      a.exportId === exportId &&
      a.decision === "approved"
  );
  return {
    first: relevant.some((a) => a.approvalStage === "first"),
    second: relevant.some((a) => a.approvalStage === "second"),
  };
}

/**
 * VPGA-01: Builds a single explainability snapshot for Vendor Payment Run detail.
 */
export function buildVendorPaymentGovernanceAuditabilitySnapshot(input: {
  run: { status: string; executionStatus: VendorPaymentRunExecutionStatus };
  lastExport: VendorPaymentRunExport | null;
  lastSepaExport: VendorPaymentRunExport | null;
  approvals: VendorPaymentRunApprovalRecord[];
  governancePolicy: VendorPaymentGovernancePolicy | null;
}): VendorPaymentGovernanceAuditabilitySnapshot {
  const { run, lastExport, lastSepaExport, approvals, governancePolicy } = input;
  const hasAnyExportArtifact = !!(lastExport || lastSepaExport);
  const sepa = lastSepaExport;
  const sepaGovernance: SepaGovernanceForExecutionSubmit | null = sepa
    ? { approvalStatus: sepa.approvalStatus, isReleased: sepa.isReleased }
    : null;

  const requiresDual = sepa ? (governancePolicy?.requiresDualApproval ?? true) : false;
  const { first: sepaFirstApproved, second: sepaSecondApproved } = sepa
    ? sepaApprovalFlagsForExport(approvals, sepa.id)
    : { first: false, second: false };

  const chainComplete = sepa
    ? isExportApprovalChainComplete(requiresDual, sepaFirstApproved, sepaSecondApproved)
    : false;

  const eligible = canSubmitVendorPaymentRun(run, hasAnyExportArtifact, sepaGovernance);

  const blockReasonKeys: string[] = collectExecutionSubmitBlockReasonKeys({
    run,
    hasAnyExportArtifact,
    sepa,
    requiresDual,
    sepaFirstApproved,
    sepaSecondApproved,
    chainComplete,
  });

  const milestones = buildMilestones({
    run,
    hasAnyExportArtifact,
    sepa,
    requiresDual,
    chainComplete,
    eligible,
  });

  return {
    inputs: {
      runStatus: run.status,
      executionStatus: run.executionStatus,
      hasAnyExportArtifact,
      sepaExportPresent: !!sepa,
      sepaApprovalStatus: sepa?.approvalStatus ?? null,
      sepaIsReleased: sepa ? sepa.isReleased : null,
      requiresDualApproval: sepa ? requiresDual : false,
      sepaFirstApproved,
      sepaSecondApproved,
    },
    executionSubmit: {
      eligible,
      blockReasonKeys: eligible ? [] : blockReasonKeys,
      readyKey: "financeVendorPaymentRun.auditability.executionSubmitReady",
    },
    milestones,
  };
}

function collectExecutionSubmitBlockReasonKeys(input: {
  run: { status: string; executionStatus: VendorPaymentRunExecutionStatus };
  hasAnyExportArtifact: boolean;
  sepa: VendorPaymentRunExport | null;
  requiresDual: boolean;
  sepaFirstApproved: boolean;
  sepaSecondApproved: boolean;
  chainComplete: boolean;
}): string[] {
  const { run, hasAnyExportArtifact, sepa, requiresDual, sepaFirstApproved, sepaSecondApproved, chainComplete } =
    input;
  const keys: string[] = [];
  if (run.executionStatus !== "not_submitted") {
    keys.push(AUDITABILITY_BLOCK_REASON_KEYS.alreadySubmitted);
    return keys;
  }
  if (run.status !== "validated" && run.status !== "exported") {
    keys.push(AUDITABILITY_BLOCK_REASON_KEYS.runNotValidated);
  }
  if (!hasAnyExportArtifact) {
    keys.push(AUDITABILITY_BLOCK_REASON_KEYS.noExportArtifact);
  }
  if (sepa) {
    if (sepa.approvalStatus === "rejected") {
      keys.push(AUDITABILITY_BLOCK_REASON_KEYS.sepaRejected);
    } else if (sepa.approvalStatus === "pending") {
      if (!chainComplete) {
        if (!sepaFirstApproved) keys.push(AUDITABILITY_BLOCK_REASON_KEYS.sepaFirstApproval);
        else if (requiresDual && !sepaSecondApproved) keys.push(AUDITABILITY_BLOCK_REASON_KEYS.sepaSecondApproval);
        else keys.push(AUDITABILITY_BLOCK_REASON_KEYS.sepaApprovalPending);
      } else {
        keys.push(AUDITABILITY_BLOCK_REASON_KEYS.sepaApprovalPending);
      }
    } else if (sepa.approvalStatus === "approved" && !sepa.isReleased) {
      keys.push(AUDITABILITY_BLOCK_REASON_KEYS.sepaNotReleased);
    }
  }
  return keys;
}

function buildMilestones(input: {
  run: { status: string; executionStatus: VendorPaymentRunExecutionStatus };
  hasAnyExportArtifact: boolean;
  sepa: VendorPaymentRunExport | null;
  requiresDual: boolean;
  chainComplete: boolean;
  eligible: boolean;
}): GovernanceMilestoneRow[] {
  const { run, hasAnyExportArtifact, sepa, requiresDual, chainComplete, eligible } = input;

  const runOk = run.status === "validated" || run.status === "exported";

  const mRun: GovernanceMilestoneRow = {
    id: "run_validated_or_exported",
    state: runOk ? "satisfied" : "missing",
    labelKey: "financeVendorPaymentRun.auditability.milestone.runValidated",
  };

  const mExport: GovernanceMilestoneRow = {
    id: "export_artifact_present",
    state: hasAnyExportArtifact ? "satisfied" : "missing",
    labelKey: "financeVendorPaymentRun.auditability.milestone.exportArtifact",
  };

  const mSepaRow: GovernanceMilestoneRow = {
    id: "sepa_export_row",
    state: !sepa ? "not_applicable" : "satisfied",
    labelKey: "financeVendorPaymentRun.auditability.milestone.sepaRow",
  };

  const mNotRejected: GovernanceMilestoneRow = {
    id: "sepa_not_rejected",
    state: !sepa
      ? "not_applicable"
      : sepa.approvalStatus === "rejected"
        ? "rejected"
        : "satisfied",
    labelKey: "financeVendorPaymentRun.auditability.milestone.sepaNotRejected",
  };

  let approvalState: GovernanceMilestoneState = "not_applicable";
  if (sepa && sepa.approvalStatus !== "rejected") {
    if (sepa.approvalStatus === "approved") {
      approvalState = "satisfied";
    } else if (chainComplete) {
      approvalState = "satisfied";
    } else {
      approvalState = "missing";
    }
  }

  const mApprovalChain: GovernanceMilestoneRow = {
    id: "sepa_approval_chain",
    state: !sepa ? "not_applicable" : sepa.approvalStatus === "rejected" ? "not_applicable" : approvalState,
    labelKey: requiresDual
      ? "financeVendorPaymentRun.auditability.milestone.sepaApprovalDual"
      : "financeVendorPaymentRun.auditability.milestone.sepaApprovalSingle",
  };

  const mRelease: GovernanceMilestoneRow = {
    id: "sepa_released",
    state: !sepa
      ? "not_applicable"
      : sepa.approvalStatus === "rejected"
        ? "not_applicable"
        : sepa.isReleased
          ? "satisfied"
          : sepa.approvalStatus === "approved"
            ? "missing"
            : "missing",
    labelKey: "financeVendorPaymentRun.auditability.milestone.sepaReleased",
  };

  const execState: GovernanceMilestoneState =
    run.executionStatus !== "not_submitted"
      ? "satisfied"
      : eligible
        ? "satisfied"
        : "missing";

  const mExec: GovernanceMilestoneRow = {
    id: "execution_submit",
    state: execState,
    labelKey: "financeVendorPaymentRun.auditability.milestone.executionSubmit",
  };

  return [mRun, mExport, mSepaRow, mNotRejected, mApprovalChain, mRelease, mExec];
}
