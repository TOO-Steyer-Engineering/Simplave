import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { FINANCE_PARTNERS_CLOSURE_BUILDING_BLOCKS } from "@/lib/finance/finance-projects-finance-partners-closure-scope";

describe("finance partners stub closure (09)", () => {
  it("exposes stable finance routes used by the partners hub", () => {
    expect(Routes.finance.partners).toBe("/dashboard/finance/partners");
    expect(Routes.finance.customers).toBe("/dashboard/finance/customers");
    expect(Routes.finance.vendors).toContain("finance-core-vendors");
  });

  it("keeps a non-empty typed closure registry", () => {
    expect(FINANCE_PARTNERS_CLOSURE_BUILDING_BLOCKS.length).toBeGreaterThan(0);
    const hub = FINANCE_PARTNERS_CLOSURE_BUILDING_BLOCKS.find((b) => b.id === "finance-partners-hub-page");
    expect(hub?.decision).toBe("stabilize_now");
  });
});
