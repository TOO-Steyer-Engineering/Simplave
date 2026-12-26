import { describe, expect, it } from "vitest";
import { aggregateProjectFinanceKpis, statusBucketForKpi } from "../project-finance-read-model";

describe("project-finance-read-model", () => {
  it("maps issued to sent bucket for KPIs", () => {
    expect(statusBucketForKpi("issued")).toBe("sent");
    expect(statusBucketForKpi("sent")).toBe("sent");
    expect(statusBucketForKpi("unknown")).toBe("other");
  });

  it("aggregates open receivables as sent + overdue cents", () => {
    const kpis = aggregateProjectFinanceKpis([
      { status: "sent", total_cents: 1000, approval_state: null },
      { status: "overdue", total_cents: 500, approval_state: "pending" },
      { status: "paid", total_cents: 200, approval_state: "approved" },
    ]);
    expect(kpis.sum_cents_open_receivables).toBe(1500);
    expect(kpis.sum_cents_paid).toBe(200);
    expect(kpis.invoice_count).toBe(3);
    expect(kpis.approval_pending_count).toBe(1);
    expect(kpis.approval_approved_count).toBe(1);
  });

  it("counts rejected approvals for KPIs", () => {
    const kpis = aggregateProjectFinanceKpis([
      { status: "draft", total_cents: 100, approval_state: "rejected" },
    ]);
    expect(kpis.approval_rejected_count).toBe(1);
    expect(kpis.approval_pending_count).toBe(0);
  });
});
