import { describe, expect, it } from "vitest";

import {
  buildRemainingSequenceUpdates,
  inferIncludeYearConsensus,
  inferSequenceRegion,
  remainingFinancePrefixPack,
  REMAINING_FINANCE_SEQUENCE_TYPES,
} from "./region-packs";

const usWizard = {
  offer: { prefix: "QUO-", includeYear: true },
  order: { prefix: "ORD-", includeYear: true },
  invoice: { prefix: "INV-", includeYear: true },
};

describe("inferSequenceRegion", () => {
  it("liefert null für den unveränderten Seed ANG-/AUF-/INV-", () => {
    expect(
      inferSequenceRegion({
        offer: { prefix: "" },
        order: { prefix: "" },
        invoice: { prefix: "" },
      }),
    ).toBeNull();
  });

  it("erkennt USA aus QUO-/ORD-/INV-", () => {
    expect(inferSequenceRegion(usWizard)).toBe("us");
  });

  it("erkennt DACH aus ANG-/AUF-/RE-", () => {
    expect(
      inferSequenceRegion({
        offer: { prefix: "ANG-" },
        order: { prefix: "AUF-" },
        invoice: { prefix: "RE-" },
      }),
    ).toBe("dach");
  });

  it("liefert null bei gemischten Regionen", () => {
    expect(
      inferSequenceRegion({
        offer: { prefix: "QUO-" },
        order: { prefix: "AUF-" },
        invoice: { prefix: "INV-" },
      }),
    ).toBeNull();
  });

  it("liefert null bei Freitext-Präfix", () => {
    expect(
      inferSequenceRegion({
        offer: { prefix: "FOO-" },
        order: { prefix: "ORD-" },
        invoice: { prefix: "INV-" },
      }),
    ).toBeNull();
  });

  it("liefert null wenn nur ORD- gesetzt ist (mehrdeutig + Seed gemischt)", () => {
    expect(
      inferSequenceRegion({
        offer: { prefix: "" },
        order: { prefix: "ORD-" },
        invoice: { prefix: "" },
      }),
    ).toBeNull();
  });

  it("schneidet ORD- mit QUO- und INV- auf USA", () => {
    expect(
      inferSequenceRegion({
        offer: { prefix: "QUO-" },
        order: { prefix: "ORD-" },
        invoice: { prefix: "INV-" },
      }),
    ).toBe("us");
  });
});

describe("remainingFinancePrefixPack", () => {
  it("liefert die sieben US-Belegpräfixe", () => {
    expect(remainingFinancePrefixPack("us")).toEqual({
      dunning: "DUN-",
      credit_note: "CN-",
      delivery_note: "DN-",
      proforma_invoice: "PI-",
      receipt: "REC-",
      expense_receipt: "EXP-",
      payment_confirmation: "PC-",
    });
  });

  it("liefert den deutschen Seed für DACH", () => {
    expect(remainingFinancePrefixPack("dach")).toEqual({
      dunning: "MAH-",
      credit_note: "GS-",
      delivery_note: "LS-",
      proforma_invoice: "PRO-",
      receipt: "QU-",
      expense_receipt: "SP-",
      payment_confirmation: "ZB-",
    });
  });

  it("deckt genau die Mitzieh-Typen ab", () => {
    expect(Object.keys(remainingFinancePrefixPack("us")).sort()).toEqual(
      [...REMAINING_FINANCE_SEQUENCE_TYPES].sort(),
    );
  });
});

describe("inferIncludeYearConsensus", () => {
  it("erkennt all_true", () => {
    expect(inferIncludeYearConsensus(usWizard)).toBe("all_true");
  });

  it("erkennt all_false", () => {
    expect(
      inferIncludeYearConsensus({
        offer: { includeYear: false },
        order: { includeYear: false },
        invoice: { includeYear: false },
      }),
    ).toBe("all_false");
  });

  it("erkennt mixed", () => {
    expect(
      inferIncludeYearConsensus({
        offer: { includeYear: true },
        order: { includeYear: false },
        invoice: { includeYear: true },
      }),
    ).toBe("mixed");
  });
});

describe("buildRemainingSequenceUpdates", () => {
  it("setzt bei all_false US-Prefix ohne Jahr", () => {
    const updates = buildRemainingSequenceUpdates("us", "all_false", 2026);
    expect(updates).toHaveLength(7);
    expect(updates.find((row) => row.type === "dunning")?.update).toEqual({
      format_prefix: "DUN-",
      format_infix: "",
      reset_policy: "never",
      year: null,
    });
  });

  it("lässt bei mixed Infix/Reset/Jahr weg", () => {
    const updates = buildRemainingSequenceUpdates("us", "mixed", 2026);
    expect(updates.find((row) => row.type === "credit_note")?.update).toEqual({
      format_prefix: "CN-",
    });
  });

  it("setzt bei all_true Jahr und yearly", () => {
    const updates = buildRemainingSequenceUpdates("us", "all_true", 2026);
    expect(updates.find((row) => row.type === "delivery_note")?.update).toEqual({
      format_prefix: "DN-",
      format_infix: "{YYYY}-",
      reset_policy: "yearly",
      year: 2026,
    });
  });
});
