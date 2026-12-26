import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const clientSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../OrgChartClient.tsx"),
  "utf8",
);

describe("OrgChartClient canvas toolbar", () => {
  it("legt Export/Kontakte/Zoom als schwebende Leiste ins Organigramm-Canvas", () => {
    expect(clientSource).not.toMatch(/ProjectDetailFolderToolbar/);
    expect(clientSource).toMatch(/\{canvasToolbar\}/);
    expect(clientSource).toMatch(/absolute top-3 right-3/);
    expect(clientSource).toMatch(/org-chart-canvas/);
    expect(clientSource).toMatch(/embedded \|\| isMobile/);
    expect(clientSource).toMatch(/flushFrame \? "rounded-none border-0 shadow-none" : "ui-card"/);
    expect(clientSource).toMatch(/usePanZoom\(\{ fillViewport: flushFrame \}\)/);
    expect(clientSource).toMatch(/requestAnimationFrame\(centerNative\)/);
    expect(clientSource).toMatch(/onPointerDown=\{\(event\) => event\.stopPropagation\(\)\}/);
    expect(clientSource).toMatch(/bg-white dark:bg-\[var\(--color-bg\)\]/);
    expect(clientSource).not.toMatch(/canvasToolbar[\s\S]*bg-\[var\(--shell-card-bg\)\]/);
  });

  it("behält den Projektfilter nur auf der Standalone-Seite im ShellPageTitle", () => {
    expect(clientSource).toMatch(/ShellPageTitle title=\{t\("orgChart\.title"\)\} trailing=\{projectFilter\}/);
    expect(clientSource).toMatch(/embedded \? projectFilter : null/);
  });
});
