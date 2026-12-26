import { describe, expect, it } from "vitest";
import { parseOcrText } from "../ocr-parse";

const FIXTURE = `
ARAL Station Hamburg
Musterstraße 12
Hamburg

Datum: 06.07.2026
Belegnr: RE-1042

Diesel 45,00
MwSt 19% 7,18
Summe 12,90 €

Karte **** 1234
`.trim();

describe("parseOcrText", () => {
  it("liest Datum, Summe statt MwSt, Belegnummer, Lieferant und Karten-last4", () => {
    const result = parseOcrText(FIXTURE);
    expect(result.documentDate.value).toBe("2026-07-06");
    expect(result.documentDate.confidence).toBe(0.75);
    expect(result.totalGross.value).toBe(12.9);
    expect(result.currencyCode.value).toBe("EUR");
    expect(result.documentNumber.value).toBe("RE-1042");
    expect(result.vendorName.value).toBe("ARAL Station Hamburg");
    expect(result.creditCardLast4.value).toBe("1234");
  });

  it("liefert leere Felder bei leerem Text", () => {
    const result = parseOcrText("   \n  ");
    expect(result.vendorName.value).toBeNull();
    expect(result.vendorName.confidence).toBe(0);
    expect(result.totalGross.value).toBeNull();
    expect(result.documentDate.value).toBeNull();
    expect(result.documentNumber.value).toBeNull();
  });

  it("nimmt den größten Betrag wenn keine Summe-Zeile existiert", () => {
    const result = parseOcrText("OBI Baumarkt GmbH\n1.234,56 EUR\n06.07.2026");
    expect(result.vendorName.value).toBe("OBI Baumarkt GmbH");
    expect(result.totalGross.value).toBe(1234.56);
    expect(result.documentDate.value).toBe("2026-07-06");
    expect(result.currencyCode.value).toBe("EUR");
  });
});
