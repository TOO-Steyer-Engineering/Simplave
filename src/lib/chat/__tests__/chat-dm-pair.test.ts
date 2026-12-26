import { describe, expect, it } from "vitest";
import { sortedDmPair } from "../chat-dm-pair";

describe("sortedDmPair", () => {
  it("sortiert unabhängig von der Reihenfolge", () => {
    expect(sortedDmPair("b", "a")).toEqual({ lo: "a", hi: "b" });
    expect(sortedDmPair("a", "b")).toEqual({ lo: "a", hi: "b" });
  });

  it("lehnt Selbst-DM ab", () => {
    expect(sortedDmPair("a", "a")).toBeNull();
  });
});
