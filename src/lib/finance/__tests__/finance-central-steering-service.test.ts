import { describe, expect, it } from "vitest";
import type { OpenItemRow } from "../open-items-service";
import { computeArSnapshotFromItems } from "../finance-central-steering-service";

function row(partial: Partial<OpenItemRow> & Pick<OpenItemRow, "id" | "open_amount_cents">): OpenItemRow {
  return {
    invoice_number: null,
    customer_id: "c1",
    customer_name: null,
    due_date: null,
    total_cents: partial.open_amount_cents,
    currency_code: "EUR",
    issue_date: null,
    receivables_status: "open",
    aging_bucket: "current",
    days_overdue: 0,
    is_dunning_eligible: false,
    ...partial,
  } as OpenItemRow;
}

describe("finance-central-steering-service", () => {
  it("computeArSnapshotFromItems classifies due today vs overdue vs not due", () => {
    const asOf = "2026-03-15";
    const items: OpenItemRow[] = [
      row({
        id: "1",
        open_amount_cents: 100,
        due_date: "2026-03-15",
        is_overdue: false,
        receivables_status: "open",
      }),
      row({
        id: "2",
        open_amount_cents: 200,
        due_date: "2026-03-01",
        is_overdue: true,
        receivables_status: "overdue",
      }),
      row({
        id: "3",
        open_amount_cents: 300,
        due_date: "2026-04-01",
        is_overdue: false,
        receivables_status: "open",
      }),
    ];
    const s = computeArSnapshotFromItems(items, asOf);
    expect(s.openCount).toBe(3);
    expect(s.openTotal.unifiedSumMinor).toBe(600);
    expect(s.dueTodayCount).toBe(1);
    expect(s.dueToday.unifiedSumMinor).toBe(100);
    expect(s.overdueCount).toBe(1);
    expect(s.overdue.unifiedSumMinor).toBe(200);
    expect(s.notDueYetCount).toBe(1);
    expect(s.notDueYet.unifiedSumMinor).toBe(300);
    expect(s.openNoDueDateCount).toBe(0);
    expect(s.openNoDueDate.unifiedSumMinor).toBe(0);
  });

  it("computeArSnapshotFromItems tracks rows without due_date", () => {
    const asOf = "2026-03-15";
    const items: OpenItemRow[] = [
      row({
        id: "a",
        open_amount_cents: 50,
        due_date: null,
        is_overdue: false,
        receivables_status: "open",
      }),
    ];
    const s = computeArSnapshotFromItems(items, asOf);
    expect(s.openCount).toBe(1);
    expect(s.openTotal.unifiedSumMinor).toBe(50);
    expect(s.openNoDueDateCount).toBe(1);
    expect(s.openNoDueDate.unifiedSumMinor).toBe(50);
    expect(s.dueTodayCount).toBe(0);
    expect(s.overdueCount).toBe(0);
    expect(s.notDueYetCount).toBe(0);
  });

  it("does not treat cash-out or AP concepts (pure AR aggregation)", () => {
    const snap = computeArSnapshotFromItems([], "2026-01-01");
    expect(snap.openTotal.unifiedSumMinor).toBe(0);
    expect(snap.openCount).toBe(0);
  });
});
