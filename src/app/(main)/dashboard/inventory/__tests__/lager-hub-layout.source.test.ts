import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("Lager-Hub Layout", () => {
  it("füllt die Restfläche unter den L3-Tabs, damit Browse-Tabellen inneren Scroll nutzen", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toContain("MODULE_HUB_PAGE_FRAME_CLASS");
    expect(page).not.toContain("SimplaveModulePageHeader");
    expect(page).not.toMatch(/className="space-y-4"/);
  });

  it("reicht embeddedInHub an alle Lager-Blätter durch", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toMatch(/resolveLagerAssetsSection/);
    expect(page).toMatch(/<AssetsPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<ArticlesPage\s+embeddedInHub/);
    expect(page).toMatch(/<StockPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<MovementsPage\s+embeddedInHub/);
    expect(page).toMatch(/<TransfersPage\s+embeddedInHub/);
    expect(page).toMatch(/<ReservationsPage\s+embeddedInHub/);
    expect(page).toMatch(/<CountsPage\s+embeddedInHub/);
  });

  it("LagerHubHeader zeigt Firmenausstattung als ContextTabs-Kinder statt NativeSelect", () => {
    const header = readFileSync(join(dir, "LagerHubHeader.tsx"), "utf8");
    expect(header).toMatch(/ContextTabs/);
    expect(header).toMatch(/LAGER_ASSETS_SECTIONS/);
    expect(header).toMatch(/lagerChromeLeafTabs/);
    expect(header).not.toMatch(/ModuleHubL3Header/);
    expect(header).toMatch(/id === ["']overview["']/);
  });
});
