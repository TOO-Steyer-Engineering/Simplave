import { describe, expect, it } from "vitest";

import { listTableDateInputClass } from "@/components/list/list-table-filters-classes";

describe("listTableDateInputClass", () => {
  it("gibt Datumsfiltern genug Breite für lange Monatsnamen", () => {
    expect(listTableDateInputClass()).toContain("min-w-[14rem]");
    expect(listTableDateInputClass()).toContain("w-[14rem]");
  });
});
