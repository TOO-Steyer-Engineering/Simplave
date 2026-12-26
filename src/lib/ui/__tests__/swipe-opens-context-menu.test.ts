import { describe, expect, it } from "vitest";

import {
  swipeFollowTranslateX,
  swipeMenuAnchorX,
  swipeOpensContextMenu,
  swipeOpensMenuSide,
} from "@/lib/ui/swipe-opens-context-menu";

describe("swipeOpensContextMenu", () => {
  it("öffnet bei ausreichend horizontalem Wisch nach links oder rechts", () => {
    expect(swipeOpensContextMenu(-56, 0)).toBe(true);
    expect(swipeOpensContextMenu(56, 4)).toBe(true);
  });

  it("ignoriert vertikales Scrollen und kurze Wischer", () => {
    expect(swipeOpensContextMenu(-40, 0)).toBe(false);
    expect(swipeOpensContextMenu(-80, 60)).toBe(false);
    expect(swipeOpensContextMenu(12, 80)).toBe(false);
  });
});

describe("swipeOpensMenuSide", () => {
  it("öffnet das Menü links bei Rechtswisch und rechts bei Linkswisch", () => {
    expect(swipeOpensMenuSide(56, 0)).toBe("left");
    expect(swipeOpensMenuSide(-56, 2)).toBe("right");
  });

  it("liefert null wenn der Wisch kein Menü öffnet", () => {
    expect(swipeOpensMenuSide(12, 80)).toBeNull();
  });
});

describe("swipeFollowTranslateX", () => {
  it("folgt dem Finger 1:1 bis zur Kappe, danach gedämpft", () => {
    expect(swipeFollowTranslateX(40)).toBe(40);
    expect(swipeFollowTranslateX(-40)).toBe(-40);
    expect(Math.abs(swipeFollowTranslateX(200))).toBeLessThan(200);
    expect(Math.abs(swipeFollowTranslateX(200))).toBeGreaterThan(88);
  });
});

describe("swipeMenuAnchorX", () => {
  it("setzt den Anker an den linken bzw. rechten Rand der Zeile", () => {
    const rect = { left: 10, right: 210 };
    expect(swipeMenuAnchorX(rect, "left")).toBe(22);
    expect(swipeMenuAnchorX(rect, "right")).toBe(198);
  });
});
