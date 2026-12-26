import { describe, expect, it } from "vitest";
import {
  assertProjectApprovalAllowsExternalBinding,
  FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR,
  isProjectApprovalEligibleMemberRole,
  parseFinanceInvoiceProjectApprovalRow,
  type FinanceInvoiceProjectApprovalRow,
} from "../finance-invoice-project-approval";

const baseApproval = (): FinanceInvoiceProjectApprovalRow => ({
  id: "a1",
  tenant_id: "t1",
  invoice_id: "i1",
  project_id: "p1",
  approval_state: "pending",
  approval_role_basis: "project_lead",
  approved_by_user_id: null,
  approved_at: null,
  rejected_by_user_id: null,
  rejected_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

describe("finance-invoice-project-approval", () => {
  it("accepts eligible member roles and rejects others", () => {
    expect(isProjectApprovalEligibleMemberRole("project_lead")).toBe(true);
    expect(isProjectApprovalEligibleMemberRole("pl")).toBe(true);
    expect(isProjectApprovalEligibleMemberRole("member")).toBe(false);
  });

  it("parses valid approval rows and rejects invalid payloads", () => {
    const row = baseApproval();
    expect(parseFinanceInvoiceProjectApprovalRow(row)).toEqual(row);
    expect(parseFinanceInvoiceProjectApprovalRow(null)).toBeNull();
    expect(parseFinanceInvoiceProjectApprovalRow({ id: "x" })).toBeNull();
  });

  it("gate: no project_id skips approval check", () => {
    expect(() => assertProjectApprovalAllowsExternalBinding(null, null)).not.toThrow();
    expect(() => assertProjectApprovalAllowsExternalBinding("", null)).not.toThrow();
  });

  it("gate: project without row throws required", () => {
    expect(() => assertProjectApprovalAllowsExternalBinding("p1", null)).toThrow(
      FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR.required
    );
  });

  it("gate: pending/rejected require resolution", () => {
    const pending = { ...baseApproval(), approval_state: "pending" as const };
    expect(() => assertProjectApprovalAllowsExternalBinding("p1", pending)).toThrow(
      FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR.required
    );
    const rejected = { ...baseApproval(), approval_state: "rejected" as const };
    expect(() => assertProjectApprovalAllowsExternalBinding("p1", rejected)).toThrow(
      FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR.rejected
    );
  });

  it("gate: approved passes", () => {
    const approved = { ...baseApproval(), approval_state: "approved" as const };
    expect(() => assertProjectApprovalAllowsExternalBinding("p1", approved)).not.toThrow();
  });
});
