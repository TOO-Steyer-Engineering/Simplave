import { getISOWeek } from "date-fns";
import { filterGroupsByCustomer } from "@/lib/self-service/timesheet-grouping";
import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";
import type { TimesheetDayGroup } from "@/lib/self-service/timesheet-types";
import { interpolateTokens } from "@/lib/templates/interpolate";

export type TimesheetPdfLine = {
  workDate: string;
  weekdayLabel: string;
  projectLabel: string;
  startLabel: string;
  endLabel: string;
  pauseLabel: string;
  hoursLabel: string;
  comment: string;
  isoWeek: number;
};

export type TimesheetPdfModel = {
  title: string;
  employeeName: string;
  customerName: string;
  periodLabel: string;
  versionLabel: string;
  lines: TimesheetPdfLine[];
  weekTotals: { isoWeek: number; hours: number }[];
  grandTotalHours: number;
  footerDate: string;
  customerBlockLetters: string;
  employeeBlockLetters: string;
};

export type BuildTimesheetPdfModelInput = {
  groups: TimesheetDayGroup[];
  scope: TimesheetScope;
  customerId: string;
  employeeName: string;
  customerName: string;
  periodYear: number;
  periodMonth: number;
  version: number | null;
  locale: string;
  footerDate: string;
  /** Zeitzone der Firma (IANA); ohne sie würde in der Zeitzone des Servers (UTC) formatiert. */
  timeZone?: string;
};

function formatTimeLabel(iso: string, locale: string, timeZone?: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone });
}

function formatPauseLabel(breakMinutes: number, locale: string): string {
  const hours = Math.floor(breakMinutes / 60);
  const minutes = breakMinutes % 60;
  const date = new Date(2000, 0, 1, hours, minutes);
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function formatHoursLabel(hours: number, locale: string): string {
  return hours.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function monthName(periodYear: number, periodMonth: number, locale: string): string {
  return new Date(periodYear, periodMonth - 1, 1).toLocaleDateString(locale, { month: "long" });
}

export function buildTimesheetPdfModel(
  input: BuildTimesheetPdfModelInput,
): TimesheetPdfModel | { error: "NO_CUSTOMER" | "NO_LINES" } {
  const {
    groups,
    scope,
    customerId,
    employeeName,
    customerName,
    periodYear,
    periodMonth,
    version,
    locale,
    footerDate,
    timeZone,
  } = input;

  if (scope === "customer" && customerId === "") {
    return { error: "NO_CUSTOMER" };
  }

  const filtered =
    scope === "month"
      ? filterGroupsByCustomer(groups, "")
      : filterGroupsByCustomer(groups, customerId);
  const lines: TimesheetPdfLine[] = [];
  const lineHours: number[] = [];

  for (const day of filtered) {
    const workDate = new Date(`${day.workDate}T12:00:00`);
    const weekdayLabel = workDate.toLocaleDateString(locale, { weekday: "short" });
    const isoWeek = getISOWeek(workDate);

    for (const customer of day.customers) {
      if (customer.isInternal) continue;

      for (const project of customer.projects) {
        for (const line of project.lines) {
          if (line.running) continue;

          lineHours.push(line.netHours);
          lines.push({
            workDate: day.workDate,
            weekdayLabel,
            projectLabel: project.projectLabel,
            startLabel: formatTimeLabel(line.startedAt, locale, timeZone),
            endLabel: line.endedAt ? formatTimeLabel(line.endedAt, locale, timeZone) : "",
            pauseLabel: formatPauseLabel(line.breakMinutes, locale),
            hoursLabel: formatHoursLabel(line.netHours, locale),
            comment: line.note ?? "",
            isoWeek,
          });
        }
      }
    }
  }

  if (lines.length === 0) {
    return { error: "NO_LINES" };
  }

  const weekMap = new Map<number, number>();
  let grandTotalHours = 0;

  for (let i = 0; i < lines.length; i++) {
    const hours = lineHours[i];
    const isoWeek = lines[i].isoWeek;
    grandTotalHours += hours;
    weekMap.set(isoWeek, (weekMap.get(isoWeek) ?? 0) + hours);
  }

  const month = monthName(periodYear, periodMonth, locale);
  const year = String(periodYear);
  const versionLabel = version == null ? "" : String(version);
  const periodLabel = `${month} ${year}`;

  const resolver = (key: string): string => {
    switch (key) {
      case "employee.name":
        return employeeName;
      case "customer.name":
        return customerName;
      case "timesheet.month":
        return month;
      case "timesheet.year":
        return year;
      case "timesheet.version":
        return versionLabel;
      default:
        return "";
    }
  };

  const title = interpolateTokens(
    "{{timesheet.month}} {{timesheet.year}} — Stundenzettel",
    resolver,
  );

  const weekTotals = [...weekMap.entries()]
    .sort(([a], [b]) => a - b)
    .map(([isoWeek, hours]) => ({ isoWeek, hours: Math.round(hours * 100) / 100 }));

  return {
    title,
    employeeName,
    customerName,
    periodLabel,
    versionLabel,
    lines,
    weekTotals,
    grandTotalHours: Math.round(grandTotalHours * 100) / 100,
    footerDate,
    customerBlockLetters: customerName.toLocaleUpperCase(locale),
    employeeBlockLetters: employeeName.toLocaleUpperCase(locale),
  };
}
