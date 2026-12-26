import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pageSrc = readFileSync(new URL("../page.tsx", import.meta.url), "utf8");

describe("HR documents list route", () => {
  it("explains that documents live on the employee record", () => {
    expect(pageSrc).toContain("hrDocuments.noItems");
    expect(pageSrc).toContain("Routes.hr.employees");
    expect(pageSrc).not.toContain("redirect(Routes.hr.employees)");
  });
});
