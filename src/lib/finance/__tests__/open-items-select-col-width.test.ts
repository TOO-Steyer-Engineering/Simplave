import { describe, expect, it } from "vitest";
import { OI_BROWSE_COL_MIN_WIDTHS, OI_BROWSE_COL_WIDTHS } from "@/lib/finance/open-items-ui-patterns";

describe("Open-Items Select-Spalte", () => {
  it("lässt 16px-Checkbox plus px-4 (32px) ohne Abschneiden zu", () => {
    expect(OI_BROWSE_COL_WIDTHS.select).toBeGreaterThanOrEqual(56);
    expect(OI_BROWSE_COL_MIN_WIDTHS.select).toBeGreaterThanOrEqual(56);
  });
});
