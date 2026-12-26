import { describe, expect, it } from "vitest";

import {
  extractTitleSearchQuery,
  formatTitleSearchBriefing,
  isTitleSearchQuery,
  rankTitleHits,
  scoreTitleMatch,
} from "../atlas-title-search";

describe("atlas-title-search", () => {
  it("bewertet exakte Titel höher als Teiltreffer", () => {
    expect(scoreTitleMatch("Baustelle Nord", "Baustelle Nord")).toBeGreaterThan(
      scoreTitleMatch("Baustelle Nord", "Notiz zur Baustelle Nordbau"),
    );
  });

  it("sortiert Treffer nach Score", () => {
    const ranked = rankTitleHits("angebot müller", [
      { source: "notes", id: "1", title: "Angebot Müller GmbH" },
      { source: "mail", id: "2", title: "Urlaub" },
      { source: "files", id: "3", title: "Angebot" },
    ]);
    expect(ranked[0]?.id).toBe("1");
    expect(ranked.some((h) => h.id === "2")).toBe(false);
  });

  it("erkennt Suchfragen und zieht den Suchbegriff", () => {
    expect(isTitleSearchQuery("suche die notiz zum angebot")).toBe(true);
    expect(extractTitleSearchQuery("suche die notiz zum angebot")).toMatch(/angebot/i);
  });

  it("formatiert eine leere Suche", () => {
    expect(formatTitleSearchBriefing("xyz", [])).toContain("xyz");
  });
});
