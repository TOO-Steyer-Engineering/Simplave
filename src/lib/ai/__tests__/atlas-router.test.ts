import { describe, expect, it } from "vitest";

import { extractContactSearchQuery, formatContactLookupBriefing, isContactListQuery } from "../atlas-contact-search";
import { searchAtlasNavigation } from "../atlas-navigation-catalog";
import { routeAtlasMessage } from "../atlas-router";

describe("atlas-router", () => {
  it("routes contact lookup", () => {
    expect(routeAtlasMessage("Telefonnummer von Müller GmbH").kind).toBe("contact_lookup");
    expect(routeAtlasMessage("Wie erreiche ich Kollege Schmidt?").kind).toBe("contact_lookup");
  });

  it("routes contact directory list queries", () => {
    expect(routeAtlasMessage("welche firmen haben kontaktdaten hinterlegt").kind).toBe(
      "contact_directory",
    );
    expect(isContactListQuery("welche firmen haben kontaktdaten hinterlegt")).toBe(true);
  });

  it("does not treat numbered mail follow-up as contact lookup", () => {
    expect(routeAtlasMessage("schreibe mir eine mail zu 1").kind).not.toBe("contact_lookup");
  });

  it("routes settings navigation", () => {
    expect(routeAtlasMessage("Wo stelle ich die Sprache ein?").kind).toBe("navigation");
    expect(searchAtlasNavigation("sprache einstellen", 1)[0]?.path).toContain("/settings/app/locale");
  });

  it("routes research queries", () => {
    expect(routeAtlasMessage("Welche Angebote sind offen?").kind).toBe("research");
    expect(routeAtlasMessage("haben wir dringliche Mahnungen?").kind).toBe("research");
    expect(routeAtlasMessage("offene mahnungen oder rechnungen").kind).toBe("research");
    expect(
      routeAtlasMessage("ich möchte wissen ob mahnungen oder rechnungen ausstehend sind").kind,
    ).toBe("research");
  });

  it("routes document create to document_create", () => {
    expect(routeAtlasMessage("Erstelle Rechnung für Nordbau").kind).toBe("document_create");
  });

  it("falls back to llm with context domains", () => {
    const route = routeAtlasMessage("Erkläre mir den Unterschied zwischen Auftrag und Angebot");
    expect(route.kind).toBe("llm");
    expect(route.domains.length).toBeGreaterThan(0);
  });

  it("findet Notizbuch und Text & Tabellen über Altbegriffe", () => {
    expect(searchAtlasNavigation("notizen", 3)[0]?.path).toBe("/dashboard/notes");
    expect(searchAtlasNavigation("office", 3)[0]?.path).toBe("/dashboard/office");
    expect(searchAtlasNavigation("dateiablage", 3)[0]?.path).toBe("/dashboard/files");
    expect(searchAtlasNavigation("meine freigaben", 3)[0]?.path).toBe("/dashboard/files");
  });

  it("findet Zeiterfassung über Stempeluhr", () => {
    expect(searchAtlasNavigation("stempeluhr", 3)[0]?.path).toBe("/dashboard/self-service/timetracking");
  });

  it("findet Umsatz → Gewinn über umsatz und gewinn", () => {
    expect(searchAtlasNavigation("umsatz", 3)[0]?.path).toBe("/dashboard/finance/steering");
    expect(searchAtlasNavigation("gewinn", 3)[0]?.path).toBe("/dashboard/finance/steering");
    expect(searchAtlasNavigation("umsatz zu gewinn", 3)[0]?.label).toBe("Umsatz → Gewinn");
  });

  it("lenkt nacktes Ablage nicht in die Dateiablage", () => {
    const hits = searchAtlasNavigation("ablage", 5);
    expect(hits.some((h) => h.path === "/dashboard/files")).toBe(false);
  });
});

describe("atlas-contact-search", () => {
  it("extracts contact name", () => {
    expect(extractContactSearchQuery("Telefonnummer von Müller GmbH")).toBe("Müller GmbH");
    expect(extractContactSearchQuery("Wer ist Anna Becker?")).toBe("Anna Becker");
    expect(extractContactSearchQuery("Schmidt & Partner Architekten bitte den kontakt herraussuchen")).toBe(
      "Schmidt & Partner Architekten",
    );
  });

  it("formats empty hits", () => {
    expect(formatContactLookupBriefing("Test", [])).toContain("Keine Kontakte");
  });
});
