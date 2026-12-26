import { describe, expect, it } from "vitest";
import {
  APP_TOAST_DISPLAY_DURATION_MS,
  appToastDefaults,
  resolveAppToastDuration,
} from "@/lib/ui/app-toast-options";

describe("appToastDefaults", () => {
  it("liefert nur noch timeout-relevante Defaults", () => {
    expect(appToastDefaults()).toEqual({
      duration: APP_TOAST_DISPLAY_DURATION_MS,
      timing: { displayDuration: APP_TOAST_DISPLAY_DURATION_MS },
    });
    expect(APP_TOAST_DISPLAY_DURATION_MS).toBe(5000);
  });
});

describe("resolveAppToastDuration", () => {
  it("respektiert duration und timing", () => {
    expect(resolveAppToastDuration({ timing: { displayDuration: 5000 } })).toBe(5000);
    expect(resolveAppToastDuration({ duration: 8000 })).toBe(8000);
    expect(resolveAppToastDuration()).toBe(APP_TOAST_DISPLAY_DURATION_MS);
  });
});
