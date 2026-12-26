import { describe, expect, it } from "vitest";
import {
  buildEvents,
  buildResources,
  formatEstimatedHours,
  mergeAdjacentCalendarEntries,
  paramFromViewType,
  PLANNING_VIEW_PARAMS,
  sumEventEstimatedHours,
  viewTypeFromParam,
} from "./planning-scheduler-adapters";
import type {
  CalendarEntry,
  CalendarPerson,
  ProjectRow,
  SystemTypeCatalogRow,
} from "./planning-scheduler-types";

function person(row_id: string, display_name: string | null): CalendarPerson {
  return {
    kind: "EMPLOYEE",
    row_id,
    display_name,
    department_name: null,
    company_name: null,
    job_title: null,
    is_member: true,
    member_role: null,
    comment: null,
  };
}

function entry(partial: Partial<CalendarEntry> & Pick<CalendarEntry, "id" | "start_date" | "end_date" | "employee_id">): CalendarEntry {
  return {
    project_id: null,
    type_kind: null,
    system_type_id: null,
    custom_type_id: null,
    note: null,
    ...partial,
  };
}

function sysType(id: string, partial: Partial<SystemTypeCatalogRow>): SystemTypeCatalogRow {
  return {
    system_type_id: id,
    code: "VACATION",
    label: "Urlaub",
    allows_project: false,
    sort_order: 0,
    is_enabled: true,
    is_favorite: false,
    ...partial,
  };
}

describe("buildResources", () => {
  it("deduplicates by row_id and falls back to id for name", () => {
    const res = buildResources([person("a", "Anna"), person("a", "Duplicate"), person("b", null)]);
    expect(res).toEqual([
      { id: "a", name: "Anna" },
      { id: "b", name: "b" },
    ]);
  });
});

describe("mergeAdjacentCalendarEntries", () => {
  it("merges consecutive same-type day rows into one range", () => {
    const merged = mergeAdjacentCalendarEntries([
      entry({ id: "d1", employee_id: "e1", start_date: "2026-03-01", end_date: "2026-03-01", system_type_id: "st1" }),
      entry({ id: "d2", employee_id: "e1", start_date: "2026-03-02", end_date: "2026-03-02", system_type_id: "st1" }),
      entry({ id: "d3", employee_id: "e1", start_date: "2026-03-03", end_date: "2026-03-03", system_type_id: "st1" }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ start_date: "2026-03-01", end_date: "2026-03-03", id: "d1" });
  });

  it("merges consecutive same-project rows even when note differs (Baustelle)", () => {
    const merged = mergeAdjacentCalendarEntries([
      entry({
        id: "p1",
        employee_id: "e1",
        start_date: "2026-03-01",
        end_date: "2026-03-01",
        system_type_id: "st1",
        project_id: "proj-a",
        note: "A",
      }),
      entry({
        id: "p2",
        employee_id: "e1",
        start_date: "2026-03-02",
        end_date: "2026-03-02",
        system_type_id: "st1",
        project_id: "proj-a",
        note: "B",
      }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].end_date).toBe("2026-03-02");
  });

  it("does not merge same-project rows with different work lines", () => {
    const merged = mergeAdjacentCalendarEntries([
      entry({
        id: "p1",
        employee_id: "e1",
        start_date: "2026-03-01",
        end_date: "2026-03-01",
        system_type_id: "st1",
        project_id: "proj-a",
        project_work_line_id: "line-a",
      }),
      entry({
        id: "p2",
        employee_id: "e1",
        start_date: "2026-03-02",
        end_date: "2026-03-02",
        system_type_id: "st1",
        project_id: "proj-a",
        project_work_line_id: "line-b",
      }),
    ]);
    expect(merged).toHaveLength(2);
  });

  it("does not merge when a day gap exists", () => {
    const merged = mergeAdjacentCalendarEntries([
      entry({ id: "d1", employee_id: "e1", start_date: "2026-03-01", end_date: "2026-03-01", system_type_id: "st1" }),
      entry({ id: "d2", employee_id: "e1", start_date: "2026-03-03", end_date: "2026-03-03", system_type_id: "st1" }),
    ]);
    expect(merged).toHaveLength(2);
  });

  it("keeps overlapping parallel entries separate (Baustelle + Schulung am selben Tag)", () => {
    const merged = mergeAdjacentCalendarEntries([
      entry({
        id: "site",
        employee_id: "e1",
        start_date: "2026-03-01",
        end_date: "2026-03-05",
        system_type_id: "st1",
        project_id: "proj-a",
      }),
      entry({
        id: "training",
        employee_id: "e1",
        start_date: "2026-03-03",
        end_date: "2026-03-03",
        system_type_id: "st2",
        project_id: null,
      }),
    ]);
    expect(merged).toHaveLength(2);
    expect(merged.find((m) => m.id === "site")?.end_date).toBe("2026-03-05");
    expect(merged.find((m) => m.id === "training")?.start_date).toBe("2026-03-03");
  });

  it("does not absorb an overlapping same-project entry into the spanning block", () => {
    const merged = mergeAdjacentCalendarEntries([
      entry({
        id: "span",
        employee_id: "e1",
        start_date: "2026-03-01",
        end_date: "2026-03-05",
        system_type_id: "st1",
        project_id: "proj-a",
      }),
      entry({
        id: "extra",
        employee_id: "e1",
        start_date: "2026-03-03",
        end_date: "2026-03-03",
        system_type_id: "st1",
        project_id: "proj-a",
      }),
    ]);
    expect(merged).toHaveLength(2);
  });
});

describe("buildEvents", () => {
  const systemTypes = new Map<string, SystemTypeCatalogRow>([
    ["st1", sysType("st1", { code: "VACATION", label: "Urlaub", color_hex: "#ff0000" })],
    ["st2", sysType("st2", { code: "SICK", label: "Krank", color_hex: null })],
  ]);
  const projects = new Map<string, ProjectRow>([["p1", { id: "p1", code: "PRJ-1", name: "Projekt 1" }]]);

  it("maps range to start/end timestamps and applies admin color + contrast text", () => {
    const events = buildEvents(
      [entry({ id: "e1", start_date: "2026-03-01", end_date: "2026-03-05", employee_id: "emp1", system_type_id: "st1" })],
      systemTypes,
      projects
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: "e1",
      resourceId: "emp1",
      start: "2026-03-01 00:00:00",
      end: "2026-03-05 23:59:59",
      title: "Urlaub",
      bgColor: "#ff0000",
      textColor: "#FFFFFF",
      startDate: "2026-03-01",
      endDate: "2026-03-05",
    });
  });

  it("uses code fallback palette when admin color missing", () => {
    const events = buildEvents(
      [entry({ id: "e2", start_date: "2026-03-02", end_date: "2026-03-02", employee_id: "emp1", system_type_id: "st2" })],
      systemTypes,
      projects
    );
    expect(events[0].bgColor).toBe("#FCA5A5");
    expect(events[0].textColor).toBe("#111827");
  });

  it("merges legacy day rows before building one spanning event", () => {
    const events = buildEvents(
      [
        entry({ id: "a", start_date: "2026-03-01", end_date: "2026-03-01", employee_id: "emp1", system_type_id: "st1" }),
        entry({ id: "b", start_date: "2026-03-02", end_date: "2026-03-02", employee_id: "emp1", system_type_id: "st1" }),
      ],
      systemTypes,
      projects
    );
    expect(events).toHaveLength(1);
    expect(events[0].startDate).toBe("2026-03-01");
    expect(events[0].endDate).toBe("2026-03-02");
  });

  it("skips entries without an employee and sorts ascending by start", () => {
    const events = buildEvents(
      [
        entry({ id: "late", start_date: "2026-03-10", end_date: "2026-03-10", employee_id: "emp1" }),
        entry({ id: "noemp", start_date: "2026-03-01", end_date: "2026-03-01", employee_id: null }),
        entry({ id: "early", start_date: "2026-03-01", end_date: "2026-03-01", employee_id: "emp1" }),
      ],
      systemTypes,
      projects
    );
    expect(events.map((e) => e.id)).toEqual(["early", "late"]);
  });
});

describe("estimated hours", () => {
  const systemTypes = new Map<string, SystemTypeCatalogRow>([
    ["st1", sysType("st1", { code: "SITE", label: "Baustelle", default_hours: 8 })],
    ["st2", sysType("st2", { code: "TRAINING", label: "Schulung", default_hours: null })],
  ]);
  const projects = new Map<string, ProjectRow>();

  it("resolves estimatedHours from planned_hours, else type default", () => {
    const events = buildEvents(
      [
        entry({ id: "a", start_date: "2026-03-01", end_date: "2026-03-01", employee_id: "e1", system_type_id: "st1", planned_hours: 6 }),
        entry({ id: "b", start_date: "2026-03-02", end_date: "2026-03-02", employee_id: "e1", system_type_id: "st1" }),
        entry({ id: "c", start_date: "2026-03-03", end_date: "2026-03-03", employee_id: "e1", system_type_id: "st2" }),
      ],
      systemTypes,
      projects
    );
    const byId = new Map(events.map((e) => [e.id, e]));
    expect(byId.get("a")?.estimatedHours).toBe(6);
    expect(byId.get("b")?.estimatedHours).toBe(8);
    expect(byId.get("c")?.estimatedHours).toBeNull();
  });

  it("sums estimated hours across events and ignores null", () => {
    expect(sumEventEstimatedHours([{ estimatedHours: 6 }, { estimatedHours: 2 }, { estimatedHours: null }])).toBe(8);
    expect(sumEventEstimatedHours([])).toBe(0);
  });

  it("formats hours without trailing zeros, locale-aware separator, empty for <= 0", () => {
    expect(formatEstimatedHours(8)).toBe("8 h");
    expect(formatEstimatedHours(7.5)).toBe("7,5 h");
    expect(formatEstimatedHours(7.5, ".")).toBe("7.5 h");
    expect(formatEstimatedHours(0)).toBe("");
  });
});

describe("view param round-trip", () => {
  it("maps params to view types and back", () => {
    for (const param of ["day", "week", "month", "quarter", "year"]) {
      expect(paramFromViewType(viewTypeFromParam(param))).toBe(param);
    }
  });
  it("defaults unknown params to week", () => {
    expect(paramFromViewType(viewTypeFromParam("bogus"))).toBe("week");
    expect(paramFromViewType(viewTypeFromParam(null))).toBe("week");
  });

  it("lists the compact view-select options in order", () => {
    expect(PLANNING_VIEW_PARAMS).toEqual(["day", "week", "month", "quarter", "year"]);
  });
});
