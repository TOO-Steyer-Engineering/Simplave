import { describe, expect, it } from "vitest";

import { SIGNATURE_PLACEHOLDER_KEYS } from "../signature-placeholders";
import { renderSignatureHtml } from "../signature-render";
import {
  ATLAS_SIGNATURE_DESIGN_IDS,
  buildAtlasSignatureDesigns,
} from "../atlas-signature-designs";

const filled: Record<string, string> = {
  "user.name": "Atlas QA",
  "user.jobTitle": "Engineer",
  "user.department": "Office",
  "user.email": "atlas.qa@example.com",
  "user.phone": "+49 111",
  "user.mobile": "",
  "company.name": "Example Company",
  "company.street": "Hauptstr. 1",
  "company.zip": "10115",
  "company.city": "Berlin",
  "brand.logoUrl": "",
  "brand.primaryColor": "#1a5f3c",
};

describe("atlas-signature-designs", () => {
  it("liefert genau vier Designs mit bekannten Platzhaltern", () => {
    const list = buildAtlasSignatureDesigns(filled);
    expect(list.map((d) => d.id)).toEqual(["classic", "logo-left", "compact", "accent"]);
    expect(ATLAS_SIGNATURE_DESIGN_IDS).toEqual(["classic", "logo-left", "compact", "accent"]);
    const known = new Set<string>(SIGNATURE_PLACEHOLDER_KEYS);
    for (const design of list) {
      const keys = [...design.templateHtml.matchAll(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g)].map(
        (m) => m[1],
      );
      expect(keys.every((key) => known.has(key as (typeof SIGNATURE_PLACEHOLDER_KEYS)[number]))).toBe(
        true,
      );
    }
  });

  it("nutzt belegte Werte und lässt leere Zeilen weg", () => {
    const classic = buildAtlasSignatureDesigns(filled).find((d) => d.id === "classic")!;
    const html = renderSignatureHtml({
      templateHtml: classic.templateHtml,
      personalBlockHtml: "",
      placeholders: filled,
    });
    expect(html).toContain("Atlas QA");
    expect(html).toContain("Example Company");
    expect(html).not.toMatch(/\+49 111[\s\S]*Mobil|{{user.mobile}}/);
    expect(html).not.toContain("{{user.name}}");
  });

  it("nimmt die Firmenfarbe in den Akzent auf", () => {
    const accent = buildAtlasSignatureDesigns(filled).find((d) => d.id === "accent")!;
    expect(accent.templateHtml).toContain("#1a5f3c");
  });
});
