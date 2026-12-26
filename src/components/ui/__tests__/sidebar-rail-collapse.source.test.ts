import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sidebar = readFileSync(new URL("../sidebar.tsx", import.meta.url), "utf8");

describe("SidebarRail collapse", () => {
  it("deaktiviert Desktop-Einklappen in Kompakt-Dichte und erzwingt expanded", () => {
    const providerStart = sidebar.indexOf("function SidebarProvider(");
    const sidebarStart = sidebar.indexOf("function Sidebar(");
    const provider = sidebar.slice(providerStart, sidebarStart);
    expect(provider).toMatch(/if \(!isMobile && isCompactNav\) return/);
    const sidebarFn = sidebar.slice(sidebarStart, sidebar.indexOf("function SidebarTrigger("));
    expect(sidebarFn).toContain('navDensity === "compact" ? "expanded" : state');
    expect(sidebarFn).toContain("data-state={visualState}");
  });

  it("klappt ausgeklappt per Doppelklick ein und ignoriert Drag", () => {
    const start = sidebar.indexOf("function SidebarRail(");
    const end = sidebar.indexOf("\nfunction SidebarInset(", start);
    const rail = sidebar.slice(start, end === -1 ? undefined : end);
    expect(rail).toContain("onDoubleClick");
    expect(rail).toContain("didDragRef");
    expect(rail).toContain("toggleSidebar");
    expect(rail).toMatch(/didDragRef[\s\S]*onDoubleClick|onDoubleClick[\s\S]*didDragRef/);
  });
});
