import { describe, expect, it } from "vitest";
import {
  ARNI_L1_IDS,
  DEFAULT_PROJECT_L3_TAB,
  PROJECT_L3_TABS,
  UNTERNEHMEN_SHEET_L2_IDS,
  mapProjectPathToTab,
  projectCanonicalHref,
  resolveContextTab,
} from "../arni-menu-ia";

describe("arni-menu-ia", () => {
  it("hat Dashboard plus drei Accordion-L1-IDs", () => {
    expect([...ARNI_L1_IDS]).toEqual(["dashboard", "meine-arbeit", "projekte", "unternehmen"]);
  });

  it("resolved ungültige tabs auf fallback", () => {
    expect(resolveContextTab("nope", PROJECT_L3_TABS, DEFAULT_PROJECT_L3_TAB)).toBe("overview");
    expect(resolveContextTab("aufgaben", PROJECT_L3_TABS, DEFAULT_PROJECT_L3_TAB)).toBe("aufgaben");
  });

  it("mappt alte Projekt-Pfade", () => {
    const id = "p1";
    expect(mapProjectPathToTab(`/dashboard/projects/${id}/work/aufgaben`, id)).toEqual({
      tab: "aufgaben",
    });
    expect(mapProjectPathToTab(`/dashboard/projects/${id}/plan/meilensteine`, id)).toEqual({
      tab: "meilensteine",
    });
    expect(mapProjectPathToTab(`/dashboard/projects/${id}/change-risk`, id)).toEqual({
      redirectToOverview: true,
    });
  });

  it("baut kanonische Projekt-URL", () => {
    expect(projectCanonicalHref("p1", "mitglieder")).toBe(
      "/dashboard/projects/p1?tab=mitglieder",
    );
    expect(projectCanonicalHref("p2", "dateien")).toBe("/dashboard/projects/p2?tab=dateien");
  });

  it("Unternehmen-Sheet ohne meilensteine/mitglieder/einstellungen-L2", () => {
    expect([...UNTERNEHMEN_SHEET_L2_IDS]).toEqual(["organigram"]);
    expect(UNTERNEHMEN_SHEET_L2_IDS).not.toContain("meilensteine");
    expect(UNTERNEHMEN_SHEET_L2_IDS).not.toContain("mitglieder");
    expect(UNTERNEHMEN_SHEET_L2_IDS).not.toContain("admin");
    expect(UNTERNEHMEN_SHEET_L2_IDS).not.toContain("einstellungen");
  });
});
