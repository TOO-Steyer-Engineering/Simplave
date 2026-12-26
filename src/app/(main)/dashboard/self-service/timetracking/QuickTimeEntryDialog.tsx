"use client";

import Link from "next/link";
import * as React from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { groupSegmentsByDayCustomerProject } from "@/lib/self-service/timesheet-grouping";
import type { SegmentForTimesheet, TimesheetLine } from "@/lib/self-service/timesheet-types";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";

import { ManualTimeEntryDialog, type ManualEntryDialogState } from "./ManualTimeEntryDialog";

const TS = "selfService.timesheet";

type ProjectRow = { id: string; code: string; name: string };

const SEGMENT_SELECT =
  "id, segment_type, project_id, project_work_line_id, started_at, ended_at, note, session_id, hr_core_work_sessions!inner(id, work_date, origin, started_at, ended_at, note)";

type SegmentRow = {
  id: string;
  segment_type: "PROJECT" | "INTERNAL" | "BREAK";
  project_id: string | null;
  project_work_line_id: string | null;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  session_id: string;
  hr_core_work_sessions: {
    id: string;
    work_date: string;
    origin?: string;
    started_at: string | null;
    ended_at: string | null;
    note: string | null;
  };
};

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Montag dieser Woche bis heute (Gerätezeit). */
function weekRange(): { start: string; end: string } {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return { start: isoDay(monday), end: isoDay(now) };
}

function hhmm(iso: string | null, locale: string): string {
  return iso ? new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : "";
}

/**
 * „Zeit manuell eintragen“ aus „Heute“: Eingabe als Fenster über der aktuellen Seite, rechts
 * die Zeiten dieser Woche (zum Abgleichen, Klick = bearbeiten). Kein Seitenwechsel.
 */
export function QuickTimeEntryDialog({
  employeeId,
  open,
  onOpenChange,
  day = null,
  onChanged,
}: {
  employeeId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nur diesen Tag zeigen und dessen ersten Eintrag zum Bearbeiten öffnen (z. B. aus „Meine Stunden“). */
  day?: string | null;
  /** Nach Speichern oder Löschen (Listen außerhalb neu laden). */
  onChanged?: () => void;
}) {
  const { t, locale } = useI18n();
  const [segments, setSegments] = React.useState<SegmentForTimesheet[]>([]);
  const [projects, setProjects] = React.useState<ProjectRow[]>([]);
  const [state, setState] = React.useState<ManualEntryDialogState>(null);

  const load = React.useCallback(async (): Promise<SegmentForTimesheet[]> => {
    const supabase = createSupabaseClient();
    const { start, end } = day ? { start: day, end: day } : weekRange();
    const [segRes, projRes] = await Promise.all([
      supabase
        .from("hr_core_work_session_segments")
        .select(SEGMENT_SELECT)
        .eq("employee_id", employeeId)
        .gte("hr_core_work_sessions.work_date", start)
        .lte("hr_core_work_sessions.work_date", end)
        .order("started_at"),
      supabase.rpc("hr_bookable_projects"),
    ]);
    const projectRows = (projRes.data ?? []) as ProjectRow[];
    setProjects(projectRows);
    const byId = new Map(projectRows.map((p) => [p.id, p]));
    const rows = (segRes.data ?? []) as unknown as SegmentRow[];
    const mapped = rows.map((row) => {
        const session = row.hr_core_work_sessions;
        const project = row.project_id ? byId.get(row.project_id) : undefined;
        return {
          id: row.id,
          workDate: session.work_date,
          startedAt: row.started_at,
          endedAt: row.ended_at,
          segmentType: row.segment_type,
          projectId: row.project_id,
          projectName: project ? `${project.code}: ${project.name}` : null,
          workLineId: row.project_work_line_id,
          workLineTitle: null,
          customerId: null,
          customerName: null,
          note: row.note ?? session.note,
          origin: session.origin === "manual" ? "manual" : "punch",
          sessionId: session.id,
          sessionStartedAt: session.started_at,
          sessionEndedAt: session.ended_at,
        } satisfies SegmentForTimesheet;
    });
    setSegments(mapped);
    return mapped;
  }, [employeeId, day]);

  React.useEffect(() => {
    if (!open) {
      setState(null);
      return;
    }
    if (!day) {
      // Erst laden, dann öffnen: Projekt und übliche Zeiten werden aus den Einträgen vorgeschlagen.
      let cancelledCreate = false;
      void load().then(() => {
        if (!cancelledCreate) setState({ mode: "create", workDate: isoDay(new Date()) });
      });
      return () => {
        cancelledCreate = true;
      };
    }
    let cancelled = false;
    void load().then((loaded) => {
      if (cancelled) return;
      const first = groupSegmentsByDayCustomerProject(loaded)
        .flatMap((g) => g.customers.flatMap((c) => c.projects.flatMap((p) => p.lines)))
        .find((line) => !line.running);
      setState(first ? { mode: "edit", workDate: day, line: first } : { mode: "create", workDate: day });
    });
    return () => {
      cancelled = true;
    };
  }, [open, load, day]);

  const days = React.useMemo(
    () => groupSegmentsByDayCustomerProject(segments).sort((a, b) => b.workDate.localeCompare(a.workDate)),
    [segments],
  );
  const lines = days.flatMap((day) =>
    day.customers.flatMap((c) => c.projects.flatMap((p) => p.lines.map((line) => ({ day: day.workDate, line })))),
  );
  const weekHours = lines.reduce((sum, { line }) => sum + (line.running ? 0 : line.netHours), 0);

  function edit(day: string, line: TimesheetLine) {
    setState({ mode: "edit", workDate: day, line });
  }

  const aside = (
    <div className="flex h-full flex-col text-sm" data-quick-time-week>
      <p className="m-0 mb-2 font-semibold">
        {day
          ? t(`${TS}.quick.thisDay`, {
              date: new Date(`${day}T12:00:00`).toLocaleDateString(locale, { weekday: "short", day: "2-digit", month: "2-digit" }),
              hours: weekHours.toLocaleString(locale, { maximumFractionDigits: 2 }),
            })
          : t(`${TS}.quick.thisWeek`, { hours: weekHours.toLocaleString(locale, { maximumFractionDigits: 2 }) })}
      </p>
      {lines.length === 0 ? (
        <p className="m-0 text-[var(--shell-text-muted)]">{t(`${TS}.quick.empty`)}</p>
      ) : (
        <ul className="m-0 max-h-72 list-none overflow-y-auto p-0">
          {lines.map(({ day, line }) => (
            <li key={line.id} className="border-b border-[var(--shell-border-subtle)] last:border-b-0">
              <button
                type="button"
                className="w-full py-1.5 text-left hover:bg-[var(--shell-muted-bg)]"
                onClick={() => edit(day, line)}
                disabled={line.running}
              >
                <span className="block font-medium tabular-nums">
                  {new Date(`${day}T12:00:00`).toLocaleDateString(locale, { weekday: "short", day: "2-digit", month: "2-digit" })}
                  {" · "}
                  {hhmm(line.startedAt, locale)} – {line.running ? t(`${TS}.running`) : hhmm(line.endedAt, locale)}
                  {line.breakMinutes ? ` · ${t(`${TS}.breakShortValue`, { minutes: line.breakMinutes })}` : ""}
                </span>
                <span className="block truncate text-xs text-[var(--shell-text-muted)]">
                  {line.projectLabel || t("selfService.punch.internal")}
                  {line.running ? "" : ` · ${t(`${TS}.hoursUnit`, { hours: line.netHours.toLocaleString(locale, { maximumFractionDigits: 2 }) })}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Link href={Routes.selfService.timetracking} className="mt-auto pt-3 text-xs text-[var(--theme-link)]">
        {t(`${TS}.quick.openAll`)}
      </Link>
    </div>
  );

  return (
    <ManualTimeEntryDialog
      state={open ? state : null}
      onClose={() => {
        // Nach Bearbeiten zurück zur neuen Eingabe; Schließen der Eingabe schließt das Fenster.
        if (state?.mode === "edit" && !day) {
          setState({ mode: "create", workDate: isoDay(new Date()) });
          return;
        }
        onOpenChange(false);
      }}
      employeeId={employeeId}
      segments={segments}
      projects={projects}
      onSaved={() => {
        appToast.success(t(`${TS}.quick.saved`));
        void load();
        onChanged?.();
      }}
      aside={aside}
    />
  );
}
