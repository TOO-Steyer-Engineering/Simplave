import { describe, expect, it } from "vitest";

import { matchCustomerOrder, lineSimilarity } from "../match";
import { normalizeCustomerOrder, parseCustomerOrderModelOutput } from "../parse";
import { summarizeOfferSplit, type OfferSplitLine } from "@/lib/finance/offer-order-split";

const line = (id: string, position: number, title: string, quantity: number, unitPriceMinor: number): OfferSplitLine => ({
  id,
  position,
  lineType: "item",
  title,
  quantity,
  unit: "psch",
  unitPriceMinor,
  totalNetMinor: Math.round(quantity * unitPriceMinor),
  taxRateBps: 0,
});

const offer = summarizeOfferSplit(
  [
    line("a", 1, "SA31_SA32 170LMT005 Puffer v02a (B.020109.L3370.P5.T6.66)", 1, 472400),
    line("b", 2, "SA31_SA32 300ABS002 Ablage v06c (B.020109.L3500.A2.T6.66)", 1, 245800),
    line("c", 3, "SA31_SA32 300GRH102 Greifer modular v03a", 1, 111400),
    line("d", 4, "SA32 410VR_001 Klebevorrichtung v05b", 1, 186200),
  ],
  [],
);

describe("Kundenbestellung ↔ Angebot", () => {
  it("liest die Modell-Antwort mit deutschen Zahlen und Code-Fences", () => {
    const parsed = parseCustomerOrderModelOutput(
      '```json\n{"orderNumber":" E18-4300340141 ","orderDate":"30.10.2026","currencyCode":"eur","totalNet":"9.332,00",' +
        '"lines":[{"position":"10","description":"Puffer 170LMT005","quantity":"1","unitPrice":"4.724,00"}]}\n```',
    );
    expect(parsed.orderNumber).toBe("E18-4300340141");
    expect(parsed.orderDate).toBe("2026-10-30");
    expect(parsed.currencyCode).toBe("EUR");
    expect(parsed.totalNetMinor).toBe(933200);
    expect(parsed.lines[0]).toMatchObject({ quantity: 1, unitPriceMinor: 472400, lineTotalMinor: 472400 });
  });

  it("gewichtet Artikelcodes stärker als gewöhnliche Wörter", () => {
    expect(lineSimilarity("Puffer 170LMT005", "SA31_SA32 170LMT005 Puffer v02a")).toBe(1);
    expect(lineSimilarity("Ablage Station 7", "SA31_SA32 300ABS002 Ablage v06c")).toBeLessThanOrEqual(0.5);
    expect(lineSimilarity("Ablage 300ABS002", "SA31_SA32 300ABS002 Ablage v06c")).toBe(1);
  });

  it("ordnet Positionen zu, meldet Preisabweichungen und Positionen ohne Gegenstück", () => {
    const order = normalizeCustomerOrder({
      orderNumber: "E18-4300340141",
      totalNet: 9332,
      lines: [
        { description: "Puffer 170LMT005", quantity: 1, unitPrice: 4724 },
        { description: "Ablage 300ABS002", quantity: 1, unitPrice: 2458 },
        { description: "Klebevorrichtung 410VR_001", quantity: 1, unitPrice: 1800 },
        { description: "Reisekosten pauschal", quantity: 1, unitPrice: 350 },
      ],
    });
    const match = matchCustomerOrder(offer, order);
    expect(match.rows.map((r) => [r.offerItemId, r.status])).toEqual([
      ["a", "ok"],
      ["b", "ok"],
      ["d", "price_diff"],
    ]);
    expect(match.rows[2].priceDeltaMinor).toBe(-6200);
    expect(match.unmatched).toEqual([3]);
    expect(match.selection).toEqual({ a: 1, b: 1, d: 1 });
    expect(match.orderNetMinor).toBe(933200);
  });

  it("nimmt keine schon vollständig bestätigte Angebotsposition und kappt die Menge", () => {
    const rows = summarizeOfferSplit(
      [line("x", 1, "Verdrahtung Feldgeräte", 8, 59000), line("y", 2, "Beratung", 8, 10000)],
      [
        { offerItemId: "x", orderId: "o1", orderNumber: "AB-1", quantity: 4 },
        { offerItemId: "y", orderId: "o1", orderNumber: "AB-1", quantity: 8 },
      ],
    );
    const match = matchCustomerOrder(
      rows,
      normalizeCustomerOrder({
        lines: [
          { description: "Verdrahtung Feldgeräte", quantity: 6, unitPrice: 590 },
          { description: "Beratung", quantity: 2, unitPrice: 100 },
        ],
      }),
    );
    expect(match.rows).toEqual([expect.objectContaining({ offerItemId: "x", quantity: 4, status: "qty_diff" })]);
    expect(match.unmatched).toEqual([1]);
  });
});

describe("Notbehelf ohne KI", () => {
  it("findet Bestellnummer und Datum per Textsuche", async () => {
    const { heuristicCustomerOrder } = await import("../parse");
    const order = heuristicCustomerOrder("example-industries\nBestellnummer: E18-4300340141\nDatum: 30.10.2026\nPos 10 Puffer");
    expect(order.orderNumber).toBe("E18-4300340141");
    expect(order.orderDate).toBe("2026-10-30");
    expect(heuristicCustomerOrder("Purchase Order No. 4500123456 date 2026-11-02").orderNumber).toBe("4500123456");
  });
});

describe("Ohne KI: Artikelcodes im Text", () => {
  it("findet Positionen über eindeutige Codes, nicht über gemeinsame wie SA31_SA32", async () => {
    const { matchCustomerOrderByText } = await import("../match");
    const text =
      "example-industries Bestellung E18-4300340140 Pos 10 SA31_SA32 170LMT005 Puffer v02a 1 psch 4.724,00 EUR " +
      "Pos 20 SA32 410VR_001 Klebevorrichtung 1 psch 1.800,00 EUR";
    const { order, match } = matchCustomerOrderByText(offer, text, normalizeCustomerOrder({ orderNumber: "E18-4300340140" }));
    expect(match.rows.map((r) => r.offerItemId)).toEqual(["a", "d"]);
    expect(order.lines[0].unitPriceMinor).toBe(472400);
    expect(order.lines[1].unitPriceMinor).toBeNull();
    expect(match.selection).toEqual({ a: 1, d: 1 });
    expect(match.rows.map((r) => r.status)).toEqual(["ok", "unverified"]);
  });
});
