import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectAdminDashboard.tsx"),
  "utf8",
);

describe("ProjectAdminDashboard source", () => {
  it("nutzt Stat-Karten und die Rechnungstabelle, keine Strang-Essays", () => {
    expect(src).toMatch(/ui-stat-card/);
    expect(src).toMatch(/ProjectFinanceInvoicesBrowseTable/);
    expect(src).not.toMatch(/ui-strand-section/);
    expect(src).not.toMatch(/strandSectionBTitle/);
    expect(src).not.toMatch(/hoursMonetaryLineIntro/);
  });
});
