import { describe, expect, it } from "vitest";
import { TENANT_TASK_STATUS_SEED } from "@/lib/tasks/tenant-task-status-catalog";
import { taskTimelineRows } from "@/lib/tasks/tasks-timeline";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";
import { projectDetailGanttWindow } from "@/lib/projects/project-detail-gantt";

const CATALOG = [...TENANT_TASK_STATUS_SEED];
const TODAY = Date.parse("2026-08-15T00:00:00.000Z");

function task(overrides: Partial<TenantTask> & { id: string }): TenantTask {
  return {
    title: `Aufgabe ${overrides.id}`,
    description: null,
    status: "open",
    priority: "normal",
    startDate: null,
    dueDate: null,
    createdBy: "user-1",
    assigneeUserId: null,
    completedAt: null,
    createdAt: "2026-07-01T00:00:00.000Z",
    updatedAt: "2026-07-01T00:00:00.000Z",
    linkedEntityType: null,
    linkedEntityId: null,
    linkedEntityLabel: null,
    tags: [],
    ...overrides,
  };
}

describe("projectDetailGanttWindow", () => {
  it("nimmt Meilenstein-Faelligkeiten in die Achse auf", () => {
    const project = {
      plannedStart: "2026-07-01",
      plannedEnd: "2026-07-31",
      actualStart: null,
      actualEnd: null,
    };
    const axis = projectDetailGanttWindow(
      project,
      [{ dueDate: "2026-10-05" }],
      [],
      TODAY,
    );

    expect(axis?.months.map((m) => m.key)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
  });

  it("spannt auch nur ueber Meilensteine und heute", () => {
    const leer = {
      plannedStart: null,
      plannedEnd: null,
      actualStart: null,
      actualEnd: null,
    };
    const axis = projectDetailGanttWindow(
      leer,
      [{ dueDate: "2026-09-20" }],
      [],
      TODAY,
    );

    expect(axis?.months.map((m) => m.key)).toEqual(["2026-08", "2026-09"]);
  });

  it("vereint Projekt, Meilensteine und Aufgaben", () => {
    const project = {
      plannedStart: "2026-06-01",
      plannedEnd: "2026-06-30",
      actualStart: null,
      actualEnd: null,
    };
    const rows = taskTimelineRows(
      [task({ id: "a", dueDate: "2026-11-10" })],
      CATALOG,
    );
    const axis = projectDetailGanttWindow(
      project,
      [{ dueDate: "2026-08-01" }],
      rows,
      TODAY,
    );

    expect(axis?.months.at(0)?.key).toBe("2026-06");
    expect(axis?.months.at(-1)?.key).toBe("2026-11");
  });

  it("liefert null ohne jedes Datum", () => {
    const leer = {
      plannedStart: null,
      plannedEnd: null,
      actualStart: null,
      actualEnd: null,
    };
    expect(projectDetailGanttWindow(leer, [], [], TODAY)).toBeNull();
  });
});
