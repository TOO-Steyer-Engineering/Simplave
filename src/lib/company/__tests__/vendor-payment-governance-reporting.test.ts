/**
 * VPGH-09B: Dedizierte Tests für Governance-Reporting Filter und Buckets.
 */

import { describe, it, expect } from "vitest";
import { rowMatchesGovernanceFilter } from "../vendor-payment-run-reporting";
import type { VendorPaymentRunGovernanceRowInfo } from "../vendor-payment-governance-service";

function row(gov?: VendorPaymentRunGovernanceRowInfo) {
  return { governanceInfo: gov };
}

describe("VPGH: rowMatchesGovernanceFilter", () => {
  it("1) governanceStatus-Filter matcht waiting_first_approval", () => {
    expect(
      rowMatchesGovernanceFilter(
        row({ governanceStatus: "waiting_first_approval", openApprovalStage: "first", approvalCount: 0, requiresDualApproval: true, blockerHint: "1. Freigabe fehlt" }),
        "waiting_first_approval"
      )
    ).toBe(true);
    expect(
      rowMatchesGovernanceFilter(row({ governanceStatus: "waiting_second_approval", openApprovalStage: "second", approvalCount: 1, requiresDualApproval: true, blockerHint: "2." }), "waiting_first_approval")
    ).toBe(false);
  });

  it("2) governanceStatus-Filter matcht waiting_second_approval", () => {
    expect(
      rowMatchesGovernanceFilter(
        row({ governanceStatus: "waiting_second_approval", openApprovalStage: "second", approvalCount: 1, requiresDualApproval: true, blockerHint: "2. Freigabe fehlt" }),
        "waiting_second_approval"
      )
    ).toBe(true);
    expect(rowMatchesGovernanceFilter(row({ governanceStatus: "approved_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: null }), "waiting_second_approval")).toBe(
      false
    );
  });

  it("3) governanceStatus-Filter matcht approved_not_released", () => {
    expect(
      rowMatchesGovernanceFilter(
        row({ governanceStatus: "approved_not_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: "Release ausstehend" }),
        "approved_not_released"
      )
    ).toBe(true);
    expect(rowMatchesGovernanceFilter(row({ governanceStatus: "released_not_submitted", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: "X" }), "approved_not_released")).toBe(
      false
    );
  });

  it("4) governanceStatus-Filter matcht released_not_submitted", () => {
    expect(
      rowMatchesGovernanceFilter(
        row({ governanceStatus: "released_not_submitted", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: "Submission ausstehend" }),
        "released_not_submitted"
      )
    ).toBe(true);
    expect(rowMatchesGovernanceFilter(row({ governanceStatus: "approved_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: null }), "released_not_submitted")).toBe(
      false
    );
  });

  it("5) governanceInfo wird für Reporting-Zeilen stabil unterschieden", () => {
    const first = row({ governanceStatus: "waiting_first_approval", openApprovalStage: "first", approvalCount: 0, requiresDualApproval: true, blockerHint: "1." });
    const second = row({ governanceStatus: "waiting_second_approval", openApprovalStage: "second", approvalCount: 1, requiresDualApproval: true, blockerHint: "2." });
    expect(rowMatchesGovernanceFilter(first, "waiting_first_approval")).toBe(true);
    expect(rowMatchesGovernanceFilter(second, "waiting_first_approval")).toBe(false);
    expect(rowMatchesGovernanceFilter(first, "waiting_second_approval")).toBe(false);
    expect(rowMatchesGovernanceFilter(second, "waiting_second_approval")).toBe(true);
  });

  it("6) approval_gap matcht waiting_first, waiting_second, approved_not_released", () => {
    const gapFirst = row({ governanceStatus: "waiting_first_approval", openApprovalStage: "first", approvalCount: 0, requiresDualApproval: true, blockerHint: "1." });
    const gapSecond = row({ governanceStatus: "waiting_second_approval", openApprovalStage: "second", approvalCount: 1, requiresDualApproval: true, blockerHint: "2." });
    const gapApproved = row({ governanceStatus: "approved_not_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: "Release" });
    const noGap = row({ governanceStatus: "approved_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: null });

    expect(rowMatchesGovernanceFilter(gapFirst, "approval_gap")).toBe(true);
    expect(rowMatchesGovernanceFilter(gapSecond, "approval_gap")).toBe(true);
    expect(rowMatchesGovernanceFilter(gapApproved, "approval_gap")).toBe(true);
    expect(rowMatchesGovernanceFilter(noGap, "approval_gap")).toBe(false);
  });

  it("6b) governance_blocked matcht wenn blockerHint vorhanden", () => {
    expect(
      rowMatchesGovernanceFilter(
        row({ governanceStatus: "waiting_first_approval", openApprovalStage: "first", approvalCount: 0, requiresDualApproval: true, blockerHint: "1. Freigabe fehlt" }),
        "governance_blocked"
      )
    ).toBe(true);
    expect(
      rowMatchesGovernanceFilter(row({ governanceStatus: "approved_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: null }), "governance_blocked")
    ).toBe(false);
  });

  it("6c) requires_dual_approval matcht wenn requiresDualApproval true", () => {
    expect(
      rowMatchesGovernanceFilter(
        row({ governanceStatus: "approved_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: true, blockerHint: null }),
        "requires_dual_approval"
      )
    ).toBe(true);
    expect(
      rowMatchesGovernanceFilter(
        row({ governanceStatus: "approved_released", openApprovalStage: null, approvalCount: 2, requiresDualApproval: false, blockerHint: null }),
        "requires_dual_approval"
      )
    ).toBe(false);
  });

  it("7) keine stillen Truthy/Falsy bei null/undefined governanceInfo", () => {
    expect(rowMatchesGovernanceFilter(row(undefined), "waiting_first_approval")).toBe(false);
    expect(rowMatchesGovernanceFilter(row(), "waiting_first_approval")).toBe(false);
    expect(rowMatchesGovernanceFilter(row({ governanceStatus: "none", openApprovalStage: null, approvalCount: 0, requiresDualApproval: true, blockerHint: null }), "governance_blocked")).toBe(
      false
    );
  });
});
