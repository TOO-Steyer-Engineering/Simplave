import { Routes } from "@/lib/routes";

/**
 * Sidebar-Einträge, die vorerst ausgeblendet sind (Routen bleiben erreichbar).
 * Siehe docs/internal/HIDDEN_NAV_ITEMS.md
 */
export const HIDDEN_PROJECT_REPORTS_SIDEBAR_HREFS = new Set<string>([
  Routes.projects.reportsKpi,
  Routes.projects.reportsHeatmaps,
  Routes.projects.reportsSnapshots,
]);

export const HIDE_PROJECT_PORTFOLIO_NAV = true;
export const HIDE_PROJECT_COMPLIANCE_NAV = true;
export const HIDE_SETTINGS_PLUS_NAV = true;
/** Setup-Wizard ist über die Route erreichbar, nicht als Settings-Menüpunkt. */
export const HIDE_SETTINGS_SETUP_WIZARD_NAV = true;
/** CRM-Kundenakte ist in Partner → Kunden aufgegangen; Flag hält Atlas-Duplikat still. */
export const HIDE_CRM_CUSTOMERS_NAV = true;
