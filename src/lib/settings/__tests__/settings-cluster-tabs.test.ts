import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { resolveSettingsClusterTabbar } from "@/lib/settings/settings-cluster-tabs";
import {
  SETTINGS_NAV_APP_ORDER,
  SETTINGS_NAV_COMPANY_TAB_ORDER,
  SETTINGS_NAV_SEQUENCES_ORDER,
} from "@/lib/settings/settings-nav";

describe("resolveSettingsClusterTabbar", () => {
  it("liefert den Allgemein-Cluster für Locale, Design, Notifications und Security", () => {
    const locale = resolveSettingsClusterTabbar(Routes.settings.app.locale);
    expect(locale?.hubId).toBe("settings.app");
    expect(locale?.titleKey).toBe("nav.settingsGeneral");
    expect(locale?.items.map((item) => item.href)).toEqual([...SETTINGS_NAV_APP_ORDER]);
    expect(resolveSettingsClusterTabbar(Routes.settings.app.design)?.hubId).toBe("settings.app");
    expect(resolveSettingsClusterTabbar(Routes.settings.app.notifications)?.hubId).toBe(
      "settings.app",
    );
    expect(resolveSettingsClusterTabbar(Routes.settings.app.security)?.hubId).toBe("settings.app");
  });

  it("lässt Mail-Signatur außerhalb des Allgemein-Clusters", () => {
    expect(resolveSettingsClusterTabbar(Routes.settings.app.mailSignature)).toBeNull();
  });

  it("liefert den Unternehmen-Cluster inkl. Branding, ohne Firmen verwalten", () => {
    const profile = resolveSettingsClusterTabbar(Routes.company.profile);
    expect(profile?.hubId).toBe("company");
    expect(profile?.items.map((item) => item.href)).toEqual([...SETTINGS_NAV_COMPANY_TAB_ORDER]);
    expect(profile?.items.some((item) => item.href === Routes.settings.company.tenants)).toBe(
      false,
    );
    expect(resolveSettingsClusterTabbar(Routes.company.branding)?.hubId).toBe("company");
    expect(resolveSettingsClusterTabbar(Routes.settings.company.tenants)).toBeNull();
    expect(resolveSettingsClusterTabbar(Routes.company.taxes)).toBeNull();
    expect(resolveSettingsClusterTabbar(Routes.company.costCenters)).toBeNull();
  });

  it("hält den Finanz-Tab auf Sequence-Edit aktiv", () => {
    const edit = resolveSettingsClusterTabbar(
      Routes.settings.modules.finance.sequenceEdit("seq-1"),
    );
    expect(edit?.hubId).toBe("settings.sequences");
    expect(edit?.titleKey).toBe("nav.sequences");
    expect(edit?.items.map((item) => item.href)).toEqual([...SETTINGS_NAV_SEQUENCES_ORDER]);
    expect(edit?.items[0]?.labelKey).toBe("nav.finance");
    expect(edit?.items[1]?.labelKey).toBe("nav.projects");
    expect(edit?.items[2]?.labelKey).toBe("nav.hr");
  });

  it("liefert null für Funktionen und leere Pfade", () => {
    expect(resolveSettingsClusterTabbar(Routes.settings.access)).toBeNull();
    expect(resolveSettingsClusterTabbar(Routes.settings.integrations.email)).toBeNull();
    expect(resolveSettingsClusterTabbar(null)).toBeNull();
    expect(resolveSettingsClusterTabbar("")).toBeNull();
  });
});
