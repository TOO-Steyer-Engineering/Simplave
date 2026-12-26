import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { grossAmountGrossToMinor } from "../ap-liabilities-steering-service";

describe("ap-liabilities-steering-service", () => {
  it("stock loader section in source file does not reference process tables before process loaders", () => {
    const file = resolve(__dirname, "../ap-liabilities-steering-service.ts");
    const src = readFileSync(file, "utf8");
    const idx = src.indexOf("async function loadPlannedOutflow");
    expect(idx).toBeGreaterThan(0);
    const stockPart = src.slice(0, idx);
    expect(stockPart).not.toContain("vendor_payment_run_items");
    expect(stockPart).not.toContain("expense_receipts");
    expect(stockPart).toContain("getAccountsPayableAggregates");
  });

  it("planned outflow applies process window on created_at (same UTC pattern as executed_at)", () => {
    const file = resolve(__dirname, "../ap-liabilities-steering-service.ts");
    const src = readFileSync(file, "utf8");
    const plannedStart = src.indexOf("async function loadPlannedOutflow");
    const plannedEnd = src.indexOf("async function loadExecutedOutflow");
    expect(plannedStart).toBeGreaterThan(0);
    expect(plannedEnd).toBeGreaterThan(plannedStart);
    const plannedFn = src.slice(plannedStart, plannedEnd);
    expect(plannedFn).toContain('.gte("created_at"');
    expect(plannedFn).toContain('.lte("created_at"');
    expect(plannedFn).toContain("vendor_payment_run_item_created_at");
  });

  it("gross to minor conversion is deterministic", () => {
    expect(grossAmountGrossToMinor("10.505")).toBe(1051);
    expect(grossAmountGrossToMinor(1)).toBe(100);
  });
});
