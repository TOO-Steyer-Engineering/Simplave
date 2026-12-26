import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { INDUSTRY_DARK, INDUSTRY_LIGHT } from "@/lib/theme/industry-tokens";
import { DEFAULT_APP_THEME_PRIMARY, DEFAULT_SHELL_SURFACE } from "@/lib/theme/effective-theme";

describe("Industry token defaults", () => {
  it("maps app defaults to the Simplave light palette", () => {
    expect(DEFAULT_APP_THEME_PRIMARY).toBe(INDUSTRY_LIGHT.accent);
    expect(DEFAULT_SHELL_SURFACE).toBe(INDUSTRY_LIGHT.bg);
  });

  it("keeps night-mode ground from the mockup", () => {
    expect(INDUSTRY_DARK.bg).toBe("#161b21");
    expect(INDUSTRY_DARK.accent).toBe("#94bce3");
  });

  it("exposes Industry variables and Barlow in globals.css", () => {
    const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain("--color-bg: #f2f2f3");
    expect(css).toContain("--font-barlow");
    expect(css).toContain("--font-barlow-condensed");
    expect(css).toContain("--radius: 5px");
    expect(css).toMatch(/\.ui-section-muted\s*\{[^}]*border-radius:\s*5px/);
  });

  it("nutzt im Dark Mode neutrales Grau statt Marken-Blau für ui-surface-brand-tint", () => {
    const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
    expect(css).toMatch(
      /html\.dark \.ui-surface-brand-tint\s*\{[^}]*--shell-muted-bg[^}]*--shell-main-bg/,
    );
    expect(css).not.toMatch(
      /html\.dark \.ui-surface-brand-tint\s*\{[^}]*--theme-brand-primary/,
    );
  });

  it("keeps overlay popovers on opaque surface and in-page cards on white", () => {
    const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain("--popover: var(--color-surface)");
    expect(css).toContain("--color-popover: var(--color-surface)");
    expect(css).not.toContain("--color-popover: var(--shell-card-bg)");
    expect(css).toContain("--shell-card-bg: #ffffff");
    expect(css).toMatch(/html\.dark\s*\{[^}]*--shell-card-bg:\s*#22303d/);
    expect(css).not.toContain("--shell-card-bg: transparent");
  });
});
