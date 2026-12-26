import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const boxSource = readFileSync(join(here, "../OrgChartDepartmentBox.tsx"), "utf8");
const css = readFileSync(join(here, "../../../../../globals.css"), "utf8");

describe("Org-Chart-Abteilungskarten", () => {
  it("nutzt die Canvas-Kartenklasse zusätzlich zu ui-card", () => {
    expect(boxSource).toContain("org-chart-department-card ui-card");
  });

  it("hält den Kartenhintergrund opak über der weißen .ui-card", () => {
    const uiCardFill = css.search(
      /\.ui-card\s*\{[^}]*background-color:\s*var\(--shell-card-bg\)/,
    );
    const opaqueCard = css.search(
      /\.ui-card\.org-chart-department-card\s*\{[^}]*background-color:\s*var\(--color-surface\)/,
    );

    expect(uiCardFill).toBeGreaterThan(-1);
    expect(opaqueCard).toBeGreaterThan(-1);
    expect(opaqueCard).toBeGreaterThan(uiCardFill);
    expect(css).toMatch(
      /\.ui-card\.org-chart-department-card\s*\{[^}]*border:\s*1px solid var\(--shell-border-subtle\)/,
    );
    expect(css).not.toMatch(/\.org-chart-department-card\s*\{[^}]*background-color:\s*transparent/);
  });
});
