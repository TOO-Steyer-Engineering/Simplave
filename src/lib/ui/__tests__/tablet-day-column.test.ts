/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import {
  TABLET_DAY_COLUMN_STORAGE_KEY,
  parseTabletDayColumnOpen,
  readStoredTabletDayColumnOpen,
  resolveTabletDayColumnOpen,
  writeStoredTabletDayColumnOpen,
} from "@/lib/ui/tablet-day-column";

describe("tablet-day-column", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("parst nur open und closed", () => {
    expect(parseTabletDayColumnOpen("open")).toBe(true);
    expect(parseTabletDayColumnOpen("closed")).toBe(false);
    expect(parseTabletDayColumnOpen(null)).toBe(null);
    expect(parseTabletDayColumnOpen("nope")).toBe(null);
  });

  it("fällt ohne Speicher auf die Viewport-Vorgabe zurück", () => {
    expect(resolveTabletDayColumnOpen(null, true)).toBe(true);
    expect(resolveTabletDayColumnOpen(null, false)).toBe(false);
    expect(resolveTabletDayColumnOpen(false, true)).toBe(false);
    expect(resolveTabletDayColumnOpen(true, false)).toBe(true);
  });

  it("liest und schreibt den Tablet-Zustand", () => {
    expect(readStoredTabletDayColumnOpen()).toBe(null);
    writeStoredTabletDayColumnOpen(false);
    expect(readStoredTabletDayColumnOpen()).toBe(false);
    expect(localStorage.getItem(TABLET_DAY_COLUMN_STORAGE_KEY)).toBe("closed");
    writeStoredTabletDayColumnOpen(true);
    expect(readStoredTabletDayColumnOpen()).toBe(true);
  });
});
