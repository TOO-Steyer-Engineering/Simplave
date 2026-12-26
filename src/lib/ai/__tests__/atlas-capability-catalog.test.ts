import { describe, expect, it } from "vitest";

import {
  ATLAS_CAPABILITIES,
  capabilitiesToNavCatalog,
  filterCapabilitiesByPermissions,
  formatCapabilityHelp,
  formatWhatCanAtlasDo,
  isCapabilityListQuery,
  searchAtlasCapabilities,
  visibleSidebarCapabilityPaths,
} from "../atlas-capability-catalog";
import { searchAtlasNavigation } from "../atlas-navigation-catalog";
import { Routes } from "@/lib/routes";

describe("atlas-capability-catalog", () => {
  it("deckt jede sichtbare Demo-Sidebar-Route mindestens einmal ab", () => {
    const catalogPaths = new Set(ATLAS_CAPABILITIES.map((c) => c.path));
    for (const path of visibleSidebarCapabilityPaths()) {
      expect(catalogPaths.has(path), `fehlt: ${path}`).toBe(true);
    }
  });

  it("blendet Hidden-Nav aus der Standardsuche aus", () => {
    expect(searchAtlasCapabilities("kundenakte", 5).some((c) => c.path === Routes.crm.customers)).toBe(
      false,
    );
    expect(searchAtlasCapabilities("kpi cockpit", 5).some((c) => c.path === Routes.projects.reportsKpi)).toBe(
      false,
    );
    expect(searchAtlasCapabilities("plus marktplatz", 5).some((c) => c.path.startsWith("/settings/plus"))).toBe(
      false,
    );
  });

  it("findet Alltag und CRM über natürliche Begriffe", () => {
    expect(searchAtlasCapabilities("leads", 3)[0]?.path).toBe(Routes.crm.leads);
    expect(searchAtlasCapabilities("pipeline", 3)[0]?.path).toBe(Routes.crm.pipeline);
    expect(searchAtlasCapabilities("belegscan", 3)[0]?.path).toBe(Routes.finance.receiptScan);
    expect(searchAtlasCapabilities("lagerbestand", 3)[0]?.path).toBe(Routes.inventory.stock);
    expect(searchAtlasNavigation("artikel", 3)[0]?.path).toBe(Routes.inventory.articles);
  });

  it("leitet den Navigationskatalog aus Capabilities ab", () => {
    const nav = capabilitiesToNavCatalog();
    expect(nav.length).toBe(ATLAS_CAPABILITIES.filter((c) => !c.hidden).length);
    expect(searchAtlasNavigation("notizen", 3)[0]?.path).toBe(Routes.notes.root);
  });

  it("filtert Capabilities nach Rechten", () => {
    const none = filterCapabilitiesByPermissions(ATLAS_CAPABILITIES, new Set());
    expect(none.every((c) => c.permissionKeys.length === 0)).toBe(true);
    const withFinance = filterCapabilitiesByPermissions(
      ATLAS_CAPABILITIES,
      new Set(["finance.manage"]),
    );
    expect(withFinance.some((c) => c.path === Routes.finance.offers)).toBe(true);
  });

  it("erkennt Was-kannst-du-Fragen und formatiert die Hilfe aus dem Katalog", () => {
    expect(isCapabilityListQuery("was kannst du")).toBe(true);
    expect(isCapabilityListQuery("was kannst du alles")).toBe(true);
    expect(isCapabilityListQuery("offene rechnungen")).toBe(false);
    const text = formatWhatCanAtlasDo(ATLAS_CAPABILITIES.slice(0, 8));
    expect(text).toContain("Atlas");
    expect(text.length).toBeGreaterThan(40);
  });

  it("erklärt ein Modul in 2–4 Schritten", () => {
    const lead = ATLAS_CAPABILITIES.find((c) => c.path === Routes.crm.leads);
    expect(lead).toBeDefined();
    const help = formatCapabilityHelp(lead!);
    const steps = help.split("\n").filter((line) => /^\d+\./.test(line));
    expect(steps.length).toBeGreaterThanOrEqual(2);
    expect(steps.length).toBeLessThanOrEqual(4);
  });
});
