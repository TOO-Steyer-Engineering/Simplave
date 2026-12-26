import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globalsCss = readFileSync(new URL("../../globals.css", import.meta.url), "utf8");
const mainShell = readFileSync(new URL("../MainShell.tsx", import.meta.url), "utf8");
const appSidebar = readFileSync(
  new URL("../../../components/app-sidebar.tsx", import.meta.url),
  "utf8",
);

describe("Shell unified surface chrome", () => {
  it("setzt Sidebar-Hintergrund auf dieselbe Fläche wie shell-main-bg", () => {
    expect(globalsCss).toMatch(/--shell-sidebar-bg:\s*var\(--shell-main-bg\)/);
    expect(globalsCss).toMatch(/html\.dark[\s\S]*?--shell-sidebar-bg:\s*var\(--shell-main-bg\)/);
  });

  it("hält den Außenrahmen auf der Theme-Fläche und den Inhalt weiß", () => {
    expect(globalsCss).toMatch(/--theme-shell-surface:\s*#f2f2f3/);
    expect(globalsCss).toMatch(/--shell-app-bg:\s*var\(--theme-shell-surface\)/);
    expect(globalsCss).toMatch(/--shell-main-bg:\s*#ffffff/);
  });

  it("entfernt sichtbare Border-Farben am Page-Subheader", () => {
    const subheaderStart = mainShell.indexOf("function MainShellPageSubheader(");
    expect(subheaderStart).toBeGreaterThanOrEqual(0);
    const subEnd = mainShell.indexOf("\nfunction DemoTabletSidebarAutoCollapse", subheaderStart);
    const subFn = mainShell.slice(subheaderStart, subEnd === -1 ? undefined : subEnd);
    expect(subFn).not.toContain("border-[var(--shell-border-subtle)]");
    expect(subFn).toContain("border-transparent");
  });

  it("entfernt Sidebar-Chrome-Borders (Außenkante und Tenant-Header)", () => {
    expect(appSidebar).toContain("border-transparent");
    expect(appSidebar).not.toMatch(/className="[^"]*border-sidebar-border[^"]*"/);
    expect(appSidebar).toMatch(/SidebarHeader[\s\S]*border-transparent/);
  });
});
