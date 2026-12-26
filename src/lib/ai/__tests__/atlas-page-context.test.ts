import { describe, expect, it } from "vitest";

import {
  domainForPathname,
  formatPageContextBlock,
  parseAtlasPageContext,
  refineResearchDomainsForPage,
  resolveCapabilityForPath,
  suggestedStepsForPath,
} from "../atlas-page-context";
import { Routes } from "@/lib/routes";

describe("atlas-page-context", () => {
  it("ordnet /dashboard/crm/leads der Lead-Capability zu", () => {
    const cap = resolveCapabilityForPath(Routes.crm.leads);
    expect(cap?.path).toBe(Routes.crm.leads);
    expect(cap?.sidebarSectionId).toBe("crm");
  });

  it("nimmt die spezifischste Route bei verschachtelten Pfaden", () => {
    const cap = resolveCapabilityForPath(`${Routes.crm.leads}/abc-123`);
    expect(cap?.path).toBe(Routes.crm.leads);
  });

  it("schlägt nächste Schritte der aktuellen Sektion vor, nicht Mahnungen auf CRM", () => {
    const steps = suggestedStepsForPath(Routes.crm.leads);
    expect(steps.some((s) => s.path === Routes.crm.pipeline || s.path === Routes.crm.opportunities)).toBe(
      true,
    );
    expect(steps.some((s) => s.path.includes("dunning"))).toBe(false);
  });

  it("formatiert einen Seitensicht-Block", () => {
    const block = formatPageContextBlock({ pathname: Routes.crm.leads });
    expect(block).toMatch(/Lead/i);
    expect(block).not.toMatch(/Mahnung/i);
  });

  it("lenkt eine allgemeine Übersicht auf die Domäne der aktuellen Seite", () => {
    expect(domainForPathname(Routes.crm.leads)).toBe("crm");
    expect(
      refineResearchDomainsForPage(["overview", "invoices", "dunning"], "crm"),
    ).toEqual(["crm"]);
    expect(refineResearchDomainsForPage(["invoices"], "crm")).toEqual(["invoices"]);
    expect(refineResearchDomainsForPage(["crm"], "crm")).toEqual(["crm"]);
    expect(refineResearchDomainsForPage(["overview"], undefined)).toEqual(["overview"]);
  });

  it("parst gültige Page-Context-Payloads", () => {
    expect(parseAtlasPageContext({ pathname: Routes.crm.leads, entityId: "l-1" })).toEqual({
      pathname: Routes.crm.leads,
      entityId: "l-1",
    });
    expect(parseAtlasPageContext({ pathname: "" })).toBeNull();
    expect(parseAtlasPageContext(null)).toBeNull();
  });
});
