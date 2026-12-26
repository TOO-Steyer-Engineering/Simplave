import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const mainShell = readFileSync(new URL("../MainShell.tsx", import.meta.url), "utf8");
const shellCreateMenuHost = readFileSync(
  new URL("../../../components/shell/ShellCreateMenuHost.tsx", import.meta.url),
  "utf8",
);

describe("MainShell page subheader", () => {
  it("hat keine globale MainShellHeader-Leiste", () => {
    expect(mainShell).not.toMatch(/function MainShellHeader\(/);
    expect(mainShell).not.toMatch(/data-shell-header/);
    expect(mainShell).not.toMatch(/MainShellSidebarTrigger/);
  });

  it("setzt auf dem Phone den Island-Abstand über den Seiten-Scroller", () => {
    expect(mainShell).toContain("MOBILE_SCROLL_SAFE_TOP_ATTR");
    expect(mainShell).toMatch(
      /MOBILE_APP_STAGE_ATTR[\s\S]*MOBILE_SCROLL_SAFE_TOP_ATTR[\s\S]*data-shell-content-scroll/,
    );
  });

  it("rendert Seiten-Insets und den MainHeader-Slot im Content-Scroller", () => {
    expect(mainShell).toMatch(/data-shell-page-subheader/);
    expect(mainShell).toMatch(
      /data-shell-content-scroll[\s\S]*<MainShellPageSubheader[\s\S]*data-shell-content-body/,
    );
    const subStart = mainShell.indexOf("function MainShellPageSubheader(");
    const subEnd = mainShell.indexOf("\nfunction DemoTabletSidebarAutoCollapse", subStart);
    const subFn = mainShell.slice(subStart, subEnd === -1 ? undefined : subEnd);
    expect(subFn).toContain("useShellHeaderInsetRender");
    expect(subFn).toContain("useShellMainHeaderSlotRender");
    expect(subFn).toContain("data-shell-page-subheader");
    expect(subFn).toMatch(/h-7 max-h-7/);
    expect(subFn).not.toMatch(/flex h-full min-h-0 min-w-0 flex-1 flex-nowrap items-center overflow-visible/);
  });

  it("rendert den Subheader nur bei Inset, Slot oder Zurück-Knopf", () => {
    expect(mainShell).toMatch(/if \(inset == null && mainHeaderSlot == null && back == null\) return null/);
    expect(shellCreateMenuHost).not.toContain("ShellHeaderInset");
  });

  it("hebt AreaCreateProvider über Sidebar und Inset", () => {
    expect(mainShell).toMatch(
      /AreaCreateProvider[\s\S]*MainShellGuideChrome|MainShellGuideChrome[\s\S]*AreaCreateProvider/,
    );
    const chrome = mainShell.slice(mainShell.indexOf("function MainShellChrome("));
    expect(chrome).toContain("<AreaCreateProvider");
  });

  it("verschiebt Desktop-p-2 auf den Content-Body und lässt Phone/Tablet minimales Padding", () => {
    expect(mainShell).toMatch(/data-shell-content-body/);
    expect(mainShell).toMatch(/data-shell-content-body[\s\S]*\bp-2\b/);
    expect(mainShell).toMatch(/isDesktop \? "p-2" : isTablet \? "p-1.5" : "p-0"/);
  });

  it("gibt dem Page-Subheader denselben horizontalen Einzug wie dem Content-Body", () => {
    const subStart = mainShell.indexOf("function MainShellPageSubheader(");
    const subEnd = mainShell.indexOf("\nfunction DemoTabletSidebarAutoCollapse", subStart);
    const subFn = mainShell.slice(subStart, subEnd === -1 ? undefined : subEnd);
    expect(subFn).toContain("useSimplaveLayout");
    expect(subFn).toMatch(/layout === "desktop" \? "px-2"/);
    expect(subFn).toMatch(/layout === "tablet" \? "px-1\.5"/);
  });

  it("legt den Phone-Subheader in das untere Chrome-Dock über die Tab-Bar", () => {
    expect(mainShell).toMatch(
      /data-mobile-chrome-dock[\s\S]*MainShellPageSubheader[\s\S]*MobileTabBar/,
    );
    expect(mainShell).toMatch(/placement="phone-dock"/);
    // iPad/PC: Zurück sitzt in Kopfleiste bzw. Leiste, nicht in einer eigenen Zeile.
    expect(mainShell).toMatch(/<MainShellPageSubheader back=\{isSetupFocus \? backButton : null\} \/>/);
    expect(mainShell).toMatch(/<SimplaveDesktopTopbar\s+back=\{backButton\}/);
    expect(mainShell).toMatch(/variant="rail"/);
  });

  it("blendet Phone-Dock, Subheader und Tab-Bar nicht bei virtueller Tastatur aus", () => {
    expect(mainShell).not.toMatch(/hidden=\{phoneKeyboardOpen\}/);
    expect(mainShell).not.toMatch(/phoneKeyboardOpen && "hidden"/);
  });
});
