/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_NAV_DENSITY,
  NAV_DENSITY_STORAGE_KEY,
  buildNavDensityStorageKey,
  parseNavDensity,
  readStoredNavDensity,
  writeStoredNavDensity,
} from "@/lib/nav/nav-density";

describe("nav-density", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("default ist tree", () => {
    expect(DEFAULT_NAV_DENSITY).toBe("tree");
    expect(parseNavDensity(null)).toBe("tree");
    expect(parseNavDensity("nope")).toBe("tree");
  });

  it("Storage-Key enthält die userId", () => {
    expect(buildNavDensityStorageKey("user-1")).toBe(`${NAV_DENSITY_STORAGE_KEY}:user-1`);
  });

  it("liest und schreibt pro User", () => {
    writeStoredNavDensity("user-a", "compact");
    expect(readStoredNavDensity("user-a")).toBe("compact");
    expect(readStoredNavDensity("user-b")).toBe(null);
    expect(localStorage.getItem(buildNavDensityStorageKey("user-a"))).toBe("compact");
  });
});
