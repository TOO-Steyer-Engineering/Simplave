import { describe, expect, it } from "vitest";
import {
  measureActiveTabIndicator,
  snapTabIndicator,
  TAB_INDICATOR_EASE,
  tabIndicatorEqual,
  tabIndicatorTransitionStyle,
} from "@/lib/ui/tab-indicator";

describe("tab-indicator", () => {
  it("rundet Subpixel-Messungen wie der Einrichtungsassistent", () => {
    expect(
      snapTabIndicator({ left: 12.4, top: 3.6, width: 88.2, height: 29.7 }),
    ).toEqual({ left: 12, top: 4, width: 88, height: 30 });
  });

  it("erkennt gleiche gerundete Boxen", () => {
    const a = { left: 10, top: 2, width: 40, height: 28 };
    expect(tabIndicatorEqual(a, { ...a })).toBe(true);
    expect(tabIndicatorEqual(a, { ...a, left: 11 })).toBe(false);
  });

  it("misst den aktiven Tab relativ zum Nav-Container", () => {
    const container = {
      getBoundingClientRect: () => ({ left: 100, top: 50, width: 400, height: 36 }),
    } as HTMLElement;
    const active = {
      getBoundingClientRect: () => ({ left: 148.2, top: 54.4, width: 91.6, height: 28.1 }),
    } as HTMLElement;

    expect(measureActiveTabIndicator(container, active)).toEqual({
      left: 48,
      top: 4,
      width: 92,
      height: 28,
    });
    expect(measureActiveTabIndicator(container, null)).toBeNull();
  });

  it("nutzt dieselbe Ease wie der Einrichtungsassistent, außer bei reduced motion", () => {
    expect(tabIndicatorTransitionStyle(false)).toContain("280ms");
    expect(tabIndicatorTransitionStyle(false)).toContain(TAB_INDICATOR_EASE);
    expect(tabIndicatorTransitionStyle(true)).toBe("none");
  });
});
