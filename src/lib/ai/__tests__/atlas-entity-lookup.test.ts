import { describe, expect, it } from "vitest";

import {
  extractNamedEntityQuery,
  formatEntityResolveBriefing,
  pathForNamedEntity,
} from "../atlas-entity-lookup";
import { Routes } from "@/lib/routes";

describe("atlas-entity-lookup", () => {
  it("erkennt benannte Leads, Notizen und Projekte", () => {
    expect(extractNamedEntityQuery("zeig lead Müller GmbH")).toEqual({
      kind: "lead",
      query: "Müller GmbH",
    });
    expect(extractNamedEntityQuery('öffne notiz "Angebot Nordbau"')).toEqual({
      kind: "note",
      query: "Angebot Nordbau",
    });
    expect(extractNamedEntityQuery("suche projekt Hallenbau")).toEqual({
      kind: "project",
      query: "Hallenbau",
    });
    expect(extractNamedEntityQuery("zeig rechnung RE-2026-001")).toEqual({
      kind: "invoice",
      query: "RE-2026-001",
    });
    expect(extractNamedEntityQuery("öffne datei Angebot Nordbau")).toEqual({
      kind: "file",
      query: "Angebot Nordbau",
    });
  });

  it("ignoriert Listenfragen ohne konkreten Namen", () => {
    expect(extractNamedEntityQuery("welche leads ham wir offen?")).toBeNull();
    expect(extractNamedEntityQuery("letzte Notizen")).toBeNull();
  });

  it("baut Deep-Links und Mehrdeutigkeits-Text", () => {
    expect(pathForNamedEntity("lead", "abc")).toBe(Routes.crm.lead("abc"));
    expect(pathForNamedEntity("note", "n1")).toBe(Routes.notes.note("n1"));
    expect(pathForNamedEntity("invoice", "inv1")).toBe(Routes.finance.invoice("inv1"));
    expect(pathForNamedEntity("file", "doc1")).toBe(Routes.documentsPlatform.document("doc1"));
    expect(
      formatEntityResolveBriefing("lead", "Müller", {
        status: "ambiguous",
        options: [{ id: "1", label: "Müller GmbH" }],
      }),
    ).toMatch(/Mehrere Treffer/);
  });
});
