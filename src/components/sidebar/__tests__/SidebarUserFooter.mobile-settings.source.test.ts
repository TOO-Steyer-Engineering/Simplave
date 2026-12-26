import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const footerPath = join(dirname(fileURLToPath(import.meta.url)), "..", "SidebarUserFooter.tsx");

describe("SidebarUserFooter mobile settings", () => {
  it("blendet den Einstellungen-Link im Konto-Menü auf dem Handy aus", () => {
    const src = readFileSync(footerPath, "utf8");
    expect(src).toContain("useIsMobile");
    expect(src).toContain('placement === "launcher"');
    expect(src).toMatch(/!isMobile && !isLauncher/);
    expect(src).toMatch(/side=\{isHeader \? "bottom" : "top"\}/);
    expect(src).toMatch(/DropdownMenuItem render=\{<Link href=\{Routes\.settings\.app\.locale\} \/>/);
  });
});
