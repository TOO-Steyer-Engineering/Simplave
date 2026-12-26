import { describe, expect, it } from "vitest";

import {
  applyTranslatedSegments,
  chunkItems,
  collectTranslateSegments,
  isEchoTranslation,
  packSegmentGroups,
  parseTranslatedSegmentList,
  resolveTranslateLangCode,
  resolveTranslateLanguage,
  unwrapLlmHtml,
} from "../translate-html";

describe("resolveTranslateLanguage", () => {
  it("macht aus Locale-Codes einen Sprachnamen", () => {
    expect(resolveTranslateLanguage("de-AT")).toBe("Deutsch");
    expect(resolveTranslateLanguage("de-DE")).toBe("Deutsch");
    expect(resolveTranslateLanguage("en-US")).toBe("Englisch");
    expect(resolveTranslateLanguage("fr")).toBe("Französisch");
  });

  it("laesst bereits ausgeschriebene Namen stehen", () => {
    expect(resolveTranslateLanguage("Deutsch")).toBe("Deutsch");
  });
});

describe("resolveTranslateLangCode", () => {
  it("macht aus Locale und Anzeigenamen ISO-Codes", () => {
    expect(resolveTranslateLangCode("de-AT")).toBe("de");
    expect(resolveTranslateLangCode("en-US")).toBe("en");
    expect(resolveTranslateLangCode("ru")).toBe("ru");
    expect(resolveTranslateLangCode("Deutsch")).toBe("de");
    expect(resolveTranslateLangCode("Englisch")).toBe("en");
    expect(resolveTranslateLangCode("Russisch")).toBe("ru");
    expect(resolveTranslateLangCode(undefined)).toBe("de");
  });
});

describe("unwrapLlmHtml", () => {
  it("entfernt Markdown-Zaeune", () => {
    expect(unwrapLlmHtml("```html\n<p>Hallo</p>\n```")).toBe("<p>Hallo</p>");
    expect(unwrapLlmHtml("<p>Hallo</p>")).toBe("<p>Hallo</p>");
  });
});

describe("parseTranslatedSegmentList", () => {
  it("parst JSON-Segmentlisten", () => {
    expect(parseTranslatedSegmentList('{"t":["Hallo","Welt"]}', 2)).toEqual(["Hallo", "Welt"]);
    expect(parseTranslatedSegmentList('```json\n{"t":["Hallo"]}\n```', 1)).toEqual(["Hallo"]);
    expect(parseTranslatedSegmentList('{"t":["1. Hallo"]}', 1)).toEqual(["Hallo"]);
    expect(parseTranslatedSegmentList('{"t":["Hallo","Extra"]}', 1)).toEqual(["Hallo"]);
    expect(parseTranslatedSegmentList('{"t":["Hallo"]}', 2)).toBeNull();
  });

  it("zieht JSON aus Fliesstext und fuellt nur kurze Luecken", () => {
    expect(parseTranslatedSegmentList('Klar:\n{"t":["Hallo"]}\n', 1)).toEqual(["Hallo"]);
    expect(parseTranslatedSegmentList('{"t":[""]}', 1, ["Hi"])).toEqual(["Hi"]);
    expect(parseTranslatedSegmentList('{"t":["Hallo"]}', 2, ["Hello", "World"])).toEqual(["Hallo", "World"]);
    expect(
      parseTranslatedSegmentList('{"t":["Hallo"]}', 2, [
        "Hello",
        "We would like to inform you about the outage.",
      ]),
    ).toBeNull();
  });
});

describe("isEchoTranslation", () => {
  it("erkennt wenn lange Abschnitte unuebersetzt bleiben", () => {
    expect(
      isEchoTranslation(
        ["System maintenance", "Dear client,"],
        ["System maintenance", "Dear client,"],
      ),
    ).toBe(true);
    expect(
      isEchoTranslation(
        ["System maintenance", "Paytiko Team"],
        ["Systemwartung", "Paytiko Team"],
      ),
    ).toBe(false);
  });
});

describe("chunkItems", () => {
  it("teilt in gleich grosse Batches", () => {
    expect(chunkItems([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe("collect/apply translate segments", () => {
  it("ersetzt nur Textknoten und laesst Tags stehen", () => {
    const html = '<p>Hello <strong>world</strong></p><img alt="x" src="https://example.com/a.png">';
    const segments = collectTranslateSegments(html);
    expect(segments).toEqual(["Hello", "world"]);
    const out = applyTranslatedSegments(html, ["Hallo", "Welt"]);
    expect(out).toContain("Hallo");
    expect(out).toContain("Welt");
    expect(out).toContain("<strong>");
    expect(out).toContain("https://example.com/a.png");
    expect(out).not.toContain("Hello");
  });

  it("ueberspringt Script-Inhalte", () => {
    const html = "<script>alert('Hello')</script><p>World</p>";
    expect(collectTranslateSegments(html)).toEqual(["World"]);
    expect(applyTranslatedSegments(html, ["Welt"])).toContain("Welt");
    expect(applyTranslatedSegments(html, ["Welt"])).toContain("alert('Hello')");
  });

  it("ueberspringt nbsp und bloße Satzzeichen, laesst sie im HTML", () => {
    const html = "<p>&nbsp;</p><p>Hello</p><p>.</p>";
    expect(collectTranslateSegments(html)).toEqual(["Hello"]);
    const out = applyTranslatedSegments(html, ["Hallo"]);
    expect(out).toContain("Hallo");
    expect(out).toContain("&nbsp;");
    expect(out).not.toContain("Hello");
  });

  it("ueberspringt reines Grossbuchstaben-Kleingedrucktes", () => {
    const html = "<p>ALL RIGHTS RESERVED 2024</p><p>Dear client,</p>";
    expect(collectTranslateSegments(html)).toEqual(["Dear client,"]);
    const out = applyTranslatedSegments(html, ["Sehr geehrter Kunde,"]);
    expect(out).toContain("ALL RIGHTS RESERVED 2024");
    expect(out).toContain("Sehr geehrter Kunde,");
  });

  it("nimmt kyrillische Linktexte mit", () => {
    const html = '<p>Hello</p><a href="https://tickets.example/x">Ваш заказ</a><a href="https://x.test">click here</a>';
    expect(collectTranslateSegments(html)).toEqual(["Hello", "Ваш заказ", "click here"]);
    const out = applyTranslatedSegments(html, ["Hallo", "Ihre Bestellung", "hier klicken"]);
    expect(out).toContain("Ihre Bestellung");
    expect(out).toContain("hier klicken");
    expect(out).toContain("https://tickets.example/x");
    expect(out).not.toContain("Ваш заказ");
  });
});

describe("packSegmentGroups", () => {
  it("buendelt kurze Abschnitte damit weniger LLM-Runden noetig sind", () => {
    const segs = Array.from({ length: 40 }, (_, i) => `Link ${i}`);
    const groups = packSegmentGroups(segs, { maxChars: 80, maxItems: 10 });
    expect(groups.length).toBeLessThan(40);
    expect(groups.flat()).toEqual(segs);
    expect(groups.every((group) => group.length <= 10)).toBe(true);
  });
});
