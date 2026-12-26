import { describe, expect, it } from "vitest";

import {
  applyAtlasSignatureFooter,
  buildAtlasSignatureFooters,
  composeLegalBody,
  ensureAtlasSignatureFooterMarkup,
  resolveSignatureCountryName,
  type AtlasSignatureFooterCopy,
} from "../atlas-signature-footers";

const copy: AtlasSignatureFooterCopy = {
  legalTitle: "Legal Information",
  confidentialityTitle: "Confidentiality notice",
  confidentialityBody: "This email may contain confidential information.",
  legalLead: "Example Company operates as Example Company LLP",
  legalCountry: "a registered company in Kazakhstan",
  legalBin: "under Business Identification Number (BIN) 000000000000",
  legalClose: "All commercial activities use this registration.",
};

describe("atlas-signature-footers", () => {
  it("liefert genau drei Footer", () => {
    const list = buildAtlasSignatureFooters(copy);
    expect(list.map((item) => item.id)).toEqual(["legal", "confidentiality", "both"]);
    expect(list[2]?.templateHtml).toContain("Legal Information");
    expect(list[2]?.templateHtml).toContain("Confidentiality notice");
    expect(list[0]?.templateHtml).toContain("erp-signature-footer");
  });

  it("löst KZ in der Locale auf", () => {
    expect(resolveSignatureCountryName("KZ", "en")).toMatch(/Kazakhstan/i);
    expect(resolveSignatureCountryName("KZ", "de")).toMatch(/Kasachstan/i);
    expect(resolveSignatureCountryName("Kasachstan", "de")).toBe("Kasachstan");
    expect(resolveSignatureCountryName("", "de")).toBe("");
  });

  it("lässt leere Legal-Satzteile weg", () => {
    const full = composeLegalBody(copy);
    expect(full).toContain("000000000000");
    expect(full).toContain("Kazakhstan");

    const thin = composeLegalBody({
      ...copy,
      legalCountry: "",
      legalBin: "",
    });
    expect(thin).not.toContain("BIN");
    expect(thin).not.toContain("Kazakhstan");
    expect(thin).toContain("Example Company");
    expect(thin).toContain("All commercial activities");
  });

  it("ersetzt nur den vorherigen Footer", () => {
    const design = "<p>{{user.name}}</p>{{personal.block}}";
    const first = buildAtlasSignatureFooters(copy).find((item) => item.id === "legal")!;
    const second = buildAtlasSignatureFooters(copy).find((item) => item.id === "confidentiality")!;
    const once = applyAtlasSignatureFooter(design, first.templateHtml);
    const twice = applyAtlasSignatureFooter(once, second.templateHtml);
    expect(once).toContain("Legal Information");
    expect(twice).toContain("Confidentiality notice");
    expect(twice).not.toContain("Legal Information");
    expect(twice).toContain("{{user.name}}");
    expect(twice).toContain("{{personal.block}}");
  });

  it("hängt den Footer-Marker an Atlas-HTML ohne Klasse", () => {
    const html = ensureAtlasSignatureFooterMarkup("<p>Nur Fakten.</p>");
    expect(html).toContain("erp-signature-footer");
    expect(html).toContain("Nur Fakten");
  });
});
