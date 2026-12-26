import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  buildOpenItemsAgingHref,
  buildOpenItemsListHref,
  buildApStockDrilldownHref,
} from "../receivables-vs-liabilities-phase-2-links";
import type { CentralSteeringQuery } from "../central-steering-query";

const baseQuery: CentralSteeringQuery = {
  asOf: "2026-03-20",
  processFrom: "2026-03-01",
  processTo: "2026-03-31",
};

describe("receivables-vs-liabilities-phase-2-links", () => {
  it("buildOpenItemsListHref includes asOf, customer, dueSlice", () => {
    const href = buildOpenItemsListHref(
      { ...baseQuery, customerId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
      { dueSlice: "overdue" }
    );
    expect(href.startsWith(`${Routes.finance.openItems}?`)).toBe(true);
    expect(href).toContain("asOf=2026-03-20");
    expect(href).toContain("dueSlice=overdue");
    expect(href).toContain("customer=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
  });

  it("buildOpenItemsAgingHref sets aging bucket", () => {
    const href = buildOpenItemsAgingHref(baseQuery, "1_30");
    expect(href).toContain("aging=1_30");
    expect(href).toContain("asOf=2026-03-20");
  });

  it("buildApStockDrilldownHref points to accounts payable with open liability", () => {
    const href = buildApStockDrilldownHref(baseQuery, "open_liabilities");
    expect(href.startsWith(Routes.finance.accountsPayable)).toBe(true);
    expect(href).toContain("apOpen=1");
    expect(href).toContain("asOf=2026-03-20");
  });
});
