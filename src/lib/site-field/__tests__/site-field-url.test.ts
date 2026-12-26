import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { parseSiteFieldSection, siteFieldHref } from "@/lib/site-field/site-field-url";

describe("siteFieldHref", () => {
  it("bleibt ohne Projekt auf der Baustellen-Seite", () => {
    expect(siteFieldHref(null)).toBe(Routes.site);
  });

  it("hängt Projekt und Abschnitt an", () => {
    expect(siteFieldHref("p1", "wiki")).toBe(`${Routes.site}?project=p1&section=wiki`);
  });
});

describe("parseSiteFieldSection", () => {
  it("fällt auf Heute zurück", () => {
    expect(parseSiteFieldSection(undefined)).toBe("today");
    expect(parseSiteFieldSection("admin")).toBe("today");
  });

  it("nimmt die Baustellen-Abschnitte", () => {
    for (const section of ["today", "diary", "tasks", "files", "handovers", "reports", "wiki"]) {
      expect(parseSiteFieldSection(section)).toBe(section);
    }
  });

  it("leitet alte Links um", () => {
    expect(parseSiteFieldSection("punch")).toBe("today");
    expect(parseSiteFieldSection("measures")).toBe("tasks");
  });
});
