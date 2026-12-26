"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useI18n } from "@/i18n/I18nProvider";
import { PunchClockSkeleton } from "@/components/ui/loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { appToast } from "@/lib/ui/app-toast";
import { formatWorkLineLabel } from "@/lib/projects/project-work-lines";

type PunchSession = {
  id: string;
  work_date: string;
  started_at: string;
};
type PunchSegment = {
  id: string;
  segment_type: "INTERNAL" | "PROJECT" | "BREAK";
  project_id: string | null;
  started_at: string;
};
type PunchStatus = {
  session: PunchSession | null;
  segment: PunchSegment | null;
};
type Project = {
  id: string;
  code: string;
  name: string;
};
type SegmentRow = {
  id: string;
  segment_type: "INTERNAL" | "PROJECT" | "BREAK";
  project_id: string | null;
  started_at: string;
  ended_at: string | null;
};
type SessionRow = {
  id: string;
  status: "OPEN" | "CLOSED" | "BOOKED";
  started_at: string;
  ended_at: string | null;
};

const SP = "selfService.punch";

function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatHours(ms: number): string {
  return (ms / (1000 * 60 * 60)).toFixed(2);
}

function formatTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

export function PunchClockClient({
  employeeId,
  embedded = false,
  onSessionsChanged,
}: {
  employeeId: string;
  embedded?: boolean;
  onSessionsChanged?: () => void;
}) {
  const { t, locale } = useI18n();
  const [status, setStatus] = React.useState<PunchStatus | null>(null);
  const [segments, setSegments] = React.useState<SegmentRow[]>([]);
  const [sessions, setSessions] = React.useState<SessionRow[]>([]);
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [workLines, setWorkLines] = React.useState<
    Array<{ id: string; project_id: string; position: number; title: string }>
  >([]);
  const [workLineProjectId, setWorkLineProjectId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  const [projectPickerOpen, setProjectPickerOpen] = React.useState(false);
  const [today, setToday] = React.useState(() => localDate(new Date()));
  const supabaseRef = React.useRef<ReturnType<typeof createSupabaseClient> | null>(null);
  const todayRef = React.useRef(today);

  const load = React.useCallback(async () => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    try {
      // Working-day boundary comes from the tenant timezone (admin setting),
      // not the device clock.
      const { data: tenantToday } = await supabase.rpc("hr_punch_today", {
        p_employee_id: employeeId,
      });
      const day = typeof tenantToday === "string" && tenantToday ? tenantToday : todayRef.current;
      todayRef.current = day;
      setToday(day);
      const [statusRes, segmentsRes, sessionsRes, projectsRes] = await Promise.all([
        supabase.rpc("hr_punch_status", { p_employee_id: employeeId }),
        supabase
          .from("hr_core_work_session_segments")
          .select("id, segment_type, project_id, started_at, ended_at, hr_core_work_sessions!inner(work_date)")
          .eq("employee_id", employeeId)
          .eq("hr_core_work_sessions.work_date", day)
          .order("started_at"),
        supabase
          .from("hr_core_work_sessions")
          .select("id, status, started_at, ended_at")
          .eq("employee_id", employeeId)
          .eq("work_date", day),
        // Nur Projekte, auf die dieser Benutzer buchen darf (Mitglied oder Projekt-/Personalrechte).
        supabase.rpc("hr_bookable_projects"),
      ]);
      if (statusRes.error) throw statusRes.error;
      setStatus((statusRes.data ?? { session: null, segment: null }) as PunchStatus);
      setSegments((segmentsRes.data ?? []) as SegmentRow[]);
      setSessions((sessionsRes.data ?? []) as SessionRow[]);
      const projectRows = (projectsRes.data ?? []) as Project[];
      setProjects(projectRows);
      const ids = projectRows.map((p) => p.id);
      if (ids.length > 0) {
        const { data: lineRows } = await supabase
          .from("project_work_lines")
          .select("id, project_id, position, title")
          .in("project_id", ids)
          .order("position", { ascending: true });
        setWorkLines(
          (lineRows ?? []) as Array<{ id: string; project_id: string; position: number; title: string }>,
        );
      } else {
        setWorkLines([]);
      }
    } catch (err) {
      console.error("Failed to load punch state", err);
      appToast.error(t(`${SP}.loadFailed`));
    } finally {
      setLoading(false);
    }
  }, [employeeId, t]);

  React.useEffect(() => {
    supabaseRef.current = createSupabaseClient();
    void load();
  }, [load]);

  const clockedIn = Boolean(status?.session);
  React.useEffect(() => {
    if (!clockedIn) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [clockedIn]);

  function showError(err: unknown) {
    const raw = err instanceof Error ? err.message : String(err);
    const known: Record<string, string> = {
      PUNCH_ALREADY_CLOCKED_IN: t(`${SP}.errors.alreadyClockedIn`),
      PUNCH_NOT_CLOCKED_IN: t(`${SP}.errors.notClockedIn`),
      PUNCH_SESSION_STILL_OPEN: t(`${SP}.errors.sessionStillOpen`),
      PUNCH_NOTHING_TO_BOOK: t(`${SP}.errors.nothingToBook`),
    };
    const key = Object.keys(known).find((k) => raw.includes(k));
    appToast.error(key ? known[key] : raw);
  }

  async function runPunch(fn: string, args: Record<string, unknown>, okMsg?: string) {
    const supabase = supabaseRef.current;
    if (!supabase || busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc(fn, args);
      if (error) throw error;
      if (okMsg) {
        appToast.success(okMsg);
      }
      setProjectPickerOpen(false);
      await load();
      onSessionsChanged?.();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  const clockIn = () =>
    runPunch("hr_punch_clock_in", { p_employee_id: employeeId }, t(`${SP}.clockedInMsg`));
  const clockOut = () =>
    runPunch("hr_punch_clock_out", { p_employee_id: employeeId }, t(`${SP}.clockedOutMsg`));
  const switchTo = (
    segmentType: "INTERNAL" | "PROJECT" | "BREAK",
    projectId?: string,
    workLineId?: string,
  ) =>
    runPunch("hr_punch_switch_segment", {
      p_employee_id: employeeId,
      p_segment_type: segmentType,
      p_project_id: projectId ?? null,
      p_project_work_line_id: workLineId ?? null,
    });
  const bookDay = () =>
    runPunch("hr_punch_book_day", { p_employee_id: employeeId, p_work_date: today }, t(`${SP}.bookedMsg`));

  function projectLabel(projectId: string | null): string {
    if (!projectId) return t(`${SP}.internal`);
    const p = projects.find((pr) => pr.id === projectId);
    return p ? `${p.code}: ${p.name}` : t(`${SP}.project`);
  }

  function segmentLabel(seg: { segment_type: string; project_id: string | null }): string {
    if (seg.segment_type === "BREAK") return t(`${SP}.break`);
    return projectLabel(seg.project_id);
  }

  // Today's totals from segments (running segment counts up to "now")
  const totals = React.useMemo(() => {
    let internal = 0;
    let breakMs = 0;
    const byProject = new Map<string, number>();
    for (const seg of segments) {
      const end = seg.ended_at ? new Date(seg.ended_at).getTime() : now;
      const dur = Math.max(0, end - new Date(seg.started_at).getTime());
      if (seg.segment_type === "BREAK") breakMs += dur;
      else if (seg.segment_type === "PROJECT" && seg.project_id) {
        byProject.set(seg.project_id, (byProject.get(seg.project_id) ?? 0) + dur);
      } else internal += dur;
    }
    const project = Array.from(byProject.values()).reduce((s, v) => s + v, 0);
    return { internal, breakMs, byProject, worked: internal + project };
  }, [segments, now]);

  const currentSegment = status?.segment ?? null;
  const onBreak = currentSegment?.segment_type === "BREAK";
  const sessionElapsed = status?.session ? now - new Date(status.session.started_at).getTime() : 0;
  const segmentElapsed = currentSegment ? now - new Date(currentSegment.started_at).getTime() : 0;
  const hasUnbooked = !clockedIn && sessions.some((s) => s.status === "CLOSED");
  const isBooked = !clockedIn && sessions.length > 0 && sessions.every((s) => s.status === "BOOKED");

  if (loading) {
    if (embedded) {
      return (
        <div className="flex items-center gap-2" aria-busy="true">
          <Skeleton className="h-9 w-28 rounded-[5px]" />
          <Skeleton className="h-9 min-w-0 flex-1 rounded-[5px]" />
        </div>
      );
    }
    return <PunchClockSkeleton />;
  }

  return (
    <div className={embedded ? "space-y-2" : "space-y-4"}>
      {/* Live clock card */}
      <div className={embedded ? "space-y-2" : "ui-section space-y-3 p-5 text-center"}>
        {clockedIn ? (
          <>
            <div className="text-sm text-[var(--shell-text-secondary)]">
              {onBreak ? t(`${SP}.onBreakSince`) : t(`${SP}.workingSince`)}{" "}
              {status?.session ? formatTime(status.session.started_at, locale) : ""}
            </div>
            <div className="text-4xl font-semibold tabular-nums">{formatClock(sessionElapsed)}</div>
            <div className="text-sm">
              <span className="text-[var(--shell-text-secondary)]">{t(`${SP}.currentLabel`)}: </span>
              <span className={`ui-status ${
                onBreak
                  ? "ui-status--warn"
                  : currentSegment?.project_id
                    ? "ui-status--info"
                    : "ui-status--neutral"
              }`}>
                {currentSegment ? segmentLabel(currentSegment) : "—"}
              </span>{" "}
              <span className="tabular-nums text-[var(--shell-text-secondary)]">
                {formatClock(segmentElapsed)}
              </span>
            </div>
          </>
        ) : (
          <div className="text-sm text-[var(--shell-text-secondary)]">
            {isBooked ? t(`${SP}.dayBookedHint`) : t(`${SP}.notClockedInHint`)}
          </div>
        )}

        {/* Primary actions — large touch targets for mobile */}
        {!clockedIn ? (
          <Button
            variant="default"
            className="w-full h-10 text-base"
            onClick={clockIn}
            disabled={busy}
          >
            <Play aria-hidden />
            {t(`${SP}.clockIn`)}
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {onBreak ? (
              <Button
                variant="default"
                className="h-10 text-base col-span-2"
                onClick={() => switchTo("INTERNAL")}
                disabled={busy}
              >
                {t(`${SP}.resumeWork`)}
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  className="h-10 text-base"
                  onClick={() => switchTo("BREAK")}
                  disabled={busy}
                >
                  {t(`${SP}.startBreak`)}
                </Button>
                <Button
                  variant="outline"
                  className="h-10 text-base"
                  onClick={() => setProjectPickerOpen((v) => !v)}
                  disabled={busy}
                >
                  {t(`${SP}.switchProject`)}
                </Button>
              </>
            )}
            <Button
              variant="destructive"
              className="h-10 text-base col-span-2"
              onClick={clockOut}
              disabled={busy}
            >
              {t(`${SP}.clockOut`)}
            </Button>
          </div>
        )}

        {hasUnbooked && (
          <Button variant="default" className="w-full h-10" onClick={bookDay} disabled={busy}>
            {t(`${SP}.bookDay`)}
          </Button>
        )}
      </div>

      {/* Project picker */}
      {clockedIn && !onBreak && projectPickerOpen && (
        <div className="ui-section p-4 space-y-2">
          <h3 className="text-sm font-medium">{t(`${SP}.pickProject`)}</h3>
          <div className="flex flex-wrap gap-2">
            {currentSegment?.project_id && (
              <button
                className="rounded-[5px] border px-4 py-2 text-sm hover:bg-[var(--color-neutral-100)]"
                onClick={() => switchTo("INTERNAL")}
                disabled={busy}
              >
                {t(`${SP}.internal`)}
              </button>
            )}
            {projects
              .filter((p) => p.id !== currentSegment?.project_id)
              .map((p) => (
                <button
                  key={p.id}
                  className="rounded-[5px] border px-4 py-2 text-sm hover:bg-[var(--color-neutral-100)]"
                  onClick={() => {
                    const lines = workLines.filter((line) => line.project_id === p.id);
                    if (lines.length === 0) {
                      setWorkLineProjectId(null);
                      switchTo("PROJECT", p.id);
                      return;
                    }
                    setWorkLineProjectId(p.id);
                  }}
                  disabled={busy}
                >
                  {p.code}: {p.name}
                </button>
              ))}
            {projects.length === 0 && (
              <p className="text-sm text-[var(--shell-text-secondary)]">{t(`${SP}.noProjects`)}</p>
            )}
          </div>
          {workLineProjectId ? (
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                className="rounded-[5px] border px-4 py-2 text-sm hover:bg-[var(--color-neutral-100)]"
                onClick={() => {
                  switchTo("PROJECT", workLineProjectId);
                  setWorkLineProjectId(null);
                }}
                disabled={busy}
              >
                {t(`${SP}.noWorkLine`)}
              </button>
              {workLines
                .filter((line) => line.project_id === workLineProjectId)
                .map((line) => (
                  <button
                    key={line.id}
                    className="rounded-[5px] border px-4 py-2 text-sm hover:bg-[var(--color-neutral-100)]"
                    onClick={() => {
                      switchTo("PROJECT", workLineProjectId, line.id);
                      setWorkLineProjectId(null);
                    }}
                    disabled={busy}
                  >
                    {formatWorkLineLabel(line)}
                  </button>
                ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Today summary */}
      {segments.length > 0 && !embedded && (
        <div className="ui-section p-5 space-y-3">
          <h2 className="font-medium">{t(`${SP}.todayTitle`)}</h2>
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] p-2">
              <div className="text-[var(--shell-text-secondary)] text-xs">{t(`${SP}.totalWorked`)}</div>
              <div className="font-semibold tabular-nums">{formatHours(totals.worked)} h</div>
            </div>
            <div className="rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] p-2">
              <div className="text-[var(--shell-text-secondary)] text-xs">{t(`${SP}.internal`)}</div>
              <div className="font-semibold tabular-nums">{formatHours(totals.internal)} h</div>
            </div>
            <div className="rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] p-2">
              <div className="text-[var(--shell-text-secondary)] text-xs">{t(`${SP}.break`)}</div>
              <div className="font-semibold tabular-nums">{formatHours(totals.breakMs)} h</div>
            </div>
          </div>
          {totals.byProject.size > 0 && (
            <div className="space-y-1 text-sm">
              {Array.from(totals.byProject.entries()).map(([projectId, ms]) => (
                <div key={projectId} className="flex items-center justify-between">
                  <span>{projectLabel(projectId)}</span>
                  <span className="tabular-nums font-medium">{formatHours(ms)} h</span>
                </div>
              ))}
            </div>
          )}
          {/* Timeline */}
          <div className="space-y-1 text-sm border-t pt-3">
            {segments.map((seg) => (
              <div key={seg.id} className="flex items-center justify-between gap-2">
                <span className="tabular-nums text-[var(--shell-text-secondary)]">
                  {formatTime(seg.started_at, locale)}
                  {" – "}
                  {seg.ended_at ? formatTime(seg.ended_at, locale) : t(`${SP}.runningShort`)}
                </span>
                <span className="flex-1 truncate text-right">{segmentLabel(seg)}</span>
              </div>
            ))}
          </div>
          {totals.internal > 0 && !clockedIn && (
            <p className="text-xs text-[var(--shell-text-secondary)]">{t(`${SP}.internalHint`)}</p>
          )}
        </div>
      )}
    </div>
  );
}
