import { describe, expect, it } from "vitest";
import {
  buildFinanceInvoicesListHrefForProject,
  buildFinanceInvoicesPendingApprovalListHref,
  buildFinanceInvoicesPendingApprovalTenantHref,
  filterFinanceInvoiceRowsByPendingApprovalIds,
  filterFinanceInvoiceRowsByProjectAndPendingApprovalIds,
  filterFinanceInvoiceRowsByProjectId,
  FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY,
  FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY,
  isFinanceInvoicesApprovalPendingQueryParamTrue,
  isFinanceInvoicesListProjectIdParam,
} from "@/lib/finance/finance-invoices-list-project-filter";

describe("finance-invoices-list-project-filter", () => {
  const pid = "aaaaaaaa-bbbb-4ccc-8eee-eeeeeeeeeeee";

  it("validates UUID-shaped project id params", () => {
    expect(isFinanceInvoicesListProjectIdParam(pid)).toBe(true);
    expect(isFinanceInvoicesListProjectIdParam("not-a-uuid")).toBe(false);
  });

  it("builds list href with project query key", () => {
    const href = buildFinanceInvoicesListHrefForProject(pid);
    expect(href).toContain(`${FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY}=`);
    expect(href).toContain(pid);
  });

  it("filters rows by project_id", () => {
    const rows = [
      { id: "1", project_id: pid },
      { id: "2", project_id: null },
      { id: "3", project_id: "bbbbbbbb-bbbb-4ccc-8eee-eeeeeeeeeeee" },
    ];
    const out = filterFinanceInvoiceRowsByProjectId(rows, pid);
    expect(out.map((r) => r.id)).toEqual(["1"]);
  });

  it("parses approvalPending query flag", () => {
    expect(isFinanceInvoicesApprovalPendingQueryParamTrue("1")).toBe(true);
    expect(isFinanceInvoicesApprovalPendingQueryParamTrue("true")).toBe(true);
    expect(isFinanceInvoicesApprovalPendingQueryParamTrue("no")).toBe(false);
  });

  it("builds pending-approval list href", () => {
    const href = buildFinanceInvoicesPendingApprovalListHref(pid);
    expect(href).toContain(`${FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY}=`);
    expect(href).toContain(`${FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY}=`);
  });

  it("builds tenant-wide pending-approval href without projectId", () => {
    const href = buildFinanceInvoicesPendingApprovalTenantHref();
    expect(href).toContain(`${FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY}=1`);
    expect(href).not.toContain(`${FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY}=`);
  });

  it("filters by pending invoice ids without project", () => {
    const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const out = filterFinanceInvoiceRowsByPendingApprovalIds(rows, new Set(["b"]));
    expect(out.map((r) => r.id)).toEqual(["b"]);
  });

  it("filters by project and pending invoice ids", () => {
    const rows = [
      { id: "a", project_id: pid },
      { id: "b", project_id: pid },
      { id: "c", project_id: pid },
    ];
    const pending = new Set(["a", "c"]);
    const out = filterFinanceInvoiceRowsByProjectAndPendingApprovalIds(rows, pid, pending);
    expect(out.map((r) => r.id)).toEqual(["a", "c"]);
  });
});
