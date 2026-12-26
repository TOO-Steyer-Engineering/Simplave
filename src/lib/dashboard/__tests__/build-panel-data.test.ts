import { describe, expect, it } from "vitest";
import {
  buildPanelData,
  resolvePanelWidgetData,
  type DashboardPanelContext,
  type PanelData,
} from "@/lib/dashboard/panel-types";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

const ctx: DashboardPanelContext = {
  currentUserId: "u1",
  employeeId: "emp-1",
  assigneeOptions: [],
  canAssignToOthers: true,
  actionItems: [],
  tasks: [],
};

function task(id: string): TenantTask {
  return {
    id,
    title: id,
    description: null,
    status: "open",
    priority: "normal",
    startDate: null,
    dueDate: null,
    createdBy: "u1",
    assigneeUserId: "u1",
    completedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    linkedEntityType: null,
    linkedEntityId: null,
    linkedEntityLabel: null,
    tags: [],
  };
}

describe("buildPanelData interactive panels", () => {
  it("returns a punchClock payload", () => {
    expect(buildPanelData("panel.punchClock", ctx)).toEqual({ kind: "punchClock" });
  });

  it("returns a leaveRequest payload", () => {
    expect(buildPanelData("panel.leaveRequest", ctx)).toEqual({ kind: "leaveRequest" });
  });

  it("returns null for an unknown panel", () => {
    expect(buildPanelData("panel.unknown", ctx)).toBeNull();
  });
});

describe("resolvePanelWidgetData", () => {
  it("prefers live panelContext tasks over a stale panelData snapshot after refresh", () => {
    const stale: PanelData = { kind: "tasks", tasks: [task("done-already"), task("still-open")] };
    const liveCtx: DashboardPanelContext = { ...ctx, tasks: [task("still-open")] };

    expect(resolvePanelWidgetData("panel.tasks", liveCtx, stale)).toEqual({
      kind: "tasks",
      tasks: [task("still-open")],
    });
  });

  it("falls back to panelData when the panel id is unknown", () => {
    const stale: PanelData = { kind: "agenda" };
    expect(resolvePanelWidgetData("panel.unknown", ctx, stale)).toEqual(stale);
  });
});
