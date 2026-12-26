"use client";

type ProjectsReportsSectionTreeProps = {
  children: React.ReactNode;
};

/**
 * Projektberichte-Navigation liegt in der Sidebar (`subItems`).
 * Siehe docs/internal/SIDEBAR_HUB_SUBMENUS.md — kein Header-Menüband mehr.
 */
export function ProjectsReportsSectionTree({ children }: ProjectsReportsSectionTreeProps) {
  return <>{children}</>;
}
