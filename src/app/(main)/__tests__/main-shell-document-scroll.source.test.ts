import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const mainShell = readFileSync(new URL("../MainShell.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../globals.css", import.meta.url), "utf8");
const qualifications = readFileSync(
  new URL("../dashboard/hr/hr-plus-qualifications/page.tsx", import.meta.url),
  "utf8",
);

describe("MainShell document-flow scroll", () => {
  it("klemmt Dokumentseiten nicht auf die Viewport-Höhe, wenn der Shell-Scroll frei ist", () => {
    expect(mainShell).toContain("data-shell-content-column");
    expect(mainShell).toMatch(
      /data-shell-content-scroll[\s\S]*data-shell-content-column[\s\S]*data-shell-content-body/,
    );

    const unlockedColumn = css.match(
      /\[data-shell-content-scroll\]:not\(\[data-browse-lock-scroll\]\)\s+\[data-shell-content-column\][\s\S]{0,280}?min-height:\s*min-content/,
    );
    const unlockedBody = css.match(
      /\[data-shell-content-scroll\]:not\(\[data-browse-lock-scroll\]\)\s+\[data-shell-content-body\][\s\S]{0,280}?min-height:\s*min-content/,
    );
    expect(unlockedColumn).not.toBeNull();
    expect(unlockedBody).not.toBeNull();
  });

  it("hält unter dem Formular Platz für das überlagernde Phone-Dock", () => {
    expect(css).toMatch(
      /\[data-shell-content-scroll\]\s*\{[^}]*padding-bottom:\s*var\(--mobile-chrome-dock-height/,
    );
  });

  it("lässt die Qualifikationsseite über den Shell-Scroller laufen statt innerem overflow-hidden", () => {
    expect(qualifications).toContain('className="space-y-6"');
    expect(qualifications).not.toContain("MODULE_HUB_PAGE_FRAME_CLASS");
    expect(qualifications).not.toContain("ListBrowsePageFrame");
    expect(qualifications).not.toContain("overflow-hidden");
  });
});
