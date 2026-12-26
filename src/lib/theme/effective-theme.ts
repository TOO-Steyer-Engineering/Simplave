/**
 * Zentrale Theme-Kette (easy_erp_global_theme_design_system_consolidation):
 * Persistenz (Mandant `core.company_branding` oder Profil-Fallback ohne Tenant)
 * → {@link resolveEffectiveThemeFromBranding} → genau ein normalisiertes Objekt
 * → {@link effectiveThemeToDomPropertyMap} auf `document.documentElement` (keine parallele „zweite“ Quelle).
 */

import { brandLogoCssVars } from "@/lib/theme/brand-logo-colors";
import type { GuiScaleProfile } from "@/lib/design/gui-scale";
import { getGuiScaleCssValue } from "@/lib/design/gui-scale";
import { resolveShowScrollbars } from "@/lib/design/scrollbars";

/** Minimale Persistenz-Schnittstelle (Mandant oder Profil-Fallback), ohne Server-Action-Import. */
export type PersistedThemeBrandingSlice = {
  primary_color: string;
  secondary_color: string | null;
  accent_color: string | null;
  /** Shell-Fläche (App/Sidebar/Main Light); null → {@link DEFAULT_SHELL_SURFACE}. */
  background_color?: string | null;
  gui_scale?: GuiScaleProfile;
  show_scrollbars?: boolean;
};

/** Mandanten-UI ohne eingeloggten Tenant: Profil-Farben oder App-Default. */
export const DEFAULT_APP_THEME_PRIMARY = "#5980a6";

/** Light-Shell-Fläche (Industry `--color-bg`). */
export const DEFAULT_SHELL_SURFACE = "#f2f2f3";

const HEX6 = /^#?[0-9A-Fa-f]{6}$/;

export type EffectiveTheme = {
  /** Normalisiertes #RRGGBB */
  primary: string;
  secondary: string;
  accent: string;
  /** Shell-Hintergrund Light (#RRGGBB) */
  background: string;
};

export function normalizeHex6(input: string | null | undefined): string | null {
  if (input == null || typeof input !== "string") return null;
  const t = input.trim();
  if (!t) return null;
  const withHash = t.startsWith("#") ? t : `#${t}`;
  if (!HEX6.test(withHash)) return null;
  return `#${withHash.slice(1).toLowerCase()}`;
}

/**
 * Einheitliche Auflösung aus gespeicherten Branding-Feldern.
 * Sekundär/Akzent leeren String → Primary (wie bisher im Layout).
 * Hintergrund leer → {@link DEFAULT_SHELL_SURFACE}.
 */
export function resolveEffectiveThemeFromBranding(
  branding: PersistedThemeBrandingSlice | null
): EffectiveTheme {
  const primary =
    normalizeHex6(branding?.primary_color) ?? DEFAULT_APP_THEME_PRIMARY;
  const secondaryRaw = normalizeHex6(branding?.secondary_color ?? undefined);
  const accentRaw = normalizeHex6(branding?.accent_color ?? undefined);
  const backgroundRaw = normalizeHex6(branding?.background_color ?? undefined);
  return {
    primary,
    secondary: secondaryRaw ?? primary,
    accent: accentRaw ?? primary,
    background: backgroundRaw ?? DEFAULT_SHELL_SURFACE,
  };
}

/** Für Live-Preview auf der Design-Seite (Roh-Strings aus Formular). */
export function resolveEffectiveThemeFromPreviewInputs(
  primaryColor: string,
  secondaryColor: string,
  accentColor: string,
  backgroundColor: string = ""
): EffectiveTheme {
  const primary = normalizeHex6(primaryColor) ?? DEFAULT_APP_THEME_PRIMARY;
  const secondary =
    normalizeHex6(secondaryColor.trim() || undefined) ?? primary;
  const accent = normalizeHex6(accentColor.trim() || undefined) ?? primary;
  const background =
    normalizeHex6(backgroundColor.trim() || undefined) ?? DEFAULT_SHELL_SURFACE;
  return { primary, secondary, accent, background };
}

/**
 * Custom Properties auf `html` / `:root` (Single Writer).
 * `--fg-on-accent` folgt der Primary-Luminanz, damit dunkle Mandantenfarben
 * hellen Button-Text behalten.
 */
function srgbChannelToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance for a `#rrggbb` color. */
export function relativeLuminanceHex(hex: string): number {
  const n = normalizeHex6(hex);
  if (!n) return 0;
  const r = Number.parseInt(n.slice(1, 3), 16);
  const g = Number.parseInt(n.slice(3, 5), 16);
  const b = Number.parseInt(n.slice(5, 7), 16);
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

/**
 * Dark glyph only on clearly pale fills (ice, near-white).
 * WCAG equal-contrast (~0.18) and the previous 0.45 cutoff both treated mid
 * brand blues such as `#94bce3` (Y≈0.48) as “light” → black text on a blue
 * primary chip. 0.6 keeps white on those fills; only pastels go dark.
 */
export const ACCENT_FOREGROUND_LUMINANCE_THRESHOLD = 0.6;
export const ACCENT_FOREGROUND_LIGHT = "#ffffff";
export const ACCENT_FOREGROUND_DARK = "#14212d";

export function foregroundOnAccent(hex: string): string {
  return relativeLuminanceHex(hex) >= ACCENT_FOREGROUND_LUMINANCE_THRESHOLD
    ? ACCENT_FOREGROUND_DARK
    : ACCENT_FOREGROUND_LIGHT;
}

export function effectiveThemeToDomPropertyMap(
  theme: EffectiveTheme,
  guiScaleCss: string
): Record<string, string> {
  const onAccent = foregroundOnAccent(theme.primary);
  return {
    "--gui-scale": guiScaleCss,
    "--theme-brand-primary": theme.primary,
    "--theme-brand-secondary": theme.secondary,
    "--theme-brand-accent": theme.accent,
    "--theme-shell-surface": theme.background,
    "--fg-on-accent": onAccent,
    "--theme-interactive-fg": onAccent,
    // Logo (simplave-Marke) in Firmenfarbe; beim Standard-Blau unverändert.
    ...brandLogoCssVars(theme.primary),
  };
}

/** SSR-kritischer Block: gleiche Keys wie Client-Sync, gegen FOUC. */
export function effectiveThemeToCriticalCss(
  theme: EffectiveTheme,
  guiScaleCss: string
): string {
  const m = effectiveThemeToDomPropertyMap(theme, guiScaleCss);
  const body = Object.entries(m)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
  return `:root,html{${body}}`;
}

export function effectiveThemeAndGuiFromBranding(
  branding: PersistedThemeBrandingSlice | null
): { theme: EffectiveTheme; guiScale: GuiScaleProfile; showScrollbars: boolean } {
  const guiScale = branding?.gui_scale ?? "standard";
  const showScrollbars = resolveShowScrollbars(branding?.show_scrollbars);
  return {
    theme: resolveEffectiveThemeFromBranding(branding),
    guiScale,
    showScrollbars,
  };
}

export function domMapFromBranding(
  branding: PersistedThemeBrandingSlice | null
): Record<string, string> {
  const { theme, guiScale } = effectiveThemeAndGuiFromBranding(branding);
  return effectiveThemeToDomPropertyMap(theme, getGuiScaleCssValue(guiScale));
}
