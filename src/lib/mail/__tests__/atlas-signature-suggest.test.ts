import { describe, expect, it } from "vitest";

import { buildAtlasSignatureDesigns } from "../atlas-signature-designs";
import { buildAtlasSignatureFooters, type AtlasSignatureFooterCopy } from "../atlas-signature-footers";
import {
  clipInstruction,
  normalizeDesignSuggestions,
  normalizeFooterSuggestions,
  parseJsonPayload,
  pickKnownPlaceholders,
} from "../atlas-signature-suggest";

const copy: AtlasSignatureFooterCopy = {
  legalTitle: "Legal Information",
  confidentialityTitle: "Confidentiality notice",
  confidentialityBody: "This email may contain confidential information.",
  legalLead: "Example Company operates as Example Company LLP",
  legalCountry: "a registered company in Kazakhstan",
  legalBin: "under Business Identification Number (BIN) 000000000000",
  legalClose: "All commercial activities use this registration.",
};

describe("atlas-signature-suggest", () => {
  it("nimmt nur bekannte Platzhalter und kürzt die Anweisung", () => {
    expect(
      pickKnownPlaceholders({
        "user.name": "  Atlas  ",
        secret: "nope",
        "user.email": "a".repeat(300),
      }),
    ).toEqual({
      "user.name": "Atlas",
      "user.email": "a".repeat(200),
    });
    expect(clipInstruction("  mehr Logo  ")).toBe("mehr Logo");
    expect(clipInstruction("")).toBeNull();
  });

  it("liest JSON auch aus Markdown-Zäunen", () => {
    expect(parseJsonPayload('```json\n{"variants":[]}\n```')).toEqual({ variants: [] });
  });

  it("übernimmt Atlas-Designs mit Platzhaltern und fällt sonst zurück", () => {
    const fallback = buildAtlasSignatureDesigns({ "brand.primaryColor": "#111111" });
    const next = normalizeDesignSuggestions(
      {
        variants: [
          {
            id: "classic",
            label: "Schmal",
            html: '<p><strong>{{user.name}}</strong></p>{{personal.block}}<script>alert(1)</script>',
          },
          { id: "logo-left", html: "<p>Max Mustermann</p>" },
        ],
      },
      fallback,
    );
    expect(next[0]?.label).toBe("Schmal");
    expect(next[0]?.templateHtml).toContain("{{user.name}}");
    expect(next[0]?.templateHtml).not.toContain("script");
    expect(next[1]?.templateHtml).toBe(fallback[1]?.templateHtml);
    expect(next).toHaveLength(4);
  });

  it("lehnt unbekannte Platzhalter ab", () => {
    const fallback = buildAtlasSignatureDesigns({});
    const next = normalizeDesignSuggestions(
      {
        variants: [
          {
            id: "classic",
            html: "<p>{{user.name}} {{unknown.token}}</p>{{personal.block}}",
          },
        ],
      },
      fallback,
    );
    expect(next[0]?.templateHtml).toBe(fallback[0]?.templateHtml);
  });

  it("setzt den Footer-Marker wenn Atlas ihn weglässt", () => {
    const fallback = buildAtlasSignatureFooters(copy);
    const next = normalizeFooterSuggestions(
      {
        variants: [
          {
            id: "legal",
            html: "<p><strong>Rechtliche Hinweise</strong><br>Nur Fakten.</p>",
          },
        ],
      },
      fallback,
    );
    expect(next[0]?.templateHtml).toContain("erp-signature-footer");
    expect(next[0]?.templateHtml).toContain("Nur Fakten");
    expect(next[1]?.templateHtml).toBe(fallback[1]?.templateHtml);
  });
});
