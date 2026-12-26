import { describe, expect, it } from "vitest";
import { INTERNAL_CUSTOMER_ID, type SegmentForTimesheet } from "@/lib/self-service/timesheet-types";
import {
  collectTimesheetExportBlockers,
  filterGroupsByCustomer,
  groupSegmentsByDayCustomerProject,
  hasClosedExportLines,
} from "@/lib/self-service/timesheet-grouping";

function seg(over: Partial<SegmentForTimesheet> & Pick<SegmentForTimesheet, "id">): SegmentForTimesheet {
  return {
    workDate: "2026-08-10",
    startedAt: "2026-08-10T07:00:00.000Z",
    endedAt: "2026-08-10T16:00:00.000Z",
    segmentType: "PROJECT",
    projectId: "p1",
    projectName: "MMA",
    customerId: "c1",
    customerName: "Kunde A",
    note: null,
    origin: "punch",
    sessionId: "s1",
    workLineId: null,
    workLineTitle: null,
    ...over,
  };
}

describe("groupSegmentsByDayCustomerProject", () => {
  it("zeigt einen manuellen Eintrag mit Pause in der Mitte als eine Zeile", () => {
    const session = {
      origin: "manual" as const,
      sessionId: "m1",
      sessionStartedAt: "2026-08-10T07:00:00.000Z",
      sessionEndedAt: "2026-08-10T16:00:00.000Z",
    };
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "a", ...session, endedAt: "2026-08-10T12:00:00.000Z" }),
      seg({
        id: "b",
        ...session,
        segmentType: "BREAK",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        startedAt: "2026-08-10T12:00:00.000Z",
        endedAt: "2026-08-10T12:30:00.000Z",
      }),
      seg({ id: "c", ...session, startedAt: "2026-08-10T12:30:00.000Z" }),
    ]);
    const lines = groups[0]?.customers[0]?.projects[0]?.lines ?? [];
    expect(lines).toHaveLength(1);
    expect(lines[0]?.startedAt).toBe("2026-08-10T07:00:00.000Z");
    expect(lines[0]?.endedAt).toBe("2026-08-10T16:00:00.000Z");
    expect(lines[0]?.breakMinutes).toBe(30);
    expect(lines[0]?.netHours).toBe(8.5);
  });

  it("gruppiert Tag → Kunde → Projekt und hängt Pause an die Session", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "w1" }),
      seg({
        id: "b1",
        segmentType: "BREAK",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        startedAt: "2026-08-10T11:00:00.000Z",
        endedAt: "2026-08-10T11:45:00.000Z",
      }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.workDate).toBe("2026-08-10");
    expect(groups[0]?.customers[0]?.customerId).toBe("c1");
    expect(groups[0]?.customers[0]?.projects[0]?.lines).toHaveLength(1);
    expect(groups[0]?.customers[0]?.projects[0]?.lines[0]?.breakMinutes).toBe(45);
    expect(groups[0]?.customers[0]?.projects[0]?.lines[0]?.running).toBe(false);
  });

  it("Manual: ein Work-Segment, Stunden = Segmentdauer, Anzeige = Session von–bis", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({
        id: "w1",
        origin: "manual",
        startedAt: "2026-08-10T08:00:00.000Z",
        endedAt: "2026-08-10T16:15:00.000Z",
        sessionStartedAt: "2026-08-10T08:00:00.000Z",
        sessionEndedAt: "2026-08-10T17:00:00.000Z",
      }),
      seg({
        id: "b1",
        segmentType: "BREAK",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        origin: "manual",
        startedAt: "2026-08-10T16:15:00.000Z",
        endedAt: "2026-08-10T17:00:00.000Z",
        sessionStartedAt: "2026-08-10T08:00:00.000Z",
        sessionEndedAt: "2026-08-10T17:00:00.000Z",
      }),
    ]);
    const line = groups[0]?.customers[0]?.projects[0]?.lines[0];
    expect(groups[0]?.customers[0]?.projects[0]?.lines).toHaveLength(1);
    expect(line?.netHours).toBe(8.25);
    expect(line?.breakMinutes).toBe(45);
    expect(line?.startedAt).toBe("2026-08-10T08:00:00.000Z");
    expect(line?.endedAt).toBe("2026-08-10T17:00:00.000Z");
  });

  it("Punch: zwei Work-Segmente, Stunden = Segmentdauer, Pause nur auf einer Zeile", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({
        id: "w1",
        startedAt: "2026-08-10T08:00:00.000Z",
        endedAt: "2026-08-10T12:00:00.000Z",
        sessionStartedAt: "2026-08-10T08:00:00.000Z",
        sessionEndedAt: "2026-08-10T17:00:00.000Z",
      }),
      seg({
        id: "b1",
        segmentType: "BREAK",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        startedAt: "2026-08-10T12:00:00.000Z",
        endedAt: "2026-08-10T12:45:00.000Z",
        sessionStartedAt: "2026-08-10T08:00:00.000Z",
        sessionEndedAt: "2026-08-10T17:00:00.000Z",
      }),
      seg({
        id: "w2",
        projectId: "p2",
        projectName: "Nachmittag",
        startedAt: "2026-08-10T12:45:00.000Z",
        endedAt: "2026-08-10T17:00:00.000Z",
        sessionStartedAt: "2026-08-10T08:00:00.000Z",
        sessionEndedAt: "2026-08-10T17:00:00.000Z",
      }),
    ]);
    const lines = groups[0]?.customers[0]?.projects.flatMap((p) => p.lines) ?? [];
    expect(lines).toHaveLength(2);
    const byStart = [...lines].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
    expect(byStart[0]?.startedAt).toBe("2026-08-10T08:00:00.000Z");
    expect(byStart[0]?.endedAt).toBe("2026-08-10T12:00:00.000Z");
    expect(byStart[0]?.netHours).toBe(4);
    expect(byStart[1]?.startedAt).toBe("2026-08-10T12:45:00.000Z");
    expect(byStart[1]?.endedAt).toBe("2026-08-10T17:00:00.000Z");
    expect(byStart[1]?.netHours).toBe(4.25);
    expect(byStart[0]!.netHours + byStart[1]!.netHours).toBe(8.25);
    expect(byStart.map((l) => l.breakMinutes).sort((a, b) => b - a)).toEqual([45, 0]);
    expect(byStart[0]?.breakMinutes).toBe(45);
    expect(byStart[1]?.breakMinutes).toBe(0);
    expect(byStart.some((l) => l.netHours === 6.75)).toBe(false);
  });

  it("legt INTERNAL und PROJECT ohne Kunde unter Intern", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({
        id: "i1",
        segmentType: "INTERNAL",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
      }),
    ]);
    expect(groups[0]?.customers[0]?.customerId).toBe(INTERNAL_CUSTOMER_ID);
    expect(groups[0]?.customers[0]?.isInternal).toBe(true);
  });

  it("markiert offene Segmente als running", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "r1", endedAt: null }),
    ]);
    expect(groups[0]?.customers[0]?.projects[0]?.lines[0]?.running).toBe(true);
  });

  it("trennt gleiche Projekte nach Arbeitsposition", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "w1", workLineId: "l1", workLineTitle: "1. Montage" }),
      seg({
        id: "w2",
        workLineId: "l2",
        workLineTitle: "2. Material",
        startedAt: "2026-08-10T12:00:00.000Z",
        endedAt: "2026-08-10T16:00:00.000Z",
      }),
    ]);
    const projectGroups = groups[0]?.customers[0]?.projects ?? [];
    expect(projectGroups.map((p) => p.projectLabel).sort()).toEqual([
      "MMA · 1. Montage",
      "MMA · 2. Material",
    ]);
  });
});

describe("filterGroupsByCustomer", () => {
  it("leerer Filter lässt alle Kunden", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "a", customerId: "c1", customerName: "A", sessionId: "s1" }),
      seg({ id: "b", customerId: "c2", customerName: "B", projectId: "p2", sessionId: "s2" }),
    ]);
    expect(filterGroupsByCustomer(groups, "")[0]?.customers).toHaveLength(2);
  });

  it("filtert auf einen Kunden", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "a", customerId: "c1", customerName: "A", sessionId: "s1" }),
      seg({ id: "b", customerId: "c2", customerName: "B", projectId: "p2", sessionId: "s2" }),
    ]);
    const filtered = filterGroupsByCustomer(groups, "c1");
    expect(filtered[0]?.customers).toHaveLength(1);
    expect(filtered[0]?.customers[0]?.customerId).toBe("c1");
  });
});

describe("hasClosedExportLines", () => {
  it("ist false bei leerem Monat", () => {
    expect(hasClosedExportLines([], "customer", "c1")).toBe(false);
    expect(hasClosedExportLines([], "month", "")).toBe(false);
  });

  it("ist false wenn nur laufende oder interne Zeiten existieren", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "r1", endedAt: null, sessionId: "s-run" }),
      seg({
        id: "i1",
        segmentType: "INTERNAL",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        sessionId: "s-int",
      }),
    ]);
    expect(hasClosedExportLines(groups, "customer", "c1")).toBe(false);
    expect(hasClosedExportLines(groups, "month", "")).toBe(false);
  });

  it("ist true bei geschlossener Kundenzeit und ignoriert Intern", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "w1" }),
      seg({
        id: "i1",
        segmentType: "INTERNAL",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        sessionId: "s-int",
      }),
    ]);
    expect(hasClosedExportLines(groups, "customer", "c1")).toBe(true);
    expect(hasClosedExportLines(groups, "month", "")).toBe(true);
    expect(hasClosedExportLines(groups, "customer", "c-other")).toBe(false);
  });
});

describe("collectTimesheetExportBlockers", () => {
  it("liefert nichts bei leerem Monat", () => {
    expect(collectTimesheetExportBlockers([], "customer", "c1")).toEqual([]);
  });

  it("sammelt laufende Kundenzeiten und geschlossene Intern-Zeiten", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "r1", endedAt: null, sessionId: "s-run" }),
      seg({
        id: "i1",
        segmentType: "INTERNAL",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        sessionId: "s-int",
      }),
      seg({
        id: "other",
        customerId: "c2",
        customerName: "Kunde B",
        projectId: "p2",
        sessionId: "s-other",
        endedAt: null,
      }),
    ]);
    const blockers = collectTimesheetExportBlockers(groups, "customer", "c1");
    expect(blockers.map((b) => ({ kind: b.kind, id: b.line.id }))).toEqual([
      { kind: "running", id: "r1" },
      { kind: "internal", id: "i1" },
    ]);
    expect(blockers.find((b) => b.kind === "running")?.isInternal).toBe(false);
    expect(blockers.find((b) => b.kind === "internal")?.isInternal).toBe(true);
  });

  it("nimmt im Monatsumfang alle laufenden Zeiten inklusive anderer Kunden", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({ id: "r1", endedAt: null, sessionId: "s-run" }),
      seg({
        id: "other",
        customerId: "c2",
        customerName: "Kunde B",
        projectId: "p2",
        sessionId: "s-other",
        endedAt: null,
      }),
    ]);
    const blockers = collectTimesheetExportBlockers(groups, "month", "");
    expect(blockers.map((b) => b.line.id).sort()).toEqual(["other", "r1"]);
    expect(blockers.every((b) => b.kind === "running")).toBe(true);
  });

  it("klassifiziert laufendes Intern als running, nicht als internal", () => {
    const groups = groupSegmentsByDayCustomerProject([
      seg({
        id: "ri1",
        segmentType: "INTERNAL",
        projectId: null,
        projectName: null,
        customerId: null,
        customerName: null,
        endedAt: null,
        sessionId: "s-ri",
      }),
    ]);
    const blockers = collectTimesheetExportBlockers(groups, "customer", "c1");
    expect(blockers).toHaveLength(1);
    expect(blockers[0]?.kind).toBe("running");
    expect(blockers[0]?.isInternal).toBe(true);
  });
});
