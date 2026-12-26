import { Routes } from "@/lib/routes";

/** Hub „Projektberichte“ — Tabs (alle in der Standard-Lizenz enthalten). */
export const PROJECT_REPORTS_NAV_TAB_ORDER = [
  Routes.projects.reportsStatus,
  Routes.projects.reportsMilestones,
  Routes.projects.reportsKpi,
  Routes.projects.reportsHeatmaps,
  Routes.projects.reportsSnapshots,
] as const;

export const PROJECT_REPORTS_NAV_ALL_ORDER = [
  Routes.projects.reports,
  ...PROJECT_REPORTS_NAV_TAB_ORDER,
] as const;

/** Nur Menubar-Tabs — für lastOpenRoute-Validierung (ohne Hub-Landing). */
export const PROJECT_REPORTS_HUB_TAB_ROUTES = PROJECT_REPORTS_NAV_TAB_ORDER;

/** i18n-Keys für Projektberichte-Sidebar-Unterpunkte. */
export function projectReportsNavSubitemLabelKey(href: string): string {
  const map: Record<string, string> = {
    [Routes.projects.reportsStatus]: "projectReports.status",
    [Routes.projects.reportsMilestones]: "projectReports.milestones",
    [Routes.projects.reportsKpi]: "projectReports.kpiCockpit",
    [Routes.projects.reportsHeatmaps]: "projectReports.heatmaps",
    [Routes.projects.reportsSnapshots]: "projectReports.snapshots",
  };
  return map[href] ?? href;
}
