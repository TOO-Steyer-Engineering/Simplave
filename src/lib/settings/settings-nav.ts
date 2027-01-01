/**
 * Einstellungen — Sidebar-IA (Untergruppen) und pathPrefix-Quellen.
 * Siehe docs/internal/SIDEBAR_HUB_SUBMENUS.md
 */

import { Routes } from "@/lib/routes";

/** Allgemein — App-Einstellungen (inkl. Dokumentenplattform-Modul) */
export const SETTINGS_NAV_APP_ORDER = [
  Routes.settings.app.locale,
  Routes.settings.app.design,
  Routes.settings.app.notifications,
  Routes.settings.app.security,
  Routes.settings.modules.documents,
] as const;

/** Active-State ohne Mail-Signatur (`/settings/app/mail-signature`). */
export const SETTINGS_NAV_APP_PATH_PREFIX = SETTINGS_NAV_APP_ORDER;

export function settingsAppNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.app.locale]: "nav.appLocaleAndFormats",
    [Routes.settings.app.design]: "nav.appDesign",
    [Routes.settings.app.mailSignature]: "nav.appMailSignature",
    [Routes.settings.app.notifications]: "nav.notifications",
    [Routes.settings.app.security]: "security.navLabel",
    [Routes.settings.modules.documents]: "nav.documentsPlatform",
  };
  return map[href] ?? href;
}

/** Unternehmen — Header-Tabs (ohne Firmen verwalten). */
export const SETTINGS_NAV_COMPANY_TAB_ORDER = [
  Routes.company.profile,
  Routes.company.locations,
  Routes.company.legalEntities,
  Routes.company.banking,
  Routes.settings.modules.finance.taxes,
  Routes.company.branding,
] as const;

/** Unternehmen — Tabs plus Mandanten-Admin (Sidebar-Blatt, nicht in der Tabbar). */
export const SETTINGS_NAV_COMPANY_ORDER = [
  ...SETTINGS_NAV_COMPANY_TAB_ORDER,
  Routes.settings.company.tenants,
] as const;

export const SETTINGS_NAV_COMPANY_PATH_PREFIX = SETTINGS_NAV_COMPANY_TAB_ORDER;

export function settingsCompanyNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.company.profile]: "nav.companyProfile",
    [Routes.company.locations]: "nav.companyAddressesAndLocations",
    [Routes.company.legalEntities]: "nav.companyLegalEntities",
    [Routes.company.banking]: "nav.companyBankAccounts",
    [Routes.settings.modules.finance.taxes]: "settings.taxes.nav",
    [Routes.company.branding]: "nav.branding",
    [Routes.settings.company.tenants]: "nav.manageTenants",
  };
  return map[href] ?? href;
}

/** Nummernkreise — Finanz, Projekte, HR */
export const SETTINGS_NAV_SEQUENCES_ORDER = [
  Routes.settings.modules.finance.sequences,
  Routes.settings.modules.projects.sequences,
  Routes.settings.modules.hr.sequences,
] as const;

export const SETTINGS_NAV_SEQUENCES_PATH_PREFIX = [
  Routes.settings.modules.finance.sequences,
  Routes.settings.modules.projects.sequences,
  Routes.settings.modules.hr.sequences,
] as const;

export function settingsSequencesNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.modules.finance.sequences]: "nav.financeSequences",
    [Routes.settings.modules.projects.sequences]: "nav.projectsSequences",
    [Routes.settings.modules.hr.sequences]: "nav.hrSequences",
  };
  return map[href] ?? href;
}

/** Kurze Hub-Tab-Labels — der Titel lautet bereits „Nummernkreise“. */
export function settingsSequencesNavTabLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.modules.finance.sequences]: "nav.finance",
    [Routes.settings.modules.projects.sequences]: "nav.projects",
    [Routes.settings.modules.hr.sequences]: "nav.hr",
  };
  return map[href] ?? settingsSequencesNavSubitemLabelKey(href);
}

export function settingsSequencesNavSubitemHoverKey(
  href: string,
): { titleKey: string; bodyKey: string } | null {
  const map: Record<string, { titleKey: string; bodyKey: string }> = {
    [Routes.settings.modules.finance.sequences]: {
      titleKey: "nav.financeSequences",
      bodyKey: "financeSequences.subtitle",
    },
    [Routes.settings.modules.projects.sequences]: {
      titleKey: "nav.projectsSequences",
      bodyKey: "financeSequences.subtitleProjects",
    },
    [Routes.settings.modules.hr.sequences]: {
      titleKey: "nav.hrSequences",
      bodyKey: "financeSequences.subtitleHr",
    },
  };
  return map[href] ?? null;
}

/** Personal — DATEV und weitere HR-Modulsettings */
export const SETTINGS_NAV_HR_ORDER = [Routes.settings.modules.hr.datev] as const;

export const SETTINGS_NAV_HR_PATH_PREFIX = [Routes.settings.modules.hr.datev] as const;

export function settingsHrNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.modules.hr.datev]: "settings.hr.datev.nav",
  };
  return map[href] ?? href;
}

/** Finanzen — Modulsettings (DATEV, Party-Felder) */
export const SETTINGS_NAV_FINANCE_DATEV_ORDER = [
  Routes.settings.modules.finance.datev,
  Routes.settings.modules.finance.partyFields,
  Routes.settings.modules.finance.mailTexts,
  Routes.settings.modules.finance.documentTexts,
] as const;

export function settingsFinanceDatevNavLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.modules.finance.datev]: "settings.finance.datev.nav",
    [Routes.settings.modules.finance.partyFields]: "nav.financePartyFields",
    [Routes.settings.modules.finance.mailTexts]: "financeMail.settings.nav",
    [Routes.settings.modules.finance.documentTexts]: "financeOffers.texts.settingsNav",
  };
  return map[href] ?? href;
}

/** Zugriffsverwaltung — Benutzerliste plus persistente Unterseiten */
export const SETTINGS_NAV_ACCESS_SUBITEMS = [
  Routes.settings.accessRoles,
  Routes.settings.accessTaskAssignment,
] as const;

export const SETTINGS_NAV_ACCESS_PATH_PREFIX = [
  Routes.settings.access,
  ...SETTINGS_NAV_ACCESS_SUBITEMS,
] as const;

export function settingsAccessNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.accessRoles]: "settings.access.actions.manageRoles",
    [Routes.settings.accessTaskAssignment]: "settings.access.actions.taskAssignment",
  };
  return map[href] ?? href;
}

/** Funktionen — Zugriffsverwaltung und E-Mail (Dokumente liegt unter Allgemein) */
export const SETTINGS_NAV_FUNCTIONS_ORDER = [
  Routes.settings.access,
  Routes.settings.integrations.email,
  Routes.settings.integrations.claude,
] as const;

export const SETTINGS_NAV_FUNCTIONS_PATH_PREFIX = [
  ...SETTINGS_NAV_ACCESS_PATH_PREFIX,
  Routes.settings.integrations.email,
  Routes.settings.integrations.claude,
] as const;

export function settingsFunctionsNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.access]: "settings.access.navTitle",
    [Routes.settings.integrations.email]: "nav.email",
    [Routes.settings.integrations.claude]: "mcp.settings.navTitle",
  };
  return map[href] ?? href;
}
/**
 * Systemstatus — Gesamtübersicht (Hosting, DB, Node-RED, KI).
 * Einzelseiten (Datenbank, Node-RED, KI) sind von der Übersicht aus erreichbar, kein Sidebar-Untermenü.
 */
export const SETTINGS_NAV_SYSTEM_STATUS_HUB = Routes.settings.dataHosting.status;

export const SETTINGS_NAV_SYSTEM_STATUS_PATH_PREFIX = [Routes.settings.dataHosting.status] as const;

/** Limits / Installationsparameter — Seite redirected auf 2FA; kein Sidebar-Eintrag. */
export const SETTINGS_NAV_LIMITS_HREF = Routes.settings.dataHosting.installation;

/** Plus / Erweiterungen */
export const SETTINGS_NAV_PLUS_ORDER = [
  Routes.settings.plus.marketplace,
  Routes.settings.plus.licenses,
  Routes.settings.plus.access,
  Routes.settings.plus.downgradeExport,
] as const;

export const SETTINGS_NAV_PLUS_PATH_PREFIX = [
  Routes.settings.plus.overview,
  Routes.settings.plus.marketplace,
  Routes.settings.plus.licenses,
  Routes.settings.plus.access,
  Routes.settings.plus.downgradeExport,
  Routes.settings.plus.checkout,
  Routes.settings.plus.dev,
  "/settings/plus/addons",
] as const;

export function settingsPlusNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.settings.plus.marketplace]: "plus.marketplace.title",
    [Routes.settings.plus.licenses]: "plus.licenses.title",
    [Routes.settings.plus.access]: "plus.access.title",
    [Routes.settings.plus.downgradeExport]: "plus.downgradeExport.title",
  };
  return map[href] ?? href;
}

/** Hilfe und Support — Dokumentation, Tickets, Rechtliches */
export const SETTINGS_NAV_HELP_ORDER = [
  Routes.support.docs,
  Routes.support.tickets,
  Routes.legal.settings.root,
] as const;

export const SETTINGS_NAV_HELP_PATH_PREFIX = [
  "/support/docs",
  "/support/tickets",
  "/settings/legal",
] as const;

export function settingsHelpNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.support.docs]: "support.docs.title",
    [Routes.support.tickets]: "support.tickets.title",
    [Routes.legal.settings.root]: "legal.settings.title",
  };
  return map[href] ?? href;
}
