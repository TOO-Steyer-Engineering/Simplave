import { Routes } from "@/lib/routes";

export function calendarEntityHref(entityType: string, entityId: string): string | null {
  switch (entityType) {
    case "project":
      return Routes.projects.project(entityId);
    case "customer":
      return Routes.finance.customer(entityId);
    case "supplier":
      return Routes.finance.vendor(entityId);
    case "lead":
      return Routes.crm.lead(entityId);
    case "task":
      return Routes.tasks.task(entityId);
    case "ticket":
      return Routes.support.ticket(entityId);
    case "project_site_log_entry":
      return `${Routes.projects.siteLogs}?entry=${encodeURIComponent(entityId)}`;
    default:
      return null;
  }
}
