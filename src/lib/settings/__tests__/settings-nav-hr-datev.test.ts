import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  SETTINGS_NAV_HR_ORDER,
  SETTINGS_NAV_HR_PATH_PREFIX,
  settingsHrNavSubitemLabelKey,
} from "@/lib/settings/settings-nav";

describe("SETTINGS_NAV_HR_ORDER", () => {
  it("places DATEV under Personal", () => {
    expect(Routes.settings.modules.hr.datev).toBe("/settings/modules/hr/datev");
    expect([...SETTINGS_NAV_HR_ORDER]).toEqual([Routes.settings.modules.hr.datev]);
    expect([...SETTINGS_NAV_HR_PATH_PREFIX]).toContain(Routes.settings.modules.hr.datev);
    expect(settingsHrNavSubitemLabelKey(Routes.settings.modules.hr.datev)).toBe("settings.hr.datev.nav");
  });
});
