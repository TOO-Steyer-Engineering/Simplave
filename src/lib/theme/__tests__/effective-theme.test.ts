import { describe, expect, it } from "vitest";

import {
  ACCENT_FOREGROUND_DARK,
  ACCENT_FOREGROUND_LIGHT,
  DEFAULT_APP_THEME_PRIMARY,
  DEFAULT_SHELL_SURFACE,
  effectiveThemeToDomPropertyMap,
  foregroundOnAccent,
  resolveEffectiveThemeFromBranding,
  resolveEffectiveThemeFromPreviewInputs,
} from "@/lib/theme/effective-theme";

describe("resolveEffectiveThemeFromBranding background", () => {
  it("nutzt Default-Shell-Grau wenn background_color fehlt", () => {
    const theme = resolveEffectiveThemeFromBranding({
      primary_color: "#0ea5e9",
      secondary_color: null,
      accent_color: null,
      background_color: null,
    });
    expect(theme.background).toBe(DEFAULT_SHELL_SURFACE);
    expect(theme.background).toBe("#f2f2f3");
  });

  it("übernimmt gültige background_color", () => {
    const theme = resolveEffectiveThemeFromBranding({
      primary_color: DEFAULT_APP_THEME_PRIMARY,
      secondary_color: null,
      accent_color: "#f59e0b",
      background_color: "#e8e0d5",
    });
    expect(theme.background).toBe("#e8e0d5");
    expect(theme.accent).toBe("#f59e0b");
  });
});

describe("effectiveThemeToDomPropertyMap", () => {
  it("schreibt --theme-shell-surface neben Markenfarben", () => {
    const map = effectiveThemeToDomPropertyMap(
      {
        primary: "#0ea5e9",
        secondary: "#0ea5e9",
        accent: "#f59e0b",
        background: "#e8e0d5",
      },
      "1",
    );
    expect(map["--theme-shell-surface"]).toBe("#e8e0d5");
    expect(map["--theme-brand-accent"]).toBe("#f59e0b");
  });

  it("setzt --fg-on-accent aus der Primary-Luminanz", () => {
    const dark = effectiveThemeToDomPropertyMap(
      {
        primary: "#166534",
        secondary: "#166534",
        accent: "#166534",
        background: DEFAULT_SHELL_SURFACE,
      },
      "1",
    );
    expect(dark["--fg-on-accent"]).toBe(ACCENT_FOREGROUND_LIGHT);
    expect(dark["--theme-interactive-fg"]).toBe(ACCENT_FOREGROUND_LIGHT);

    const light = effectiveThemeToDomPropertyMap(
      {
        primary: "#bae6fd",
        secondary: "#bae6fd",
        accent: "#bae6fd",
        background: DEFAULT_SHELL_SURFACE,
      },
      "1",
    );
    expect(light["--fg-on-accent"]).toBe(ACCENT_FOREGROUND_DARK);
  });
});

describe("foregroundOnAccent", () => {
  it("nimmt Weiß auf Stahl, Grün und mittlerem Blau, Dunkel nur auf blassen Fills", () => {
    expect(foregroundOnAccent(DEFAULT_APP_THEME_PRIMARY)).toBe(ACCENT_FOREGROUND_LIGHT);
    expect(foregroundOnAccent("#166534")).toBe(ACCENT_FOREGROUND_LIGHT);
    expect(foregroundOnAccent("#327916")).toBe(ACCENT_FOREGROUND_LIGHT);
    expect(foregroundOnAccent("#0ea5e9")).toBe(ACCENT_FOREGROUND_LIGHT);
    expect(foregroundOnAccent("#94bce3")).toBe(ACCENT_FOREGROUND_LIGHT);
    expect(foregroundOnAccent("#90caf9")).toBe(ACCENT_FOREGROUND_LIGHT);
    expect(foregroundOnAccent("#bae6fd")).toBe(ACCENT_FOREGROUND_DARK);
    expect(foregroundOnAccent("#f2f2f3")).toBe(ACCENT_FOREGROUND_DARK);
  });
});

describe("resolveEffectiveThemeFromPreviewInputs", () => {
  it("fällt bei leerem Hintergrund auf Default-Shell-Grau", () => {
    const theme = resolveEffectiveThemeFromPreviewInputs(
      "#0ea5e9",
      "",
      "",
      "",
    );
    expect(theme.background).toBe(DEFAULT_SHELL_SURFACE);
  });
});
