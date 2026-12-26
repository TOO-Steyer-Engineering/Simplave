import { describe, expect, it } from "vitest";
import {
  financeSteeringQueryToCentralSteeringQuery,
  financeSteeringQueryToPaymentsListHref,
  parseFinanceTrendComparisonQuery,
  serializeFinanceTrendComparisonQuery,
} from "../finance-trend-comparison-query";
import { Routes } from "@/lib/routes";
import { evaluateComparisonPair } from "../finance-trend-comparison-foundation";

describe("finance-trend-comparison-query", () => {
  it("parse + serialize round-trip for core keys", () => {
    const sp = {
      from: "2025-01-01",
      to: "2025-03-01",
      grain: "week",
      customer: "550e8400-e29b-41d4-a716-446655440000",
      rec_status: "open",
      pay_status: "succeeded",
    };
    const q = parseFinanceTrendComparisonQuery(sp);
    const again = parseFinanceTrendComparisonQuery(
      Object.fromEntries(serializeFinanceTrendComparisonQuery(q).entries())
    );
    expect(again.from).toBe(q.from);
    expect(again.to).toBe(q.to);
    expect(again.granularity).toBe(q.granularity);
    expect(again.customerId).toBe(q.customerId);
    expect(again.receivablesStatus).toBe(q.receivablesStatus);
    expect(again.paymentStatus).toBe(q.paymentStatus);
  });

  it("maps steering window to Central Steering (Phase 2 links)", () => {
    const q = parseFinanceTrendComparisonQuery({
      from: "2025-02-01",
      to: "2025-02-28",
      grain: "month",
    });
    const c = financeSteeringQueryToCentralSteeringQuery(q);
    expect(c.processFrom).toBe("2025-02-01");
    expect(c.processTo).toBe("2025-02-28");
    expect(c.asOf).toBe("2025-02-28");
  });

  it("payments drilldown preserves dates and optional status", () => {
    const q = parseFinanceTrendComparisonQuery({
      from: "2025-01-10",
      to: "2025-01-20",
      pay_status: "pending",
    });
    const href = financeSteeringQueryToPaymentsListHref(q, Routes.finance.payments);
    expect(href).toContain("date_from=2025-01-10");
    expect(href).toContain("date_to=2025-01-20");
    expect(href).toContain("status=pending");
  });

  it("vendor/expense module paths stay base routes (no trend window query contract on those pages)", () => {
    expect(Routes.finance.vendorPaymentRuns).toMatch(/^\/dashboard\//);
    expect(Routes.finance.vendorPaymentReporting).toMatch(/^\/dashboard\//);
    expect(Routes.finance.expenseReceipts).toMatch(/^\/dashboard\//);
  });

  it("cash_in_vs_cash_out pair remains allowed per foundation", () => {
    expect(evaluateComparisonPair("cash_in_vs_cash_out").allowance).toBe("allowed");
  });
});
