import type { DashboardActionItem } from "@/lib/dashboard/dashboard-action-items";
import type { TenantTask, TenantTaskAssigneeOption } from "@/lib/tasks/tenant-tasks-types";

export type ActionStripPanelData = {
  kind: "actionStrip";
  items: DashboardActionItem[];
};

export type TasksPanelData = {
  kind: "tasks";
  tasks: TenantTask[];
};

export type PunchClockPanelData = {
  kind: "punchClock";
};

export type LeaveRequestPanelData = {
  kind: "leaveRequest";
};

export type AgendaPanelData = {
  kind: "agenda";
};

export type PanelData =
  | ActionStripPanelData
  | TasksPanelData
  | PunchClockPanelData
  | LeaveRequestPanelData
  | AgendaPanelData;

export type DashboardPanelContext = {
  currentUserId: string;
  employeeId: string | null;
  assigneeOptions: TenantTaskAssigneeOption[];
  canAssignToOthers: boolean;
  actionItems: DashboardActionItem[];
  tasks: TenantTask[];
};

export function buildPanelData(panelId: string, ctx: DashboardPanelContext): PanelData | null {
  switch (panelId) {
    case "panel.actionStrip":
      return { kind: "actionStrip", items: ctx.actionItems };
    case "panel.tasks":
      return { kind: "tasks", tasks: ctx.tasks };
    case "panel.punchClock":
      return ctx.employeeId ? { kind: "punchClock" } : null;
    case "panel.leaveRequest":
      return ctx.employeeId ? { kind: "leaveRequest" } : null;
    case "panel.agenda":
      return { kind: "agenda" };
    default:
      return null;
  }
}

/**
 * Live `panelContext` nach `router.refresh()` schlägt einen stale Canvas-`panelData`-
 * Snapshot — sonst bleiben erledigte Aufgaben im Tasks-Widget sichtbar.
 */
export function resolvePanelWidgetData(
  panelId: string,
  ctx: DashboardPanelContext,
  panelData?: PanelData,
): PanelData | null {
  return buildPanelData(panelId, ctx) ?? panelData ?? null;
}
