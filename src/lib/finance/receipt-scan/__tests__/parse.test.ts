import { describe, expect, it } from "vitest";
import { extractJsonObject, normalizeExtracted, parseAmount, parseDateISO } from "../parse";

describe("extractJsonObject", () => {
  it("parst JSON mit Code-Fences und Prosa drumherum", () => {
    const text = 'Here is the result:\n```json\n{"a": {"b": "}"}}\n```\nDone.';
    expect(extractJsonObject(text)).toEqual({ a: { b: "}" } });
  });

  it("wirft bei fehlendem JSON", () => {
    expect(() => extractJsonObject("no json here")).toThrow();
  });
});

describe("parseAmount", () => {
  it("parst deutsche Formate", () => {
    expect(parseAmount("1.234,56")).toBe(1234.56);
    expect(parseAmount("12,90 €")).toBe(12.9);
  });
  it("parst englische Formate und Zahlen", () => {
    expect(parseAmount("1,234.56")).toBe(1234.56);
    expect(parseAmount(119)).toBe(119);
  });
  it("liefert null für Unbrauchbares", () => {
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount(null)).toBeNull();
  });
});

describe("parseDateISO", () => {
  it("akzeptiert ISO und deutsche Formate", () => {
    expect(parseDateISO("2026-07-06")).toBe("2026-07-06");
    expect(parseDateISO("06.07.2026")).toBe("2026-07-06");
    expect(parseDateISO("6.7.26")).toBe("2026-07-06");
  });
  it("verwirft ungültige Daten", () => {
    expect(parseDateISO("31.02.2026")).toBeNull();
    expect(parseDateISO("gestern")).toBeNull();
  });
});

describe("normalizeExtracted", () => {
  it("übernimmt Felder mit Konfidenzen und normalisiert Werte", () => {
    const result = normalizeExtracted({
      documentKind: { value: "Kassenbeleg", confidence: 0.9 },
      vendorName: { value: " OBI Baumarkt GmbH ", confidence: 0.95 },
      documentDate: { value: "06.07.2026", confidence: 0.8 },
      currencyCode: { value: "€", confidence: 1 },
      totalGross: { value: "119,00", confidence: 0.85 },
      category: { value: "MATERIAL", confidence: 0.7 },
    });
    expect(result.documentKind.value).toBe("expense");
    expect(result.vendorName.value).toBe("OBI Baumarkt GmbH");
    expect(result.documentDate.value).toBe("2026-07-06");
    expect(result.currencyCode.value).toBe("EUR");
    expect(result.totalGross.value).toBe(119);
    expect(result.category.value).toBe("material");
  });

  it("setzt Konfidenz 0 bei fehlenden Werten", () => {
    const result = normalizeExtracted({});
    expect(result.vendorName.value).toBeNull();
    expect(result.vendorName.confidence).toBe(0);
    expect(result.totalGross.confidence).toBe(0);
  });

  it("bewertet Rohwerte ohne Konfidenz konservativ", () => {
    const result = normalizeExtracted({ vendorName: "REWE" });
    expect(result.vendorName.value).toBe("REWE");
    expect(result.vendorName.confidence).toBe(0.5);
  });
});
