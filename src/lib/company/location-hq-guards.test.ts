import { describe, expect, it } from "vitest";
import { isHqLocationType } from "./location-hq-guards";

describe("HQF-04: isHqLocationType", () => {
  it("detects hq", () => {
    expect(isHqLocationType("hq")).toBe(true);
    expect(isHqLocationType("HQ")).toBe(true);
  });

  it("rejects other types", () => {
    expect(isHqLocationType("branch")).toBe(false);
    expect(isHqLocationType(null)).toBe(false);
    expect(isHqLocationType("")).toBe(false);
  });
});
