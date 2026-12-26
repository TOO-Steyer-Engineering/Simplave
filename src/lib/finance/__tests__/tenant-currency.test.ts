import { describe, expect, it } from "vitest";
import { parseMajorAmountToMinor } from "../tenant-currency";

describe("parseMajorAmountToMinor", () => {
  it("parses comma decimals", () => {
    expect(parseMajorAmountToMinor("12,50")).toBe(1250);
  });

  it("returns null for empty", () => {
    expect(parseMajorAmountToMinor("")).toBeNull();
    expect(parseMajorAmountToMinor(null)).toBeNull();
  });

  it("rejects negatives", () => {
    expect(parseMajorAmountToMinor("-1")).toBeNull();
  });
});
