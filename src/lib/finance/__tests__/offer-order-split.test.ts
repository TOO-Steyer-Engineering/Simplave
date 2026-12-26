import { describe, expect, it } from "vitest";

import {
  offerSplitProgress,
  planOrderFromSelection,
  summarizeOfferSplit,
  type OfferSplitLine,
} from "@/lib/finance/offer-order-split";

const line = (id: string, position: number, extra: Partial<OfferSplitLine> = {}): OfferSplitLine => ({
  id,
  position,
  lineType: "item",
  title: id,
  quantity: 1,
  unit: "Stk",
  unitPriceMinor: 10_000,
  totalNetMinor: 10_000,
  taxRateBps: 1900,
  ...extra,
});

const offer: OfferSplitLine[] = [
  line("h1", 1, { lineType: "heading", quantity: 0, unitPriceMinor: 0, totalNetMinor: 0 }),
  line("a", 2, { quantity: 8, unitPriceMinor: 5_000, totalNetMinor: 40_000 }),
  line("b", 3, { quantity: 2, unitPriceMinor: 320_000, totalNetMinor: 640_000 }),
  line("s1", 4, { lineType: "subtotal", quantity: 0, unitPriceMinor: 0, totalNetMinor: 0 }),
  line("h2", 5, { lineType: "heading", quantity: 0, unitPriceMinor: 0, totalNetMinor: 0 }),
  line("c", 6, { quantity: 16, unitPriceMinor: 9_000, totalNetMinor: 144_000 }),
];

describe("Teil-Auftragsbestätigungen", () => {
  it("rechnet schon bestätigte und offene Mengen je Position", () => {
    const rows = summarizeOfferSplit(offer, [
      { offerItemId: "a", orderId: "o1", orderNumber: "AB-1", quantity: 4 },
      { offerItemId: "b", orderId: "o1", orderNumber: "AB-1", quantity: 2 },
    ]);
    const a = rows.find((r) => r.id === "a")!;
    expect(a).toMatchObject({ confirmed: 4, remaining: 4 });
    expect(a.orders).toEqual([{ orderId: "o1", orderNumber: "AB-1", quantity: 4 }]);
    expect(rows.find((r) => r.id === "b")!.remaining).toBe(0);
    const progress = offerSplitProgress(rows);
    expect(progress.offerNetMinor).toBe(824_000);
    expect(progress.confirmedNetMinor).toBe(20_000 + 640_000);
    expect(progress.openNetMinor).toBe(164_000);
    expect(progress.openItemCount).toBe(2);
    expect(progress.percent).toBe(80);
  });

  it("übernimmt Überschrift und Zwischensumme nur für Abschnitte mit Auswahl", () => {
    const rows = summarizeOfferSplit(offer, []);
    const plan = planOrderFromSelection(rows, { a: 4 });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.lines.map((l) => l.source.id)).toEqual(["h1", "a", "s1"]);
    expect(plan.lines[1]).toMatchObject({ quantity: 4, netMinor: 20_000, taxMinor: 3_800 });
    expect(plan.netMinor).toBe(20_000);
    expect(plan.itemCount).toBe(1);
  });

  it("volle Menge übernimmt den Angebotsbetrag exakt", () => {
    const plan = planOrderFromSelection(summarizeOfferSplit(offer, []), { b: 2, c: 16 });
    expect(plan.ok && plan.lines.map((l) => l.source.id)).toEqual(["h1", "b", "s1", "h2", "c"]);
    expect(plan.ok && plan.netMinor).toBe(640_000 + 144_000);
  });

  it("lehnt leere Auswahl und zu viel Menge ab", () => {
    const rows = summarizeOfferSplit(offer, [{ offerItemId: "a", orderId: "o1", orderNumber: "AB-1", quantity: 6 }]);
    expect(planOrderFromSelection(rows, {})).toEqual({ ok: false, error: "empty" });
    expect(planOrderFromSelection(rows, { a: 3 })).toEqual({ ok: false, error: "too_much", offerItemId: "a" });
    expect(planOrderFromSelection(rows, { a: 2 }).ok).toBe(true);
  });
});
