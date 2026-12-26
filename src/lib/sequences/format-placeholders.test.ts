import { describe, expect, it } from "vitest";
import { applySequenceFormatInfix } from "./format-placeholders";

describe("applySequenceFormatInfix", () => {
  const ref = new Date(2026, 5, 26); // 2026-06-26

  it("replaces year and date tokens", () => {
    expect(
      applySequenceFormatInfix("{YYYY}-{MM}-{DD}-", { referenceDate: ref, year: 2026 })
    ).toBe("2026-06-26-");
  });

  it("uses preview examples for context tokens when preview=true", () => {
    expect(
      applySequenceFormatInfix("{customer_number}-", { preview: true })
    ).toBe("C-00042-");
  });

  it("uses provided context values", () => {
    expect(
      applySequenceFormatInfix("{customer_number}-", {
        context: { customer_number: "C-99999" },
      })
    ).toBe("C-99999-");
  });

  it("leaves unknown context empty when not in preview", () => {
    expect(applySequenceFormatInfix("{customer_number}-", {})).toBe("-");
  });
});
