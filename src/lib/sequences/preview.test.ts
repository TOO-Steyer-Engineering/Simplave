import { describe, expect, it } from "vitest";
import { buildSequencePreview } from "./preview";

describe("buildSequencePreview", () => {
  it("applies prefix, infix placeholders and padding", () => {
    expect(
      buildSequencePreview(
        {
          format_prefix: "INV-",
          format_infix: "{YYYY}-",
          padding: 5,
          next_value: 7,
          year: 2026,
        },
        2026
      )
    ).toBe("INV-2026-00007");
  });

  it("uses reference year when row year is null", () => {
    expect(
      buildSequencePreview(
        {
          format_prefix: "E",
          format_infix: "{YY}-",
          padding: 4,
          next_value: 1,
          year: null,
        },
        2025
      )
    ).toBe("E25-0001");
  });
});
