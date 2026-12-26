import { describe, expect, it } from "vitest";
import {
  groupTasksByStatus,
  KANBAN_ARCHIVE_COLUMN_LIMIT,
  summarizeTasksForKanban,
} from "../tasks-kanban";
import { TENANT_TASK_STATUS_SEED } from "../tenant-task-status-catalog";
import { TENANT_TASK_STATUSES, type TenantTask } from "../tenant-tasks-types";

const SEED = [...TENANT_TASK_STATUS_SEED];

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
    ...overrides,
  };
}

function column(tasks: TenantTask[], status: string) {
  const found = groupTasksByStatus(tasks, SEED).find((c) => c.status === status);
  if (!found) throw new Error(`Spalte ${status} fehlt`);
  return found;
}

describe("groupTasksByStatus", () => {
  it("liefert alle sieben Spalten in fester Reihenfolge, auch ohne Aufgaben", () => {
    const columns = groupTasksByStatus([], SEED);

    expect(columns.map((c) => c.status)).toEqual([...TENANT_TASK_STATUSES]);
    expect(columns.every((c) => c.tasks.length === 0 && c.totalCount === 0)).toBe(true);
  });

  it("folgt dem Katalog, nicht einer festen 7", () => {
    const extra = [
      ...SEED.filter((s) => s.statusKey !== "deferred"),
      { statusKey: "review", label: "Review", sortOrder: 55, kind: "active" as const },
    ];
    const columns = groupTasksByStatus(
      [task({ id: "r", status: "review" }), task({ id: "o", status: "open" })],
      extra,
    );
    expect(columns.map((c) => c.status)).toEqual(extra.map((s) => s.statusKey));
    expect(columns.find((c) => c.status === "review")?.tasks.map((t) => t.id)).toEqual(["r"]);
    expect(columns.find((c) => c.status === "deferred")).toBeUndefined();
  });

  it("verteilt Aufgaben auf die Spalte ihres Status", () => {
    const tasks = [
      task({ id: "a", status: "open" }),
      task({ id: "b", status: "question" }),
      task({ id: "c", status: "question" }),
    ];

    expect(column(tasks, "open").tasks.map((t) => t.id)).toEqual(["a"]);
    expect(column(tasks, "question").tasks.map((t) => t.id)).toEqual(["b", "c"]);
    expect(column(tasks, "waiting").tasks).toEqual([]);
  });

  it("sortiert aktive Spalten nach Fälligkeit, Aufgaben ohne Datum zuletzt", () => {
    const tasks = [
      task({ id: "ohne", status: "in_progress", dueDate: null }),
      task({ id: "spaet", status: "in_progress", dueDate: "2026-08-30" }),
      task({ id: "frueh", status: "in_progress", dueDate: "2026-08-01" }),
    ];

    expect(column(tasks, "in_progress").tasks.map((t) => t.id)).toEqual([
      "frueh",
      "spaet",
      "ohne",
    ]);
  });

  it("sortiert bei gleicher Fälligkeit die zuletzt geänderte Aufgabe nach oben", () => {
    const tasks = [
      task({ id: "alt", status: "open", dueDate: "2026-08-01", updatedAt: "2026-07-01T00:00:00.000Z" }),
      task({ id: "neu", status: "open", dueDate: "2026-08-01", updatedAt: "2026-07-20T00:00:00.000Z" }),
    ];

    expect(column(tasks, "open").tasks.map((t) => t.id)).toEqual(["neu", "alt"]);
  });

  it("kürzt Erledigt auf das Limit und meldet den Rest über hiddenCount", () => {
    const tasks = Array.from({ length: KANBAN_ARCHIVE_COLUMN_LIMIT + 5 }, (_, i) =>
      task({
        id: `done-${i}`,
        status: "done",
        updatedAt: `2026-07-${String(i + 1).padStart(2, "0")}T00:00:00.000Z`,
      }),
    );

    const done = column(tasks, "done");
    expect(done.tasks).toHaveLength(KANBAN_ARCHIVE_COLUMN_LIMIT);
    expect(done.totalCount).toBe(KANBAN_ARCHIVE_COLUMN_LIMIT + 5);
    expect(done.hiddenCount).toBe(5);
    // Zuletzt geänderte zuerst — die ältesten fallen weg.
    expect(done.tasks[0].id).toBe(`done-${KANBAN_ARCHIVE_COLUMN_LIMIT + 4}`);
  });

  it("kürzt Storniert ebenso", () => {
    const tasks = Array.from({ length: KANBAN_ARCHIVE_COLUMN_LIMIT + 1 }, (_, i) =>
      task({ id: `c-${i}`, status: "cancelled" }),
    );

    expect(column(tasks, "cancelled").hiddenCount).toBe(1);
  });

  it("kürzt aktive Spalten nicht", () => {
    const tasks = Array.from({ length: KANBAN_ARCHIVE_COLUMN_LIMIT + 7 }, (_, i) =>
      task({ id: `w-${i}`, status: "waiting" }),
    );

    const waiting = column(tasks, "waiting");
    expect(waiting.tasks).toHaveLength(KANBAN_ARCHIVE_COLUMN_LIMIT + 7);
    expect(waiting.hiddenCount).toBe(0);
  });

  it("ignoriert unbekannte Status, statt eine Geisterspalte zu erzeugen", () => {
    const tasks = [
      task({ id: "a", status: "open" }),
      task({ id: "x", status: "archived" as TenantTask["status"] }),
    ];

    const columns = groupTasksByStatus(tasks, SEED);
    expect(columns).toHaveLength(TENANT_TASK_STATUSES.length);
    expect(columns.reduce((sum, c) => sum + c.totalCount, 0)).toBe(1);
  });
});

describe("summarizeTasksForKanban", () => {
  const TODAY = "2026-07-26";

  it("zählt alle nicht abgeschlossenen Aufgaben als offen", () => {
    const summary = summarizeTasksForKanban(
      [
        task({ id: "a", status: "open" }),
        task({ id: "b", status: "in_progress" }),
        task({ id: "c", status: "deferred" }),
        task({ id: "d", status: "done" }),
        task({ id: "e", status: "cancelled" }),
      ],
      TODAY,
      SEED,
    );

    expect(summary.open).toBe(3);
  });

  it("zählt überfällig nur bei offenen Aufgaben mit Datum vor heute", () => {
    const summary = summarizeTasksForKanban(
      [
        task({ id: "gestern", status: "open", dueDate: "2026-07-25" }),
        task({ id: "heute", status: "open", dueDate: TODAY }),
        task({ id: "morgen", status: "open", dueDate: "2026-07-27" }),
        task({ id: "ohne", status: "open", dueDate: null }),
        // Erledigt, aber längst fällig — darf nicht als überfällig zählen.
        task({ id: "erledigt", status: "done", dueDate: "2026-01-01" }),
      ],
      TODAY,
      SEED,
    );

    expect(summary.overdue).toBe(1);
  });

  it("zählt Rückfrage und Wartet auf Antwort als wartend", () => {
    const summary = summarizeTasksForKanban(
      [
        task({ id: "a", status: "question" }),
        task({ id: "b", status: "waiting" }),
        task({ id: "c", status: "deferred" }),
        task({ id: "d", status: "open" }),
      ],
      TODAY,
      SEED,
    );

    expect(summary.blocked).toBe(2);
    expect(summary.open).toBe(4);
  });

  it("zählt blocked nicht für question, wenn der Key nicht im Katalog ist", () => {
    const ohneQuestion = SEED.filter((s) => s.statusKey !== "question");
    const summary = summarizeTasksForKanban(
      [task({ id: "a", status: "question" }), task({ id: "b", status: "waiting" })],
      TODAY,
      ohneQuestion,
    );

    expect(summary.blocked).toBe(1);
  });

  it("liefert Nullen für eine leere Liste", () => {
    expect(summarizeTasksForKanban([], TODAY, SEED)).toEqual({ open: 0, overdue: 0, blocked: 0 });
  });
});
