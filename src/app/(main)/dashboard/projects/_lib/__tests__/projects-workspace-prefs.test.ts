import { describe, expect, it } from "vitest";
import { normalizeListCollapsed } from "../projects-workspace-prefs";

describe("normalizeListCollapsed", () => {
  it("default false", () => {
    expect(normalizeListCollapsed(null)).toBe(false);
    expect(normalizeListCollapsed(undefined)).toBe(false);
  });
  it("passt true/false durch", () => {
    expect(normalizeListCollapsed(true)).toBe(true);
    expect(normalizeListCollapsed(false)).toBe(false);
  });
});
