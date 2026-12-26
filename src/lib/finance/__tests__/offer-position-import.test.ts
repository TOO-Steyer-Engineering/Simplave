import { describe, expect, it } from "vitest";
import { parseOfferPositionAmount, parseOfferPositionSheet } from "@/lib/finance/offer-position-import";

describe("parseOfferPositionSheet", () => {
  it("liest die Vorlage und deutsche Beträge, Summenzeilen bleiben draußen", () => {
    const parsed = parseOfferPositionSheet([
      ["Beschreibung", "Menge", "Einheit", "Stückpreis"],
      ["Montage", "2", "Stk", "1.250,50"],
      ["Summe", "", "", "2.501,00"],
    ]);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.lines).toEqual([
      { description: "Montage", quantity: 2, unit: "Stk", unitPriceNet: 1250.5 },
    ]);
  });

  it("findet die Kopfzeile auch unter einem Titel", () => {
    const parsed = parseOfferPositionSheet([
      ["Kalkulation Kunde"],
      ["Pos", "Bezeichnung", "Anzahl", "EP"],
      ["1", "Kabel", 10, 4.5],
    ]);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.lines[0]).toMatchObject({ description: "Kabel", quantity: 10, unitPriceNet: 4.5 });
  });

  it("meldet eine unlesbare Zeile", () => {
    const parsed = parseOfferPositionSheet([
      ["Beschreibung", "Menge", "Stückpreis"],
      ["Montage", "abc", "10"],
    ]);
    expect(parsed).toEqual({ ok: false, error: "invalid_row", row: 2 });
  });
});

describe("parseOfferPositionAmount", () => {
  it("akzeptiert Zahl, Dezimalkomma und Tausenderpunkt", () => {
    expect(parseOfferPositionAmount(12.5)).toBe(12.5);
    expect(parseOfferPositionAmount("78,00 €")).toBe(78);
    expect(parseOfferPositionAmount("1.234,56")).toBe(1234.56);
  });
});
