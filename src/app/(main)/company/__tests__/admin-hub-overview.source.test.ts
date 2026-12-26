import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const overview = readFileSync(join(dir, "../overview/page.tsx"), "utf8");

describe("company admin hub overview embeds", () => {
  it("embeddet Unterseiten für alle Cluster inkl. Nummernkreise und Unternehmen", () => {
    expect(overview).toContain("ProjectsSequencesPage");
    expect(overview).toContain("HrSequencesPage");
    expect(overview).toContain("FinanceSequencesPage");
    expect(overview).toContain("CompanyLocationsPage");
    expect(overview).toContain("CompanyLegalEntitiesPage");
    expect(overview).toContain("CompanyBankingPage");
    expect(overview).toContain("CompanyBrandingPage");
    expect(overview).toContain("AccessPage");
    expect(overview).not.toContain("AdminAllgemeinSections");
    expect(overview).toContain("resolveAdminSection");
  });

  it("füllt die Restfläche unter den L3-Tabs, damit Browse-Tabellen inneren Scroll nutzen", () => {
    expect(overview).toContain("MODULE_HUB_PAGE_FRAME_CLASS");
    expect(overview).not.toMatch(/className="space-y-4"/);
  });
});
