import { describe, expect, it } from "vitest";
import {
  accountsPayableOpenCurrencyCodes,
  classifyAccountsPayableDueSlice,
  computeAccountsPayableOverdueAgingBucket,
  isOpenLiabilityRow,
  reduceAccountsPayableAggregates,
  reduceAccountsPayableAgingSummary,
} from "../accounts-payable-service";

describe("accounts-payable-service", () => {
  const today = "2026-03-26";

  it("isOpenLiabilityRow excludes draft and paid", () => {
    expect(isOpenLiabilityRow("open", 100)).toBe(true);
    expect(isOpenLiabilityRow("partially_paid", 50)).toBe(true);
    expect(isOpenLiabilityRow("draft", 100)).toBe(false);
    expect(isOpenLiabilityRow("paid", 0)).toBe(false);
    expect(isOpenLiabilityRow("open", 0)).toBe(false);
  });

  it("classifyAccountsPayableDueSlice", () => {
    expect(classifyAccountsPayableDueSlice("2026-04-01", today)).toBe("not_due");
    expect(classifyAccountsPayableDueSlice("2026-03-26", today)).toBe("due_today");
    expect(classifyAccountsPayableDueSlice("2026-03-20", today)).toBe("overdue");
    expect(classifyAccountsPayableDueSlice("", today)).toBe("no_due_date");
    expect(classifyAccountsPayableDueSlice("not-a-date", today)).toBe("no_due_date");
  });

  it("computeAccountsPayableOverdueAgingBucket", () => {
    expect(computeAccountsPayableOverdueAgingBucket("2026-03-25", today)).toBe("1_30");
    expect(computeAccountsPayableOverdueAgingBucket("2025-11-01", today)).toBe("90_plus");
  });

  it("reduceAccountsPayableAggregates partitions amounts", () => {
    const agg = reduceAccountsPayableAggregates(
      [
        { dueDate: "2026-04-01", remainingMinor: 1000, status: "open" },
        { dueDate: "2026-03-26", remainingMinor: 500, status: "open" },
        { dueDate: "2026-03-01", remainingMinor: 200, status: "partially_paid" },
        { dueDate: "2026-03-01", remainingMinor: 99, status: "draft" },
      ],
      today
    );
    expect(agg.openTotalMinor).toBe(1000);
    expect(agg.dueTodayTotalMinor).toBe(500);
    expect(agg.overdueTotalMinor).toBe(200);
    expect(agg.openCount).toBe(1);
    expect(agg.dueTodayCount).toBe(1);
    expect(agg.overdueCount).toBe(1);
    expect(agg.noDueDateTotalMinor).toBe(0);
    expect(agg.noDueDateCount).toBe(0);
  });

  it("reduceAccountsPayableAggregates counts no_due_date slice", () => {
    const agg = reduceAccountsPayableAggregates(
      [
        { dueDate: "", remainingMinor: 400, status: "open" },
        { dueDate: "2026-04-01", remainingMinor: 100, status: "open" },
      ],
      today
    );
    expect(agg.noDueDateTotalMinor).toBe(400);
    expect(agg.noDueDateCount).toBe(1);
    expect(agg.openTotalMinor).toBe(100);
    expect(agg.openCount).toBe(1);
  });

  it("reduceAccountsPayableAgingSummary buckets not-due into current", () => {
    const s = reduceAccountsPayableAgingSummary(
      [{ dueDate: "2026-04-01", remainingMinor: 100, status: "open" }],
      today
    );
    const cur = s.find((x) => x.bucket === "current");
    expect(cur?.count).toBe(1);
    expect(cur?.sumRemainingMinor).toBe(100);
  });

  it("accountsPayableOpenCurrencyCodes ignores closed rows and reports mixed codes", () => {
    expect(
      accountsPayableOpenCurrencyCodes([
        { currencyCode: "KZT", remainingMinor: 100, status: "open" },
        { currencyCode: "EUR", remainingMinor: 50, status: "partially_paid" },
        { currencyCode: "USD", remainingMinor: 10, status: "paid" },
      ]),
    ).toEqual(["EUR", "KZT"]);
    expect(
      accountsPayableOpenCurrencyCodes([
        { currencyCode: "KZT", remainingMinor: 100, status: "open" },
        { currencyCode: "KZT", remainingMinor: 20, status: "open" },
      ]),
    ).toEqual(["KZT"]);
  });
});
