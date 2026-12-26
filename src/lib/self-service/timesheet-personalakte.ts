import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";

export function buildTimesheetPersonalakteTitle(input: {
  periodYear: number;
  periodMonth: number;
  scope: TimesheetScope;
  customerName: string | null;
  version: number;
}): string {
  const ym = `${input.periodYear}-${String(input.periodMonth).padStart(2, "0")}`;
  const who = input.scope === "month" ? "Monat" : (input.customerName ?? "Kunde");
  return `Stundenzettel ${ym} · ${who} · v${input.version}`;
}

export function buildTimesheetPersonalakteNote(timesheetId: string): string {
  return `timesheet_id=${timesheetId}`;
}
