import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const appSidebar = readFileSync(new URL("../app-sidebar.tsx", import.meta.url), "utf8");

describe("AppSidebar chrome stack", () => {
  it("legt Suche, Erstellen, Toggle und Utilities in den Header, User in den Footer", () => {
    expect(appSidebar).toContain("GlobalSearchField");
    expect(appSidebar).toContain("ShellCreateMenu");
    expect(appSidebar).toContain("SidebarTrigger");
    expect(appSidebar).toContain("SidebarFooterUtilities");
    expect(appSidebar).toContain("SidebarSeparator");
    expect(appSidebar).toContain("SidebarUserFooter");
    expect(appSidebar).not.toMatch(/SidebarFooter[\s\S]*md:hidden/);
    const headerIdx = appSidebar.indexOf("<SidebarHeader className");
    const contentIdx = appSidebar.indexOf("<SidebarContent className");
    const footerIdx = appSidebar.indexOf("<SidebarFooter className");
    expect(headerIdx).toBeGreaterThan(0);
    expect(contentIdx).toBeGreaterThan(headerIdx);
    expect(footerIdx).toBeGreaterThan(contentIdx);
    const header = appSidebar.slice(headerIdx, contentIdx);
    expect(header.indexOf("SidebarTenantHeader")).toBeGreaterThanOrEqual(0);
    expect(header.indexOf("SidebarGlobalSearch")).toBeGreaterThan(header.indexOf("SidebarTenantHeader"));
    expect(header.indexOf("SidebarSeparator")).toBeGreaterThan(header.indexOf("SidebarGlobalSearch"));
    expect(header.indexOf("ShellCreateMenu")).toBeGreaterThan(header.indexOf("SidebarSeparator"));
    expect(header.indexOf("SidebarFooterUtilities")).toBeGreaterThan(header.indexOf("ShellCreateMenu"));
    const footer = appSidebar.slice(footerIdx);
    expect(footer).toContain("SidebarUserFooter");
    expect(footer).not.toContain("SidebarFooterUtilities");
  });

  it("hält SHELL_STRIP_HEIGHT_CLASS nur an der Tenant-Zeile", () => {
    expect(appSidebar).toMatch(/SHELL_STRIP_HEIGHT_CLASS/);
    const headerOpen = appSidebar.indexOf("<SidebarHeader");
    const headerClose = appSidebar.indexOf("</SidebarHeader>");
    const headerBlock = appSidebar.slice(headerOpen, headerClose);
    expect(headerBlock).not.toMatch(/SidebarHeader[\s\S]{0,200}SHELL_STRIP_HEIGHT_CLASS/);
    expect(headerBlock).toMatch(/SHELL_STRIP_HEIGHT_CLASS/);
  });

  it("nutzt schmales Header-Chrome in Kompakt und blendet Einklappen aus", () => {
    expect(appSidebar).toContain("SIDEBAR_HEADER_CHROME_NARROW_SEARCH_WRAP_CLASS");
    expect(appSidebar).toContain("SIDEBAR_HEADER_CHROME_NARROW_CREATE_ROW_CLASS");
    expect(appSidebar).toMatch(/density === "compact"/);
    expect(appSidebar).toMatch(/if \(density === "compact"\) return null/);
    expect(appSidebar).toMatch(/density === "compact" \|\| \(!isMobile && state === "collapsed"\)/);
  });

  it("blendet die Desktop-Sidebar auf Mobile und hält nur die Suche als Host", () => {
    expect(appSidebar).toContain("hideTrigger");
    expect(appSidebar).toMatch(/hostOnly \|\| isMobile|isMobile \|\| hostOnly|chromeHidden/);
    expect(appSidebar).not.toMatch(/className="hidden"[\s\S]{0,120}GlobalSearchField hideTrigger/);
  });

  it("lädt Atlas erst wenn der Host gebraucht wird", () => {
    expect(appSidebar).toContain('next/dynamic');
    expect(appSidebar).toMatch(/dynamic\([\s\S]*AiChatWidget/);
  });
});
