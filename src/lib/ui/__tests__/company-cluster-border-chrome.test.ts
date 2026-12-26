import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  APP_TABLE_SHELL_SURFACE_CLASS,
  HUB_SHELL_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
} from "@/lib/ui/list-table-patterns";

const repoRoot = join(__dirname, "../../../..");

describe("Company-Cluster Border-Chrome", () => {
  it("ui-section hat keinen Außenrahmen", () => {
    const css = readFileSync(join(repoRoot, "src/app/globals.css"), "utf8");
    const sectionBlock = css.match(/\/\*\* Formular-Section[\s\S]*?\.ui-section \{[\s\S]*?\n  \}/);
    expect(sectionBlock?.[0]).toMatch(/border:\s*none/);
    expect(sectionBlock?.[0]).not.toContain("var(--shell-border-strong)");
  });

  it("AppTable-Hülle bleibt rahmenlos und transparent", () => {
    expect(APP_TABLE_SHELL_SURFACE_CLASS).toContain("border-0");
    expect(APP_TABLE_SHELL_SURFACE_CLASS).toContain("rounded-none");
    expect(APP_TABLE_SHELL_SURFACE_CLASS).toContain("bg-transparent");
    expect(APP_TABLE_SHELL_SURFACE_CLASS).not.toContain("border-[");
  });

  it("Hub-Shell hat keinen Außenrahmen", () => {
    expect(HUB_SHELL_CLASS).toContain("border-0");
    expect(HUB_SHELL_CLASS).not.toContain("border-[");
  });

  it("Tabellenkopf und ui-section-muted nutzen dieselbe Kartenfläche", () => {
    expect(LIST_TABLE_HEADER_BG_CLASS).toContain("bg-[var(--shell-card-bg)]");
    const css = readFileSync(join(repoRoot, "src/app/globals.css"), "utf8");
    const mutedBlock = css.match(/\.ui-section-muted \{[\s\S]*?\n  \}/);
    expect(mutedBlock?.[0]).toContain("var(--shell-card-bg)");
    expect(mutedBlock?.[0]).not.toContain("var(--shell-muted-bg)");
  });

  it("DATEV-Code-Panel nutzt die weiche Kartenfläche ohne ui-section-Schatten", () => {
    const panel = readFileSync(
      join(repoRoot, "src/components/hr/payroll/PayrollInternalCodeSystemPanel.tsx"),
      "utf8",
    );
    expect(panel).toContain("OVERVIEW_PANEL_SURFACE_CLASS");
    expect(panel).not.toMatch(/className="ui-section/);
  });

  it("Tabellenkopf-Linien nutzen kein ungültiges hsl(--border)", () => {
    const patterns = readFileSync(join(repoRoot, "src/lib/ui/list-table-patterns.ts"), "utf8");
    const appTable = readFileSync(join(repoRoot, "src/components/ui/app-table.tsx"), "utf8");
    expect(patterns).not.toContain("hsl(var(--border))");
    expect(appTable).not.toContain("hsl(var(--border))");
  });
});
