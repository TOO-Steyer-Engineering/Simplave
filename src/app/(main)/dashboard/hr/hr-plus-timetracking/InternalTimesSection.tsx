"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { MonthPicker } from "@/components/ui/month-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useI18n } from "@/i18n/I18nProvider";
import { TableSkeleton } from "@/components/ui/loading-skeletons";

type Project = {
  id: string;
  code: string;
  name: string;
};
type InternalSegmentRow = {
  id: string;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  employee_id: string;
  hr_core_employees: { first_name: string; last_name: string } | null;
  hr_core_work_sessions: { work_date: string } | null;
};

const TT = "dashboard.personnel.hrPlus.timetracking.internalTimes";

export function InternalTimesSection({ projects }: { projects: Project[] }) {
  const { t, locale } = useI18n();
  const [segments, setSegments] = React.useState<InternalSegmentRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: "ok" | "error"; msg: string } | null>(null);
  const [pendingProject, setPendingProject] = React.useState<Map<string, string>>(new Map());
  const [splitOpenId, setSplitOpenId] = React.useState<string | null>(null);
  const [splitTime, setSplitTime] = React.useState<string>("");
  const [selectedMonth, setSelectedMonth] = React.useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const supabaseRef = React.useRef<ReturnType<typeof createSupabaseClient> | null>(null);

  const load = React.useCallback(async () => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    setLoading(true);
    try {
      const monthStart = `${selectedMonth}-01`;
      const nextMonth = new Date(monthStart);
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      const monthEnd = new Date(nextMonth.getTime() - 1).toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from("hr_core_work_session_segments")
        .select(
          "id, started_at, ended_at, note, employee_id, hr_core_employees(first_name, last_name), hr_core_work_sessions!inner(work_date)"
        )
        .eq("segment_type", "INTERNAL")
        .not("ended_at", "is", null)
        .gte("hr_core_work_sessions.work_date", monthStart)
        .lte("hr_core_work_sessions.work_date", monthEnd)
        .order("started_at", { ascending: false });
      if (error) throw error;
      setSegments((data ?? []) as unknown as InternalSegmentRow[]);
    } catch (err) {
      console.error("Failed to load internal segments", err);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  React.useEffect(() => {
    supabaseRef.current = createSupabaseClient();
    void load();
  }, [load]);

  function durationHours(seg: InternalSegmentRow): number {
    if (!seg.ended_at) return 0;
    const ms = new Date(seg.ended_at).getTime() - new Date(seg.started_at).getTime();
    return ms / (1000 * 60 * 60);
  }

  async function reassign(segmentId: string) {
    const supabase = supabaseRef.current;
    const projectId = pendingProject.get(segmentId);
    if (!supabase || !projectId) return;
    setBusyId(segmentId);
    try {
      const { error } = await supabase.rpc("hr_punch_reassign_segment", {
        p_segment_id: segmentId,
        p_project_id: projectId,
      });
      if (error) throw error;
      setBanner({ type: "ok", msg: t(`${TT}.reassigned`) });
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t(`${TT}.reassignFailed`);
      setBanner({ type: "error", msg });
    } finally {
      setBusyId(null);
      setTimeout(() => setBanner(null), 4000);
    }
  }

  function toTimeInput(iso: string): string {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function openSplit(seg: InternalSegmentRow) {
    if (!seg.ended_at) return;
    const mid = new Date(
      (new Date(seg.started_at).getTime() + new Date(seg.ended_at).getTime()) / 2
    );
    setSplitTime(toTimeInput(mid.toISOString()));
    setSplitOpenId(seg.id);
  }

  async function splitSegment(seg: InternalSegmentRow) {
    const supabase = supabaseRef.current;
    if (!supabase || !seg.ended_at || !splitTime) return;
    // Compose the split timestamp from the segment's local calendar day +
    // the picked wall-clock time (the table shows times in local format).
    const base = new Date(seg.started_at);
    const [hh, mm] = splitTime.split(":").map((v) => parseInt(v, 10));
    const splitAt = new Date(base);
    splitAt.setHours(hh, mm, 0, 0);
    // A segment can cross midnight: if the picked time lies before the start
    // wall-clock time, it belongs to the following day.
    if (splitAt.getTime() <= base.getTime()) {
      splitAt.setDate(splitAt.getDate() + 1);
    }
    if (
      splitAt.getTime() <= new Date(seg.started_at).getTime() ||
      splitAt.getTime() >= new Date(seg.ended_at).getTime()
    ) {
      setBanner({ type: "error", msg: t(`${TT}.splitOutOfRange`) });
      setTimeout(() => setBanner(null), 4000);
      return;
    }
    setBusyId(seg.id);
    try {
      const { error } = await supabase.rpc("hr_punch_split_segment", {
        p_segment_id: seg.id,
        p_split_at: splitAt.toISOString(),
      });
      if (error) throw error;
      setBanner({ type: "ok", msg: t(`${TT}.splitDone`) });
      setSplitOpenId(null);
      await load();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      const msg = raw.includes("PUNCH_SPLIT_OUT_OF_RANGE")
        ? t(`${TT}.splitOutOfRange`)
        : t(`${TT}.splitFailed`);
      setBanner({ type: "error", msg });
    } finally {
      setBusyId(null);
      setTimeout(() => setBanner(null), 4000);
    }
  }

  const totalHours = segments.reduce((s, seg) => s + durationHours(seg), 0);

  return (
    <div className="space-y-4">
      {banner && (
        <div
          className={`rounded-[5px] border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "ui-status ui-status--ok"
              : "ui-status ui-status--bad"
          }`}
        >
          {banner.msg}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm">
          <div className="mb-1 font-medium">{t("dashboard.personnel.hrPlus.timetracking.month")}</div>
          <MonthPicker
            className="w-full rounded-[5px] border px-3 py-2"
            value={selectedMonth}
            onChange={setSelectedMonth}
          />
        </label>
        <div className="text-sm text-[var(--shell-text-muted)] pb-2">
          {t(`${TT}.summary`, { count: segments.length, hours: totalHours.toFixed(1) })}
        </div>
      </div>
      <div className="ui-section p-5 overflow-x-auto">
        <h2 className="font-medium mb-1">{t(`${TT}.title`)}</h2>
        <p className="text-sm text-[var(--shell-text-muted)] mb-4">{t(`${TT}.hint`)}</p>
        {loading ? (
          <TableSkeleton rows={5} columns={4} />
        ) : segments.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-muted)]">{t(`${TT}.empty`)}</p>
        ) : (
          <table className="min-w-full text-sm border">
            <thead className="bg-[var(--color-neutral-100)]">
              <tr>
                <th className="px-3 py-2 text-left font-medium border-b">{t("hr.employee")}</th>
                <th className="px-3 py-2 text-left font-medium border-b">{t(`${TT}.date`)}</th>
                <th className="px-3 py-2 text-left font-medium border-b">{t(`${TT}.timeRange`)}</th>
                <th className="px-3 py-2 text-right font-medium border-b">{t(`${TT}.hours`)}</th>
                <th className="px-3 py-2 text-left font-medium border-b">{t(`${TT}.assignProject`)}</th>
                <th className="px-3 py-2 border-b"></th>
              </tr>
            </thead>
            <tbody>
              {segments.map((seg) => {
                const emp = seg.hr_core_employees;
                const splitOpen = splitOpenId === seg.id;
                return (
                  <React.Fragment key={seg.id}>
                  <tr className="border-b hover:bg-[var(--shell-nav-hover-bg)]">
                    <td className="px-3 py-2 font-medium">
                      {emp ? `${emp.last_name}, ${emp.first_name}` : "—"}
                    </td>
                    <td className="px-3 py-2">{seg.hr_core_work_sessions?.work_date ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {new Date(seg.started_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                      {" – "}
                      {seg.ended_at
                        ? new Date(seg.ended_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{durationHours(seg).toFixed(2)}</td>
                    <td className="px-3 py-2">
                      <NativeSelect
                        value={pendingProject.get(seg.id) ?? ""}
                        onChange={(e) =>
                          setPendingProject(new Map(pendingProject).set(seg.id, e.target.value))
                        }
                        className="w-full min-w-[180px] rounded-[5px] border px-2 py-1 text-xs"
                      >
                        <option value="">{t("common.pleaseChoose")}</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code}: {p.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => reassign(seg.id)}
                          disabled={busyId === seg.id || !pendingProject.get(seg.id)}
                        >
                          {busyId === seg.id ? t("common.saving") : t(`${TT}.reassign`)}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => (splitOpen ? setSplitOpenId(null) : openSplit(seg))}
                          disabled={busyId === seg.id}
                        >
                          {t(`${TT}.split`)}
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {splitOpen && (
                    <tr className="border-b bg-[var(--color-neutral-100)]">
                      <td colSpan={6} className="px-3 py-2">
                        <div className="flex flex-wrap items-end gap-3">
                          <label className="text-xs">
                            <div className="mb-1 font-medium">{t(`${TT}.splitAt`)}</div>
                            <TimePicker
                              className="rounded-[5px] border px-2 py-1 text-sm"
                              value={splitTime}
                              onChange={setSplitTime}
                            />
                          </label>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => splitSegment(seg)}
                            disabled={busyId === seg.id || !splitTime}
                          >
                            {busyId === seg.id ? t("common.saving") : t(`${TT}.splitConfirm`)}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setSplitOpenId(null)}>
                            {t("common.cancel")}
                          </Button>
                          <span className="text-xs text-[var(--shell-text-muted)]">
                            {t(`${TT}.splitHint`)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
