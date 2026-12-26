import { describe, expect, it } from "vitest";
import { MOBILE_CHROME_ICON_CLASS, MOBILE_ICON_ONLY_ACTIONS_CLASS, MOBILE_NAV_ROW_ICON_CLASS, MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import {
  MOBILE_DOCK_BAR_INSET_CLASS,
  MOBILE_DOCK_EDGE_BUTTON_CLASS,
  MOBILE_FIRST_CHROME_ROW_CLASS,
  MOBILE_OVERLAY_CHROME_FLUSH_CLASS,
  MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS,
  MOBILE_OVERLAY_SAFE_AREA_CLASS,
  MOBILE_SCROLL_SAFE_TOP_ATTR,
  MOBILE_SHELL_HEADER_SAFE_AREA_CLASS,
  MOBILE_STATUS_SCRIM_ATTR,
  MOBILE_TAB_ITEM_CLASS,
} from "@/lib/ui/mobile-viewport";

describe("iPhone chrome tokens", () => {
  it("gibt Tab-Items mindestens 44pt und lesbare 11px-Labels", () => {
    expect(MOBILE_TAB_ITEM_CLASS).toContain("min-h-[44px]");
    expect(MOBILE_TAB_ITEM_CLASS).toContain("text-[11px]");
    expect(MOBILE_TAB_ITEM_CLASS).toContain("touch-manipulation");
    expect(MOBILE_TAB_ITEM_CLASS).not.toContain("min-h-[40px]");
    expect(MOBILE_TAB_ITEM_CLASS).not.toContain("text-[9px]");
  });

  it("hält Burger und Glocke über den Tabs flach wie Tab-Items", () => {
    expect(MOBILE_DOCK_EDGE_BUTTON_CLASS).toContain("rounded-none");
    expect(MOBILE_DOCK_EDGE_BUTTON_CLASS).toContain("min-h-[44px]");
    expect(MOBILE_DOCK_EDGE_BUTTON_CLASS).toContain("flex-1");
    expect(MOBILE_DOCK_EDGE_BUTTON_CLASS).not.toContain("rounded-lg");
  });

  it("hält Burger und Glocke rund 40px vom Displayrand", () => {
    expect(MOBILE_DOCK_BAR_INSET_CLASS).toBe("px-10");
  });

  it("hält den Shell-Kopf hoch genug für 32px-Buttons", () => {
    expect(MOBILE_SHELL_HEADER_SAFE_AREA_CLASS).toContain("min-h-[36px]");
    expect(MOBILE_SHELL_HEADER_SAFE_AREA_CLASS).not.toContain("min-h-[52px]");
  });

  it("richtet Overlay-Aktionen rechts aus statt sie zu strecken", () => {
    expect(MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS).toContain("justify-end");
    expect(MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS).toContain("[&>[data-slot=button]]:h-[32px]");
    expect(MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS).not.toContain("flex-1");
  });

  it("zieht Overlay-Fußzeilen-Höhe auch auf Button-Links, nicht nur native button", () => {
    expect(MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS).toContain("[&>[data-slot=button]]:h-[32px]");
    expect(MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS).toContain("[&>[data-slot=button]]:min-h-[32px]");
    expect(MOBILE_OVERLAY_FOOTER_ACTIONS_CLASS).not.toContain("max-md:[&>button]:h-[44px]");
  });

  it("deckt Overlay-Safe-Area per CSS statt per ungedeckeltem Tailwind-env", () => {
    expect(MOBILE_OVERLAY_SAFE_AREA_CLASS).toBe("mobile-overlay-safe");
    expect(MOBILE_OVERLAY_CHROME_FLUSH_CLASS).toBe("mobile-overlay-chrome-flush");
  });

  it("markiert den opaken Statusleisten-Scrim ohne Backdrop-Blur", () => {
    expect(MOBILE_STATUS_SCRIM_ATTR).toBe("data-mobile-status-scrim");
  });

  it("markiert den nicht mitscrollenden Island-Abstand über dem Seiten-Scroller", () => {
    expect(MOBILE_SCROLL_SAFE_TOP_ATTR).toBe("data-mobile-scroll-safe-top");
  });

  it("schlägt den In-Page-Kopf links an und hält ihn als eigene Zeile", () => {
    expect(MOBILE_FIRST_CHROME_ROW_CLASS).toContain("justify-start");
    expect(MOBILE_FIRST_CHROME_ROW_CLASS).toContain("shrink-0");
    expect(MOBILE_FIRST_CHROME_ROW_CLASS).not.toContain("justify-center");
  });

  it("nutzt 32px für sekundäres Header-Chrome wie CloseButton size-8", () => {
    expect(MOBILE_TAP_SECONDARY_TARGET_CLASS).toContain("h-[32px]");
    expect(MOBILE_CHROME_ICON_CLASS).toContain("rounded-md");
  });

  it("hält Favoriten-Sterne in der Menüzeile auf 32px", () => {
    expect(MOBILE_NAV_ROW_ICON_CLASS).toContain("h-8");
    expect(MOBILE_NAV_ROW_ICON_CLASS).not.toContain("44px");
  });

  it("blendet ausgeschriebene Labels an Icon-Buttons im Handy-Kopf aus", () => {
    expect(MOBILE_ICON_ONLY_ACTIONS_CLASS).toContain("text-[0px]");
    expect(MOBILE_ICON_ONLY_ACTIONS_CLASS).toContain("w-[32px]");
  });
});
