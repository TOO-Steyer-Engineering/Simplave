/**
 * VPGH-09A: Dedizierte Tests für Governance-Service-Logik.
 */

import { describe, it, expect } from "vitest";
import {
  computeGovernanceStatusFromExportData,
  isExportApprovalChainComplete,
} from "../vendor-payment-governance-service";

describe("VPGH: isExportApprovalChainComplete", () => {
  it("requires dual: both first and second needed", () => {
    expect(isExportApprovalChainComplete(true, false, false)).toBe(false);
    expect(isExportApprovalChainComplete(true, true, false)).toBe(false);
    expect(isExportApprovalChainComplete(true, false, true)).toBe(false);
    expect(isExportApprovalChainComplete(true, true, true)).toBe(true);
  });

  it("single approval: first enough", () => {
    expect(isExportApprovalChainComplete(false, true, false)).toBe(true);
    expect(isExportApprovalChainComplete(false, false, false)).toBe(false);
  });
});

describe("VPGH: computeGovernanceStatusFromExportData", () => {
  it("1) wartet auf erste Freigabe", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "pending", is_released: false },
      approvals: { first: false, second: false },
      run: {},
    });
    expect(r.governanceStatus).toBe("waiting_first_approval");
    expect(r.openApprovalStage).toBe("first");
    expect(r.blockerHint).toBe("1. Freigabe fehlt");
    expect(r.approvalCount).toBe(0);
  });

  it("2) erste Freigabe vorhanden, wartet auf zweite Freigabe", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "pending", is_released: false },
      approvals: { first: true, second: false },
      run: {},
    });
    expect(r.governanceStatus).toBe("waiting_second_approval");
    expect(r.openApprovalStage).toBe("second");
    expect(r.blockerHint).toBe("2. Freigabe fehlt");
    expect(r.approvalCount).toBe(1);
  });

  it("3) vollständig freigegeben, aber noch nicht released", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "approved", is_released: false },
      approvals: { first: true, second: true },
      run: {},
    });
    expect(r.governanceStatus).toBe("approved_not_released");
    expect(r.openApprovalStage).toBeNull();
    expect(r.blockerHint).toBe("Release ausstehend");
    expect(r.approvalCount).toBe(2);
  });

  it("4) released, aber noch nicht submitted", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "approved", is_released: true },
      approvals: { first: true, second: true },
      run: { bankSubmissionStatus: "not_submitted" },
    });
    expect(r.governanceStatus).toBe("released_not_submitted");
    expect(r.blockerHint).toBe("Submission ausstehend");
  });

  it("5) submitted / governance abgeschlossen", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "approved", is_released: true },
      approvals: { first: true, second: true },
      run: { bankSubmissionStatus: "submitted_manually" },
    });
    expect(r.governanceStatus).toBe("approved_released");
    expect(r.blockerHint).toBeNull();
  });

  it("6) edge case: rejected export führt zu definiertem Status", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "rejected", is_released: false },
      approvals: { first: false, second: false },
      run: {},
    });
    expect(r.governanceStatus).toBe("none");
    expect(r.blockerHint).toBe("Export abgelehnt");
  });

  it("6b) edge case: pending ohne first/second (partielle Daten) – bleibt in waiting_first", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "pending", is_released: false },
      approvals: { first: false, second: false },
      run: {},
    });
    expect(r.governanceStatus).toBe("waiting_first_approval");
  });

  it("7) Priorität: approved+released hat Vorrang vor bankSubmissionStatus-Check", () => {
    const submitted = computeGovernanceStatusFromExportData({
      export: { approval_status: "approved", is_released: true },
      approvals: { first: true, second: true },
      run: { bankSubmissionStatus: "submitted_manually" },
    });
    const notSubmitted = computeGovernanceStatusFromExportData({
      export: { approval_status: "approved", is_released: true },
      approvals: { first: true, second: true },
      run: {},
    });
    expect(submitted.governanceStatus).toBe("approved_released");
    expect(notSubmitted.governanceStatus).toBe("released_not_submitted");
  });

  it("keine stillen Truthy/Falsy bei undefined bankSubmissionStatus", () => {
    const r = computeGovernanceStatusFromExportData({
      export: { approval_status: "approved", is_released: true },
      approvals: { first: true, second: true },
      run: {},
    });
    expect(r.governanceStatus).toBe("released_not_submitted");
    expect(r.blockerHint).toBe("Submission ausstehend");
  });
});
