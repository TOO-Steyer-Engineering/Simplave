import { describe, expect, it } from "vitest";
import { isCompleteLineDraft } from "../finance-line-item-draft";

describe("isCompleteLineDraft", () => {
  it("requires description and unit price to be non-empty", () => {
    expect(isCompleteLineDraft({ description: "", unitPrice: "10" })).toBe(false);
    expect(isCompleteLineDraft({ description: "Presse", unitPrice: "" })).toBe(false);
    expect(isCompleteLineDraft({ description: "Presse", unitPrice: "12.50" })).toBe(true);
  });

  it("treats whitespace-only fields as empty", () => {
    expect(isCompleteLineDraft({ description: "  ", unitPrice: "1" })).toBe(false);
    expect(isCompleteLineDraft({ description: "Presse", unitPrice: "   " })).toBe(false);
  });
});
