import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("MobileChromeHeader dock", () => {
  it("legt Burger über Chat und Glocke über Atlas, Tabs in der Mitte", () => {
    const src = readFileSync(new URL("../MobileChromeHeader.tsx", import.meta.url), "utf8");
    expect(src).toContain('data-mobile-chrome-edge="start"');
    expect(src).toContain('data-mobile-chrome-edge="end"');
    expect(src).toContain('variant="dock"');
    expect(src).toContain("flex-[3]");
    expect(src).toContain("MOBILE_DOCK_EDGE_BUTTON_CLASS");
    expect(src).toContain("MOBILE_DOCK_BAR_INSET_CLASS");
    expect(src).not.toContain("pl-1");
    expect(src).not.toContain("pr-0.5");
    expect(src).not.toContain('variant="topbar"');
  });
});
