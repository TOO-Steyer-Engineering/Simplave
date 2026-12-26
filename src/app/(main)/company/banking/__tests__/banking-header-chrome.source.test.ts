/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

describe("Company banking header chrome", () => {
  it("legt View-Switcher als ButtonGroup und Seitenhinweis rechts davon", () => {
    const client = src("src/app/(main)/company/banking/CompanyBankingClient.tsx");
    expect(client).toContain("ButtonGroup");
    expect(client).toContain('variant={viewMode === "cards" ? "default" : "outline"}');
    expect(client).toContain('aria-pressed={viewMode === "cards"}');
    expect(client).toContain("ShellPageHintButton");
    expect(client).not.toContain("ui-surface-muted flex gap-1 p-1");

    const toggleThenHint = client.indexOf("viewModeToggle");
    const hintIdx = client.indexOf("<ShellPageHintButton");
    expect(toggleThenHint).toBeGreaterThan(-1);
    expect(hintIdx).toBeGreaterThan(toggleThenHint);
  });

  it("reicht pageHint von der Banking-Page an den Client durch", () => {
    const page = src("src/app/(main)/company/banking/page.tsx");
    expect(page).toContain("pageHint={pageHint}");
    expect(page).not.toContain("CompanyPageHeader");
  });
});
