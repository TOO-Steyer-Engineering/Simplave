import { describe, expect, it } from "vitest";
import { TENANT_TASK_STATUS_SEED } from "../tenant-task-status-catalog";
import { taskTimelineRow, taskTimelineRows, taskTimelineWindow } from "../tasks-timeline";
import type { TenantTask } from "../tenant-tasks-types";

const CATALOG = [...TENANT_TASK_STATUS_SEED];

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

const PROJECT = {
  plannedStart: "2026-07-01",
  plannedEnd: "2026-09-30",
  actualStart: null,
  actualEnd: null,
};

describe("taskTimelineRow", () => {
  it("ignoriert Aufgaben ohne Faelligkeit", () => {
    expect(taskTimelineRow(task({ id: "a", dueDate: null }), CATALOG)).toBeNull();
  });

  it("spannt von Beginn bis Faelligkeit", () => {
    const row = taskTimelineRow(
      task({ id: "a", startDate: "2026-08-01", dueDate: "2026-08-20" }),
      CATALOG,
    );
    expect(row).toMatchObject({ plannedStart: "2026-08-01", plannedEnd: "2026-08-20" });
  });

  it("faellt ohne Beginn auf einen Ein-Tages-Balken zurueck", () => {
    const row = taskTimelineRow(task({ id: "a", dueDate: "2026-08-20" }), CATALOG);
    expect(row).toMatchObject({ plannedStart: "2026-08-20", plannedEnd: "2026-08-20" });
  });

  it("ignoriert einen Beginn nach der Faelligkeit", () => {
    const row = taskTimelineRow(
      task({ id: "a", startDate: "2026-09-01", dueDate: "2026-08-20" }),
      CATALOG,
    );
    expect(row?.plannedStart).toBe("2026-08-20");
  });

  it("setzt das Ist-Ende nur bei abgeschlossenen Aufgaben", () => {
    const offen = taskTimelineRow(
      task({ id: "a", dueDate: "2026-08-20", status: "waiting", completedAt: "2026-08-25T09:00:00.000Z" }),
      CATALOG,
    );
    const erledigt = taskTimelineRow(
      task({ id: "b", dueDate: "2026-08-20", status: "done", completedAt: "2026-08-25T09:00:00.000Z" }),
      CATALOG,
    );

    // Offen: die Timeline-Logik zeichnet den Verzug selbst bis heute.
    expect(offen?.actualEnd).toBeNull();
    expect(erledigt?.actualEnd).toBe("2026-08-25");
  });

  it("nutzt den Katalog fuer aktiv vs. abgeschlossen", () => {
    const customCatalog = [
      { statusKey: "review", label: "Review", sortOrder: 10, kind: "active" as const },
      { statusKey: "shipped", label: "Versendet", sortOrder: 20, kind: "done" as const },
    ];
    const active = taskTimelineRow(
      task({ id: "a", dueDate: "2026-08-20", status: "review", completedAt: "2026-08-25T09:00:00.000Z" }),
      customCatalog,
    );
    const done = taskTimelineRow(
      task({ id: "b", dueDate: "2026-08-20", status: "shipped", completedAt: "2026-08-25T09:00:00.000Z" }),
      customCatalog,
    );

    expect(active?.actualEnd).toBeNull();
    expect(done?.actualEnd).toBe("2026-08-25");
  });
});

describe("taskTimelineRows", () => {
  it("sortiert nach Balkenanfang, dann nach Ende", () => {
    const rows = taskTimelineRows(
      [
        task({ id: "spaet", dueDate: "2026-09-01" }),
        task({ id: "frueh-lang", startDate: "2026-08-01", dueDate: "2026-08-30" }),
        task({ id: "frueh-kurz", startDate: "2026-08-01", dueDate: "2026-08-05" }),
        task({ id: "ohne", dueDate: null }),
      ],
      CATALOG,
    );

    expect(rows.map((r) => r.task.id)).toEqual(["frueh-kurz", "frueh-lang", "spaet"]);
  });
});

describe("taskTimelineWindow", () => {
  const TODAY = Date.parse("2026-08-15T00:00:00.000Z");

  it("umspannt Projekt und Aufgaben monatsbuendig", () => {
    const rows = taskTimelineRows([task({ id: "a", dueDate: "2026-10-15" })], CATALOG);
    const axis = taskTimelineWindow(PROJECT, rows, TODAY);

    expect(axis).not.toBeNull();
    // Projektbeginn Juli, spaeteste Aufgabe Oktober — vier Monatsspalten.
    expect(axis?.months.map((m) => m.key)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10"]);
  });

  it("nimmt heute mit auf, damit der Heute-Marker Platz hat", () => {
    const past = { plannedStart: "2026-01-01", plannedEnd: "2026-01-31", actualStart: null, actualEnd: null };
    const axis = taskTimelineWindow(past, [], TODAY);

    expect(axis?.months.at(0)?.key).toBe("2026-01");
    expect(axis?.months.at(-1)?.key).toBe("2026-08");
  });

  it("liefert null ohne jedes Datum — dann gibt es nichts zu zeichnen", () => {
    const leer = { plannedStart: null, plannedEnd: null, actualStart: null, actualEnd: null };
    expect(taskTimelineWindow(leer, [], TODAY)).toBeNull();
  });

  it("spannt auch ohne Projekttermine ueber die Aufgaben", () => {
    const leer = { plannedStart: null, plannedEnd: null, actualStart: null, actualEnd: null };
    const rows = taskTimelineRows([task({ id: "a", dueDate: "2026-09-10" })], CATALOG);
    const axis = taskTimelineWindow(leer, rows, TODAY);

    expect(axis?.months.map((m) => m.key)).toEqual(["2026-08", "2026-09"]);
  });

  it("die letzte Monatsspalte schliesst bei 100 Prozent ab", () => {
    const axis = taskTimelineWindow(PROJECT, [], TODAY);
    const last = axis!.months.at(-1)!;
    expect(last.leftPct + last.widthPct).toBeCloseTo(100, 5);
  });
});
