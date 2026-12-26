import { describe, expect, it } from "vitest";
import { buildOpenItemsExportHref } from "@/app/(main)/dashboard/finance/open-items/_lib/open-items-client-query";
import {
  buildOpenItemsHref,
  openItemsFiltersActive,
  parseOpenItemsPageQuery,
  serializeOpenItemsPageQuery,
} from "@/lib/finance/open-items-query";
import { Routes } from "@/lib/routes";

describe("parseOpenItemsPageQuery", () => {
  it("parses canonical filter flags", () => {
    const q = parseOpenItemsPageQuery({
      overdue: "1",
      dunning: "1",
      legacyDunning: "1",
      q: " INV-1 ",
      customer: "cust-1",
      aging: "1_30",
      status: "partial",
      minAmount: "100.50",
      priority: "high",
      asOf: "2026-07-01",
      dueSlice: "due_soon",
      sort: "oldest_due",
    });

    expect(q).toEqual({
      overdue: true,
      dunning: true,
      legacyDunning: true,
      q: "INV-1",
      customer: "cust-1",
      aging: "1_30",
      status: "partial",
      minAmount: "100.50",
      priority: "high",
      asOf: "2026-07-01",
      dueSlice: "due_soon",
      sort: "oldest_due",
    });
  });

  it("omits default priority sort from query", () => {
    const q = parseOpenItemsPageQuery({ sort: "priority" });
    expect(q.sort).toBeUndefined();
  });
});

describe("buildOpenItemsHref / export", () => {
  it("round-trips filters for shareable URLs", () => {
    const query = parseOpenItemsPageQuery({
      overdue: "1",
      q: "test",
      sort: "largest_open",
    });
    const href = buildOpenItemsHref(query);
    expect(href).toBe(`${Routes.finance.openItems}?overdue=1&q=test&sort=largest_open`);
    expect(openItemsFiltersActive(query)).toBe(true);
  });

  it("builds CSV export href with same query params", () => {
    const params = serializeOpenItemsPageQuery({
      dunning: true,
      asOf: "2026-07-01",
    });
    expect(buildOpenItemsExportHref({ dunning: true, asOf: "2026-07-01" })).toBe(
      `${Routes.finance.openItems}/export.csv?${params.toString()}`,
    );
  });
});
