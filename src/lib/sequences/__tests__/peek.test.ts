import { describe, expect, it } from "vitest";
import { suggestedNumberFromSequenceRow } from "../peek";

describe("suggestedNumberFromSequenceRow", () => {
  it("formats the next article number without consuming the sequence", () => {
    expect(
      suggestedNumberFromSequenceRow({
        format_prefix: "ART-",
        format_infix: "",
        padding: 5,
        next_value: 12,
        year: null,
      }),
    ).toBe("ART-00012");
  });

  it("returns null when no sequence is configured", () => {
    expect(suggestedNumberFromSequenceRow(null)).toBeNull();
  });

  it("nutzt denselben Peek für Personalnummern", () => {
    expect(
      suggestedNumberFromSequenceRow({
        format_prefix: "EMP-",
        format_infix: "",
        padding: 5,
        next_value: 1,
        year: null,
      }),
    ).toBe("EMP-00001");
  });
});
