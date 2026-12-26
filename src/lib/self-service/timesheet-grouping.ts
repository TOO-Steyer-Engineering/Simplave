import { netWorkedHours, sessionEndIsoFromWorkLine } from "@/lib/self-service/manual-entry-validation";
import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";
import {
  INTERNAL_CUSTOMER_ID,
  type SegmentForTimesheet,
  type TimesheetCustomerGroup,
  type TimesheetDayGroup,
  type TimesheetLine,
} from "@/lib/self-service/timesheet-types";

function breakMinutesForSession(segments: SegmentForTimesheet[], sessionId: string): number {
  let total = 0;
  for (const segment of segments) {
    if (segment.segmentType !== "BREAK" || segment.sessionId !== sessionId) continue;
    if (segment.endedAt == null) continue;
    const start = Date.parse(segment.startedAt);
    const end = Date.parse(segment.endedAt);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    total += Math.round((end - start) / 60_000);
  }
  return total;
}

function closedWorkSegments(segments: SegmentForTimesheet[], sessionId: string): SegmentForTimesheet[] {
  return segments
    .filter(
      (segment) =>
        segment.segmentType !== "BREAK" &&
        segment.sessionId === sessionId &&
        segment.endedAt != null,
    )
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
}

function resolveCustomer(segment: SegmentForTimesheet): {
  customerId: string;
  customerName: string;
  isInternal: boolean;
} {
  if (segment.segmentType === "INTERNAL" || segment.customerId == null) {
    return { customerId: INTERNAL_CUSTOMER_ID, customerName: "", isInternal: true };
  }
  return {
    customerId: segment.customerId,
    customerName: segment.customerName ?? "",
    isInternal: false,
  };
}

function projectLabel(segment: SegmentForTimesheet): string {
  const base = segment.projectName ?? "";
  if (!segment.workLineTitle) return base;
  return base ? `${base} · ${segment.workLineTitle}` : segment.workLineTitle;
}

function displayTimes(
  segment: SegmentForTimesheet,
  closedCount: number,
  breakMinutes: number,
): { startedAt: string; endedAt: string | null } {
  if (segment.endedAt == null) {
    return { startedAt: segment.startedAt, endedAt: null };
  }
  if (closedCount !== 1) {
    return { startedAt: segment.startedAt, endedAt: segment.endedAt };
  }
  const startedAt = segment.sessionStartedAt ?? segment.startedAt;
  if (segment.sessionEndedAt) {
    return { startedAt, endedAt: segment.sessionEndedAt };
  }
  // Manual RPC shortens the work segment by the pause; reconstruct session end.
  return {
    startedAt,
    endedAt: sessionEndIsoFromWorkLine(segment.endedAt, breakMinutes),
  };
}

/**
 * Manueller Eintrag mit Pause in der Mitte = zwei Arbeitsabschnitte derselben Sitzung (gleiches
 * Projekt). Für die Anzeige wieder eine Zeile: Sitzungsbeginn bis -ende, Netto = Summe.
 */
function mergedManualSession(
  segments: SegmentForTimesheet[],
  sessionId: string,
): { netHours: number; startedAt: string; endedAt: string } | null {
  const closed = closedWorkSegments(segments, sessionId);
  if (closed.length < 2) return null;
  const first = closed[0];
  if (first.origin !== "manual" || !first.sessionStartedAt || !first.sessionEndedAt) return null;
  if (closed.some((c) => c.projectId !== first.projectId || c.workLineId !== first.workLineId)) return null;
  const ms = closed.reduce((sum, c) => sum + (Date.parse(c.endedAt!) - Date.parse(c.startedAt)), 0);
  return {
    netHours: Math.round((ms / 3_600_000) * 100) / 100,
    startedAt: first.sessionStartedAt,
    endedAt: first.sessionEndedAt,
  };
}

function toTimesheetLine(
  segment: SegmentForTimesheet,
  breakMinutes: number,
  closedCount: number,
  merged: { netHours: number; startedAt: string; endedAt: string } | null = null,
): TimesheetLine {
  const running = segment.endedAt == null;
  const display = merged
    ? { startedAt: merged.startedAt, endedAt: merged.endedAt }
    : displayTimes(segment, closedCount, breakMinutes);
  let netHours = 0;
  if (merged) {
    netHours = merged.netHours;
  } else if (!running && segment.endedAt != null) {
    netHours = netWorkedHours(new Date(segment.startedAt), new Date(segment.endedAt), 0);
  }
  return {
    id: segment.id,
    sessionId: segment.sessionId,
    origin: segment.origin,
    startedAt: display.startedAt,
    endedAt: display.endedAt,
    running,
    breakMinutes,
    netHours,
    note: segment.note,
    projectId: segment.projectId,
    projectLabel: projectLabel(segment),
    workLineId: segment.workLineId,
  };
}

export function groupSegmentsByDayCustomerProject(segments: SegmentForTimesheet[]): TimesheetDayGroup[] {
  const workSegments = segments.filter((s) => s.segmentType !== "BREAK");
  const dayMap = new Map<string, Map<string, TimesheetCustomerGroup>>();
  const firstClosedIdBySession = new Map<string, string>();
  const closedCountBySession = new Map<string, number>();
  const sessionIds = new Set(workSegments.map((s) => s.sessionId));
  const mergedBySession = new Map<string, ReturnType<typeof mergedManualSession>>();

  for (const sessionId of sessionIds) {
    const closed = closedWorkSegments(segments, sessionId);
    closedCountBySession.set(sessionId, closed.length);
    if (closed[0]) firstClosedIdBySession.set(sessionId, closed[0].id);
    const merged = mergedManualSession(segments, sessionId);
    if (merged) mergedBySession.set(sessionId, merged);
  }

  for (const segment of workSegments) {
    const merged = mergedBySession.get(segment.sessionId) ?? null;
    // Zweiter Abschnitt nach der Pause steckt schon in der Zeile des ersten.
    if (merged && segment.id !== firstClosedIdBySession.get(segment.sessionId)) continue;
    const { customerId, customerName, isInternal } = resolveCustomer(segment);
    const sessionBreak = breakMinutesForSession(segments, segment.sessionId);
    const firstClosedId = firstClosedIdBySession.get(segment.sessionId);
    const breakMinutes =
      segment.endedAt != null && segment.id === firstClosedId ? sessionBreak : 0;
    const line = toTimesheetLine(
      segment,
      breakMinutes,
      closedCountBySession.get(segment.sessionId) ?? 0,
      merged,
    );
    const projId = segment.projectId;
    const label = projectLabel(segment);

    let customerMap = dayMap.get(segment.workDate);
    if (!customerMap) {
      customerMap = new Map();
      dayMap.set(segment.workDate, customerMap);
    }

    let customerGroup = customerMap.get(customerId);
    if (!customerGroup) {
      customerGroup = { customerId, customerName, isInternal, projects: [] };
      customerMap.set(customerId, customerGroup);
    }

    let projectGroup = customerGroup.projects.find(
      (p) => p.projectId === projId && p.projectLabel === label,
    );
    if (!projectGroup) {
      projectGroup = { projectId: projId, projectLabel: label, lines: [] };
      customerGroup.projects.push(projectGroup);
    }
    projectGroup.lines.push(line);
  }

  const groups: TimesheetDayGroup[] = [];
  for (const workDate of [...dayMap.keys()].sort()) {
    const customerMap = dayMap.get(workDate)!;
    const customers = [...customerMap.values()].sort((a, b) =>
      a.customerName.localeCompare(b.customerName, "de"),
    );
    for (const customer of customers) {
      customer.projects.sort((a, b) => a.projectLabel.localeCompare(b.projectLabel, "de"));
    }
    groups.push({ workDate, customers });
  }
  return groups;
}

export function filterGroupsByCustomer(
  groups: TimesheetDayGroup[],
  customerId: string,
): TimesheetDayGroup[] {
  if (customerId === "") return groups;
  return groups
    .map((day) => ({
      ...day,
      customers: day.customers.filter((c) => c.customerId === customerId),
    }))
    .filter((day) => day.customers.length > 0);
}

export type TimesheetExportBlockerKind = "running" | "internal";

export type TimesheetExportBlocker = {
  kind: TimesheetExportBlockerKind;
  workDate: string;
  customerName: string;
  isInternal: boolean;
  line: TimesheetLine;
};

function exportCustomerGroups(
  groups: TimesheetDayGroup[],
  scope: TimesheetScope,
  customerId: string,
): TimesheetDayGroup[] {
  return scope === "month" ? groups : filterGroupsByCustomer(groups, customerId);
}

export function hasClosedExportLines(
  groups: TimesheetDayGroup[],
  scope: TimesheetScope,
  customerId: string,
): boolean {
  for (const day of exportCustomerGroups(groups, scope, customerId)) {
    for (const customer of day.customers) {
      if (customer.isInternal) continue;
      for (const project of customer.projects) {
        for (const line of project.lines) {
          if (!line.running) return true;
        }
      }
    }
  }
  return false;
}

export function collectTimesheetExportBlockers(
  groups: TimesheetDayGroup[],
  scope: TimesheetScope,
  customerId: string,
): TimesheetExportBlocker[] {
  const blockers: TimesheetExportBlocker[] = [];
  for (const day of groups) {
    for (const customer of day.customers) {
      for (const project of customer.projects) {
        for (const line of project.lines) {
          if (line.running) {
            const include =
              scope === "month" || customer.isInternal || customer.customerId === customerId;
            if (!include) continue;
            blockers.push({
              kind: "running",
              workDate: day.workDate,
              customerName: customer.customerName,
              isInternal: customer.isInternal,
              line,
            });
            continue;
          }
          if (!customer.isInternal) continue;
          blockers.push({
            kind: "internal",
            workDate: day.workDate,
            customerName: customer.customerName,
            isInternal: true,
            line,
          });
        }
      }
    }
  }
  return blockers.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "running" ? -1 : 1;
    const byDate = a.workDate.localeCompare(b.workDate);
    if (byDate !== 0) return byDate;
    return a.line.startedAt.localeCompare(b.line.startedAt);
  });
}
