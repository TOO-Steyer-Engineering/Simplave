import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("Finanzen-Hub Layout", () => {
  it("füllt die Restfläche unter den L3-Tabs, damit Browse-Tabellen inneren Scroll nutzen", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toContain("MODULE_HUB_PAGE_FRAME_CLASS");
    expect(page).toContain("MODULE_HUB_PAGE_PANEL_CLASS");
    expect(page).not.toContain("SimplaveModulePageHeader");
    expect(page).not.toMatch(/className="space-y-4"/);
  });

  it("reicht embeddedInHub an alle Finanzen-Blätter durch", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toMatch(/<SteeringPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<PlanBudgetPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<PaymentsPage[\s\S]*embeddedInHub/);
    expect(page).not.toMatch(/<AccountsPayablePage/);
    expect(page).toMatch(/<FinanceDatevExportPage\s+embeddedInHub/);
  });
});
