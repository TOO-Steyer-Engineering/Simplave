/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: { count?: number }) =>
    key === "dashboard.tasks.calendarWithoutDue"
      ? `${vars?.count ?? 0} ohne Fälligkeit — nicht im Kalender`
      : key,
}));

import { TasksCalendarView } from "@/components/tasks/TasksCalendarView";

function task(over: Partial<TenantTask> & Pick<TenantTask, "id">): TenantTask {
  return {
    title: over.title ?? over.id,
    description: null,
    status: "open",
    priority: "normal",
    startDate: null,
    dueDate: over.dueDate ?? null,
    createdBy: "u",
    assigneeUserId: null,
    completedAt: null,
    createdAt: "",
    updatedAt: "",
    linkedEntityType: null,
    linkedEntityId: null,
    linkedEntityLabel: null,
    tags: [],
    ...over,
  };
}

describe("TasksCalendarView scroll", () => {
  it("legt Raster und Aufgaben ohne Fälligkeit in denselben vertikalen Scroller", () => {
    render(
      <TasksCalendarView
        tasks={[
          task({ id: "due", title: "Mit Termin", dueDate: "2026-09-10" }),
          task({ id: "open-1", title: "Ohne Termin 1" }),
          task({ id: "open-2", title: "Ohne Termin 2" }),
        ]}
        month={{ year: 2026, month: 8 }}
        onMonthChange={() => {}}
        onOpenTask={() => {}}
      />,
    );

    const heading = screen.getByText("2 ohne Fälligkeit — nicht im Kalender");
    const scroller = heading.closest(".overflow-y-auto");
    expect(scroller).not.toBeNull();
    expect(scroller?.textContent).toContain("Ohne Termin 1");
    expect(scroller?.textContent).toContain("Ohne Termin 2");
    expect(scroller?.textContent).toContain("Mit Termin");
  });
});
