import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("Vertrieb-Hub CRM-Tabs", () => {
  it("bettet Pipeline/Leads/Chancen ein und gattet den Hub mit CRM oder Finance", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toContain("CrmDashboardPanel");
    expect(page).toContain("AuftragDashboardPanel");
    expect(page).toContain("CrmPipelinePanel");
    expect(page).toContain("CrmLeadsPanel");
    expect(page).toContain("CrmOpportunitiesPanel");
    expect(page).toContain("vertriebVisibleTabs");
    expect(page).toContain("vertriebDefaultTab");
    expect(page).toMatch(/case "akquiseDashboard":/);
    expect(page).toMatch(/case "auftragDashboard":/);
    expect(page).toMatch(/case "pipeline":/);
    expect(page).toContain("getMainAccessContext");
    expect(page).toContain("access.canCrm");
    expect(page).toContain("access.canFinance");
  });

  it("Header nimmt sichtbare Tabs entgegen", () => {
    const header = readFileSync(join(dir, "VertriebHubHeader.tsx"), "utf8");
    // Reiter-Beschriftungen liegen zentral (auch für die Modul-Suche).
    const tabs = readFileSync(join(process.cwd(), "src/lib/nav/module-hub-tabs.ts"), "utf8");
    expect(header).toContain("VERTRIEB_TAB_NAV_KEYS");
    expect(tabs).toMatch(/VERTRIEB_TAB_NAV_KEYS[\s\S]*akquiseDashboard[\s\S]*auftragDashboard/);
    expect(tabs).toContain("nav.crmPipeline");
    expect(tabs).toContain("nav.crmLeads");
    expect(tabs).toContain("nav.crmOpportunities");
    expect(header).toMatch(/tabs:/);
    expect(header).toMatch(/defaultTab:/);
  });

  it("füllt die Restfläche unter den L3-Tabs, damit Pipeline-Spalten die Containerhöhe nutzen", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toContain("MODULE_HUB_PAGE_FRAME_CLASS");
    expect(page).toContain("MODULE_HUB_PAGE_PANEL_CLASS");
    expect(page).not.toContain("SimplaveModulePageHeader");
    expect(page).not.toMatch(/className="space-y-4"/);
  });

  it("reicht embeddedInHub an Beleg-Blätter durch", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toMatch(/<OffersPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<OrdersPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<DeliveryNotesPage\s+embeddedInHub/);
    expect(page).toMatch(/<InvoicesPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<CreditNotesPage[\s\S]*embeddedInHub/);
    expect(page).toMatch(/<DunningPage\s+embeddedInHub/);
    expect(page).toMatch(/<OpenItemsPage[\s\S]*embeddedInHub/);
  });
});
