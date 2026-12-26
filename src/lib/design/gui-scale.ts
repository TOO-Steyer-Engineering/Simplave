/**
 * GUI-Scale-Profile – kontrollierte Anzeigegröße (GS-02, GUI-02).
 * Keine freie Eingabe, genau drei feste Optionen.
 */
export type GuiScaleProfile = "compact" | "standard" | "large";

export const GUI_SCALE_PROFILES: GuiScaleProfile[] = ["compact", "standard", "large"];

export const GUI_SCALE_DEFAULTS = {
  /** Scale factor for typography and spacing (1rem base). */
  scale: {
    compact: 0.9,
    standard: 1,
    large: 1.1,
  },
  /** CSS value for --gui-scale variable. */
  cssScale: {
    compact: "0.9",
    standard: "1",
    large: "1.1",
  },
} as const;

export const DEFAULT_GUI_SCALE: GuiScaleProfile = "standard";

const GUI_SCALE_PROFILE_SET = new Set<string>(GUI_SCALE_PROFILES);

/** Laufzeit-Validierung für DB/API-Werte (GUI-09, Single Source of Truth). */
export function isGuiScaleProfile(value: unknown): value is GuiScaleProfile {
  return typeof value === "string" && GUI_SCALE_PROFILE_SET.has(value);
}

export function getGuiScaleCssValue(profile: GuiScaleProfile | null | undefined): string {
  if (!profile || !(profile in GUI_SCALE_DEFAULTS.cssScale)) {
    return GUI_SCALE_DEFAULTS.cssScale.standard;
  }
  return GUI_SCALE_DEFAULTS.cssScale[profile as GuiScaleProfile];
}
