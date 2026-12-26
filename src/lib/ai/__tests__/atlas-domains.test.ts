import { describe, expect, it } from "vitest";

import {
  detectAtlasResearchIntent,
  domainsToLoad,
  resolveAtlasDomains,
  resolveChatContextSections,
} from "../atlas-domains";

describe("atlas-domains", () => {
  it("erkennt Übersicht als alle operativen Domänen", () => {
    const domains = resolveAtlasDomains("Gib mir eine Übersicht");
    expect(domains.has("overview")).toBe(true);
    expect(domainsToLoad(domains)).toContain("offers");
    expect(domainsToLoad(domains)).toContain("dunning");
  });

  it("erkennt Einzeldomänen", () => {
    expect(resolveAtlasDomains("offene Angebote").has("offers")).toBe(true);
    expect(resolveAtlasDomains("Auftragsstatus").has("orders")).toBe(true);
    expect(resolveAtlasDomains("Lieferscheine offen").has("deliveries")).toBe(true);
    expect(resolveAtlasDomains("Lieferanten Verbindlichkeiten").has("procurement")).toBe(true);
    expect(resolveAtlasDomains("offene Leads").has("crm")).toBe(true);
    expect(resolveAtlasDomains("meine Aufgaben").has("tasks")).toBe(true);
    expect(resolveAtlasDomains("letzte Notizen").has("notes")).toBe(true);
    expect(resolveAtlasDomains("ungelesene mails").has("mail")).toBe(true);
    expect(resolveAtlasDomains("nächste Termine").has("calendar")).toBe(true);
    expect(resolveAtlasDomains("lagerbestand kritisch").has("inventory")).toBe(true);
    expect(resolveAtlasDomains("belegscan offen").has("receipt_scan")).toBe(true);
  });

  it("unterscheidet Recherche von Erstell-Auftrag", () => {
    expect(detectAtlasResearchIntent("Welche Mahnungen sind offen?")).toEqual({
      domains: expect.arrayContaining(["dunning"]),
    });
    expect(detectAtlasResearchIntent("Schreibe Mahnung für Müller GmbH")).toBeNull();
    expect(detectAtlasResearchIntent("Erstelle Angebot für Nordbau")).toBeNull();
    expect(detectAtlasResearchIntent("Was steht an im Projekt?")).toEqual({
      domains: expect.arrayContaining(["projects"]),
    });
  });
});

describe("Morphologie überfällig/unbezahlt (A2.3)", () => {
  it("erkennt umgangssprachliche Recherche zu Überfälligkeit/Zahlungsstatus", () => {
    expect(detectAtlasResearchIntent("zeig mal was überfällig is")).toEqual({
      domains: expect.arrayContaining(["overview"]),
    });
    expect(detectAtlasResearchIntent("unbezahlte rechnungen?")).toEqual({
      domains: expect.arrayContaining(["invoices"]),
    });
    expect(detectAtlasResearchIntent("was ist noch fällig?")).toEqual({
      domains: expect.arrayContaining(["overview"]),
    });
  });

  it("erkennt isoliertes Trigger-Wort: überfällig (Umlaut-Wortgrenze)", () => {
    expect(detectAtlasResearchIntent("rechnungen überfällig")).toEqual({
      domains: expect.arrayContaining(["invoices"]),
    });
  });

  it("erkennt isoliertes Trigger-Wort: nich bezahlt (optionales t)", () => {
    expect(detectAtlasResearchIntent("wer hat noch nich bezahlt")).toEqual({
      domains: expect.arrayContaining(["invoices"]),
    });
  });
});

describe("credit_notes-Domäne (AS1.4)", () => {
  it("erkennt Gutschrift-Anfragen", () => {
    expect(resolveAtlasDomains("welche gutschriften haben wir?").has("credit_notes")).toBe(true);
    expect(resolveAtlasDomains("storno zu einer rechnung").has("credit_notes")).toBe(true);
  });
  it("overview lädt credit_notes mit", () => {
    expect(domainsToLoad(new Set(["overview"]))).toContain("credit_notes");
  });
});

describe("files-Domäne", () => {
  it("erkennt Fragen zu eigenen Freigaben", () => {
    expect(resolveAtlasDomains("Was habe ich geteilt?").has("files")).toBe(true);
    expect(resolveAtlasDomains("Wer sieht den Testordner?").has("files")).toBe(true);
    expect(resolveAtlasDomains("Meine Freigaben in der Dateiablage").has("files")).toBe(true);
    expect(detectAtlasResearchIntent("Was habe ich geteilt?")).toEqual({
      domains: ["files"],
    });
  });

  it("lädt Dateifreigaben nicht in der allgemeinen Übersicht", () => {
    expect(domainsToLoad(new Set(["overview"]))).not.toContain("files");
    expect(domainsToLoad(resolveAtlasDomains("Gib mir eine Übersicht"))).not.toContain("files");
  });
});

describe("Alltagsdomänen bleiben aus der Übersicht", () => {
  it("lädt crm/tasks/notes/mail nicht über overview", () => {
    const loaded = domainsToLoad(new Set(["overview"]));
    expect(loaded).not.toContain("crm");
    expect(loaded).not.toContain("tasks");
    expect(loaded).not.toContain("notes");
    expect(loaded).not.toContain("mail");
    expect(loaded).not.toContain("calendar");
    expect(loaded).not.toContain("inventory");
    expect(loaded).not.toContain("documents");
    expect(loaded).not.toContain("receipt_scan");
  });
});

describe("resolveChatContextSections", () => {
  it("liefert bei allgemeinen Fragen keinen Datenkontext", () => {
    expect(resolveChatContextSections("Hallo, wie geht es?")).toEqual({
      projects: false,
      finance: false,
      dunning: false,
      hr: false,
      offers: false,
      orders: false,
      deliveries: false,
      invoices: false,
      procurement: false,
      overview: false,
    });
  });

  it("erkennt Bereiche getrennt", () => {
    expect(resolveChatContextSections("Welche Projekte sind offen?")).toMatchObject({
      projects: true,
      finance: false,
    });
    expect(resolveChatContextSections("Offene Posten und Rechnungen")).toMatchObject({
      invoices: true,
    });
    expect(resolveChatContextSections("Welche Mahnungen haben oberste Priorität?")).toMatchObject({
      dunning: true,
    });
    expect(resolveChatContextSections("Liste der Mitarbeiter")).toMatchObject({
      hr: true,
    });
    expect(resolveChatContextSections("Status Übersicht")).toMatchObject({
      overview: true,
      offers: true,
    });
  });
});
