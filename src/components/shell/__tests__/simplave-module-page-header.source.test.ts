import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Simplave module page chrome source", () => {
  it("zeigt keinen doppelten Modul-H1 mehr in den Unternehmens-Hubs", () => {
    const finance = readFileSync(
      new URL("../../../app/(main)/dashboard/finance/page.tsx", import.meta.url),
      "utf8",
    );
    const zeit = readFileSync(
      new URL("../../../app/(main)/dashboard/self-service/timetracking/page.tsx", import.meta.url),
      "utf8",
    );
    const settings = readFileSync(
      new URL("../../../app/(main)/settings/overview/page.tsx", import.meta.url),
      "utf8",
    );
    expect(finance).not.toContain("SimplaveModulePageHeader");
    expect(zeit).not.toContain("SimplaveModulePageHeader");
    expect(settings).toMatch(/redirect\(/);
    expect(settings).toContain("Routes.company.overview");
    expect(settings).not.toContain("SimplaveModulePageHeader");
    expect(settings).not.toContain("TreePageHeader");
  });

  it("hängt Leitstand-Anpassen an Datum/KW, nicht an einen Modul-H1", () => {
    const dashboardHeader = readFileSync(
      new URL("../../../app/(main)/dashboard/DashboardPageHeader.tsx", import.meta.url),
      "utf8",
    );
    const grid = readFileSync(
      new URL("../../dashboard/DashboardGrid.tsx", import.meta.url),
      "utf8",
    );
    const page = readFileSync(
      new URL("../../../app/(main)/dashboard/page.tsx", import.meta.url),
      "utf8",
    );
    expect(dashboardHeader).toContain("data-simplave-module-page-header");
    expect(dashboardHeader).not.toContain("<h1");
    expect(dashboardHeader).toContain("nav.simplave.week");
    expect(grid).toContain("DashboardPageHeader");
    expect(grid).toMatch(/trailing=\{/);
    expect(grid).not.toMatch(/useShellMainHeaderSlot\(\s*!isMobile && !editMode/);
    expect(page).not.toContain("DashboardPageHeader");
  });
});
