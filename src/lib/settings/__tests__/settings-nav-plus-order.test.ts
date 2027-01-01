import { describe, expect, it } from "vitest";
import { HIDE_SETTINGS_SETUP_WIZARD_NAV } from "@/lib/nav/hidden-sidebar-items";
import { Routes } from "@/lib/routes";
import {
  SETTINGS_NAV_ACCESS_PATH_PREFIX,
  SETTINGS_NAV_ACCESS_SUBITEMS,
  SETTINGS_NAV_APP_ORDER,
  SETTINGS_NAV_COMPANY_ORDER,
  SETTINGS_NAV_COMPANY_TAB_ORDER,
  SETTINGS_NAV_FUNCTIONS_ORDER,
  SETTINGS_NAV_FUNCTIONS_PATH_PREFIX,
  SETTINGS_NAV_HELP_ORDER,
  SETTINGS_NAV_PLUS_ORDER,
  settingsAccessNavSubitemLabelKey,
  settingsHelpNavSubitemLabelKey,
  settingsSequencesNavTabLabelKey,
} from "@/lib/settings/settings-nav";

describe("SETTINGS_NAV_HELP_ORDER", () => {
  it("hängt Dokumentation, Tickets und Rechtliches unter Hilfe und Support", () => {
    expect([...SETTINGS_NAV_HELP_ORDER]).toEqual([
      Routes.support.docs,
      Routes.support.tickets,
      Routes.legal.settings.root,
    ]);
    expect(settingsHelpNavSubitemLabelKey(Routes.support.docs)).toBe("support.docs.title");
    expect(settingsHelpNavSubitemLabelKey(Routes.support.tickets)).toBe("support.tickets.title");
    expect(settingsHelpNavSubitemLabelKey(Routes.legal.settings.root)).toBe("legal.settings.title");
  });
});

describe("SETTINGS_NAV_PLUS_ORDER", () => {
  it("behält Marketplace, Lizenzen, Plus-Zugriff und Downgrade-Export", () => {
    expect([...SETTINGS_NAV_PLUS_ORDER]).toEqual([
      Routes.settings.plus.marketplace,
      Routes.settings.plus.licenses,
      Routes.settings.plus.access,
      Routes.settings.plus.downgradeExport,
    ]);
  });
});

describe("SETTINGS_NAV_FUNCTIONS_ORDER", () => {
  it("enthält keinen Dateiablage-Modulschalter", () => {
    expect([...SETTINGS_NAV_FUNCTIONS_ORDER]).not.toContain(Routes.settings.modules.files);
  });

  it("enthält Aufgaben nicht mehr als eigenen Funktionen-Eintrag", () => {
    expect([...SETTINGS_NAV_FUNCTIONS_ORDER]).toEqual([
      Routes.settings.access,
      Routes.settings.integrations.email,
      Routes.settings.integrations.claude,
    ]);
    expect([...SETTINGS_NAV_FUNCTIONS_PATH_PREFIX]).not.toContain(Routes.settings.modules.tasks);
  });

  it("hängt Dokumentenplattform unter Allgemein an", () => {
    expect([...SETTINGS_NAV_APP_ORDER]).toContain(Routes.settings.modules.documents);
    expect([...SETTINGS_NAV_FUNCTIONS_ORDER]).not.toContain(Routes.settings.modules.documents);
  });

  it("hängt Rollen und Aufgaben-Zuweisung als Zugriffs-Unterpunkte", () => {
    expect([...SETTINGS_NAV_ACCESS_SUBITEMS]).toEqual([
      Routes.settings.accessRoles,
      Routes.settings.accessTaskAssignment,
    ]);
    expect([...SETTINGS_NAV_ACCESS_PATH_PREFIX]).toEqual([
      Routes.settings.access,
      Routes.settings.accessRoles,
      Routes.settings.accessTaskAssignment,
    ]);
    expect(settingsAccessNavSubitemLabelKey(Routes.settings.accessRoles)).toBe(
      "settings.access.actions.manageRoles",
    );
    expect(settingsAccessNavSubitemLabelKey(Routes.settings.accessTaskAssignment)).toBe(
      "settings.access.actions.taskAssignment",
    );
  });
});

describe("Settings hidden nav", () => {
  it("blendet den Setup-Wizard-Eintrag aus", () => {
    expect(HIDE_SETTINGS_SETUP_WIZARD_NAV).toBe(true);
  });
});

describe("SETTINGS_NAV_COMPANY_TAB_ORDER", () => {
  it("fasst Profil bis Branding ohne Firmen verwalten", () => {
    expect([...SETTINGS_NAV_COMPANY_TAB_ORDER]).toEqual([
      Routes.company.profile,
      Routes.company.locations,
      Routes.company.legalEntities,
      Routes.company.banking,
      Routes.settings.modules.finance.taxes,
      Routes.company.branding,
    ]);
    expect([...SETTINGS_NAV_COMPANY_ORDER]).toEqual([
      ...SETTINGS_NAV_COMPANY_TAB_ORDER,
      Routes.settings.company.tenants,
    ]);
  });

  it("nutzt kurze Nummernkreis-Tab-Labels", () => {
    expect(settingsSequencesNavTabLabelKey(Routes.settings.modules.finance.sequences)).toBe(
      "nav.finance",
    );
    expect(settingsSequencesNavTabLabelKey(Routes.settings.modules.projects.sequences)).toBe(
      "nav.projects",
    );
    expect(settingsSequencesNavTabLabelKey(Routes.settings.modules.hr.sequences)).toBe("nav.hr");
  });
});
