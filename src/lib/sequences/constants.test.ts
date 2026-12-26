import { describe, expect, it } from "vitest";
import { INVENTORY_SEQUENCE_TYPES, isFinanceSequenceType } from "./constants";

describe("isFinanceSequenceType", () => {
  it("accepts configured finance types", () => {
    expect(isFinanceSequenceType("offer")).toBe(true);
    expect(isFinanceSequenceType("dunning")).toBe(true);
  });
  it("rejects non-finance types", () => {
    expect(isFinanceSequenceType("employee")).toBe(false);
    expect(isFinanceSequenceType("nope")).toBe(false);
  });
});

describe("INVENTORY_SEQUENCE_TYPES", () => {
  it("includes article numbers", () => {
    expect(INVENTORY_SEQUENCE_TYPES).toContain("article");
  });
});
