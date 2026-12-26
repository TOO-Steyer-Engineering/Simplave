import { describe, expect, it } from "vitest";
import { groupTasksForCalendar, monthGridDates } from "@/lib/tasks/tasks-calendar";
import type { TenantTask } from "@/lib/tasks/tenant-tasks-types";

function task(over: Partial<TenantTask> & Pick<TenantTask, "id" | "dueDate">): TenantTask {
  return {
    title: over.id,
    description: null,
    status: "open",
    priority: "normal",
    startDate: null,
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

describe("groupTasksForCalendar", () => {
  it("legt fällige ins Datum und ohne Datum unter das Raster", () => {
    const { byDate, withoutDueDate } = groupTasksForCalendar(
      [
        task({ id: "a", dueDate: "2026-09-10" }),
        task({ id: "b", dueDate: null }),
        task({ id: "c", dueDate: "2026-08-01" }),
      ],
      { year: 2026, month: 8 },
    );
    expect(byDate.get("2026-09-10")?.map((t) => t.id)).toEqual(["a"]);
    expect(withoutDueDate.map((t) => t.id)).toEqual(["b"]);
    expect(byDate.get("2026-08-01")).toBeUndefined();
  });
});

describe("monthGridDates", () => {
  it("beginnt die erste Woche mit Montag", () => {
    const weeks = monthGridDates({ year: 2026, month: 8 });
    expect(weeks[0]![0]).toBe("2026-08-31");
    expect(weeks[0]![1]).toBe("2026-09-01");
  });
});
