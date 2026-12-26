/**
 * GUI-09: GUI-Scale & CSS-Token-Mapping (reine Logik, ohne DB).
 */
import { describe, it, expect } from "vitest";
import {
  DEFAULT_GUI_SCALE,
  GUI_SCALE_DEFAULTS,
  GUI_SCALE_PROFILES,
  getGuiScaleCssValue,
  isGuiScaleProfile,
  type GuiScaleProfile,
} from "./gui-scale";

describe("gui-scale (GUI-09)", () => {
  it("exposes exactly three profiles in fixed order", () => {
    expect(GUI_SCALE_PROFILES).toEqual(["compact", "standard", "large"]);
  });

  it("maps each profile to a CSS scale string for :root injection", () => {
    const profiles: GuiScaleProfile[] = ["compact", "standard", "large"];
    for (const p of profiles) {
      expect(getGuiScaleCssValue(p)).toBe(GUI_SCALE_DEFAULTS.cssScale[p]);
    }
    expect(getGuiScaleCssValue("compact")).toBe("0.9");
    expect(getGuiScaleCssValue("standard")).toBe("1");
    expect(getGuiScaleCssValue("large")).toBe("1.1");
  });

  it("defaults invalid or empty scale to standard CSS value", () => {
    expect(getGuiScaleCssValue(null)).toBe("1");
    expect(getGuiScaleCssValue(undefined)).toBe("1");
    expect(getGuiScaleCssValue("bogus" as GuiScaleProfile)).toBe("1");
  });

  it("isGuiScaleProfile validates known profiles only", () => {
    expect(isGuiScaleProfile("compact")).toBe(true);
    expect(isGuiScaleProfile("standard")).toBe(true);
    expect(isGuiScaleProfile("large")).toBe(true);
    expect(isGuiScaleProfile("")).toBe(false);
    expect(isGuiScaleProfile("huge")).toBe(false);
    expect(isGuiScaleProfile(null)).toBe(false);
    expect(isGuiScaleProfile(1)).toBe(false);
  });

  it("DEFAULT_GUI_SCALE is standard", () => {
    expect(DEFAULT_GUI_SCALE).toBe("standard");
  });

  it("profiles map to three distinct CSS scale strings for DOM wiring", () => {
    const a = getGuiScaleCssValue("compact");
    const b = getGuiScaleCssValue("standard");
    const c = getGuiScaleCssValue("large");
    expect(new Set([a, b, c]).size).toBe(3);
  });
});
