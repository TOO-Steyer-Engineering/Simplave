import { describe, expect, it } from "vitest";
import { primaryStarClassName } from "../primary-star-class";

describe("primaryStarClassName", () => {
  it("kennzeichnet Primär mit Gold-Fill", () => {
    expect(primaryStarClassName(true)).toContain("fill-yellow-400");
    expect(primaryStarClassName(true)).toContain("text-yellow-600");
  });

  it("lässt Nicht-Primär ohne Fill", () => {
    expect(primaryStarClassName(false)).not.toContain("fill-");
  });
});
