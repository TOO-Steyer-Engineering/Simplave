"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { notifyPunchChanged, PUNCH_CHANGED_EVENT } from "@/lib/hr/punch-history";
import { readLastProjectId, rememberEntry, suggestEntry } from "@/lib/hr/entry-patterns";
import {
  breakFitsInside,
  readLastBreakMinutes,
  suggestBreakStart,
  writeLastBreakMinutes,
} from "@/lib/hr/last-break";
import { appToast } from "@/lib/ui/app-toast";
import { Button } from "@/components/ui/button";
import { PenLine, Play } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PunchClockSkeleton } from "@/components/ui/loading-skeletons";
import { Input } from "@/components/ui/input";
import { useLocale, useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { formDialogContentClass, formDialogFooterClass, formDialogFormClass } from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { computeWorkedMs, formatDurationMs } from "@/lib/hr/punch-clock-utils";
import {
  getPunchState,
  punchClockIn,
  punchClockOut,
  punchSwitchSegment,
  punchBookDay,
  punchManualEntryOnDate,
  type PunchHistorySegment,
  type PunchState,
  type PunchSegmentType,
  type PunchActionResult,
} from "@/app/(main)/dashboard/_actions/punch-clock";
import {
  combineLocalDateTime,
  isNetworkFailure,
  queueManualPunch,
  readPendingManualPunches,
  removePendingManualPunch,
} from "@/lib/hr/punch-offline-queue";

function localToday(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const SEGMENTS: PunchSegmentType[] = ["INTERNAL", "PROJECT", "BREAK"];

function formatTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

function segmentLabel(
  seg: Pick<PunchHistorySegment, "segment_type" | "project_id">,
  projects: PunchState["projects"],
  t: ReturnType<typeof useT>
): string {
  if (seg.segment_type === "BREAK") return t("dashboard.panels.punch.segment.BREAK");
  if (seg.segment_type === "PROJECT" && seg.project_id) {
    const project = projects.find((p) => p.id === seg.project_id);
    return project ? `${project.code} · ${project.name}` : t("dashboard.panels.punch.project");
  }
  return t("dashboard.panels.punch.segment.INTERNAL");
}

export function PunchClockWidgetBody({
  onDayTotalChange,
  siteProjectId = null,
}: {
  onDayTotalChange?: (formatted: string) => void;
  /** Baustellen-Ansicht: Zeiten laufen auf diesem Projekt, ohne zweite Projektwahl. */
  siteProjectId?: string | null;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const isMobile = useIsMobile();
  const [state, setState] = useState<PunchState | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDate, setManualDate] = useState(localToday);
  const [pendingSync, setPendingSync] = useState(0);
  const flushingRef = useRef(false);
  const [manualStart, setManualStart] = useState("08:00");
  const [manualEnd, setManualEnd] = useState("17:00");
  const [manualBreak, setManualBreak] = useState("");
  /** Leer = Vorschlag (12:00 bzw. Mitte); sonst vom Nutzer gesetzt. */
  const [manualBreakStart, setManualBreakStart] = useState("");
  const [manualProjectId, setManualProjectId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [pending, startTransition] = useTransition();

  const translateError = useCallback(
    (code: string) => {
      const key = `dashboard.panels.punch.errors.${code}`;
      const label = t(key);
      return label === key ? t("dashboard.panels.punch.errors.generic") : label;
    },
    [t]
  );

  const refresh = useCallback(async () => {
    let res: Awaited<ReturnType<typeof getPunchState>>;
    try {
      res = await getPunchState();
    } catch {
      setLoadFailed(true);
      return;
    }
    if (res.ok) {
      setLoadFailed(false);
      setState({
        today: res.today,
        session: res.session,
        segment: res.segment,
        projects: res.projects,
        segments: res.segments,
      });
      setProjectId((prev) => {
        if (siteProjectId) return siteProjectId;
        if (res.segment?.project_id) return res.segment.project_id;
        return prev ?? res.projects[0]?.id ?? null;
      });
      setManualProjectId((prev) => {
        if (siteProjectId) return siteProjectId;
        if (prev) return prev;
        // Zuletzt gebuchtes Projekt vorwählen ("" = intern), sonst das erste.
        const last = readLastProjectId();
        if (last === "") return null;
        if (last && res.projects.some((p) => p.id === last)) return last;
        return res.projects[0]?.id ?? null;
      });
    } else {
      setLoadFailed(true);
    }
  }, [siteProjectId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Änderungen aus „Meine Stunden“ (Tag bearbeitet) auch hier übernehmen.
  useEffect(() => {
    const onChanged = () => void refresh();
    window.addEventListener(PUNCH_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(PUNCH_CHANGED_EVENT, onChanged);
  }, [refresh]);

  /** Offline gespeicherte Einträge nachsenden, sobald wieder Netz da ist. */
  const flushPending = useCallback(async () => {
    if (flushingRef.current) return;
    const queued = readPendingManualPunches();
    setPendingSync(queued.length);
    if (queued.length === 0) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    flushingRef.current = true;
    let sent = 0;
    try {
      for (const entry of queued) {
        let res: PunchActionResult;
        try {
          res = await punchManualEntryOnDate({
            workDate: entry.workDate,
            startedAt: entry.startedAt,
            endedAt: entry.endedAt,
            projectId: entry.projectId,
            breakMinutes: entry.breakMinutes ?? 0,
            breakStartedAt: entry.breakStartedAt ?? null,
          });
        } catch {
          break; // Netz noch weg, später erneut
        }
        if (res.ok || res.error === "PUNCH_MANUAL_OVERLAP") {
          removePendingManualPunch(entry.id);
          if (res.ok) sent += 1;
        } else {
          removePendingManualPunch(entry.id);
          appToast.error(`${entry.workDate}: ${translateError(res.error)}`);
        }
      }
    } finally {
      flushingRef.current = false;
      setPendingSync(readPendingManualPunches().length);
    }
    if (sent > 0) {
      appToast.success(t("dashboard.panels.punch.offlineSent"));
      await refresh();
      notifyPunchChanged();
      router.refresh();
    }
  }, [refresh, t, translateError, router]);

  useEffect(() => {
    void flushPending();
    const onOnline = () => void flushPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushPending]);

  useEffect(() => {
    if (pendingSync === 0) return;
    const timer = setInterval(() => void flushPending(), 60_000);
    return () => clearInterval(timer);
  }, [pendingSync, flushPending]);

  const manualBreakMinutes = Math.max(0, Math.trunc(Number(manualBreak) || 0));
  const manualBreakStartEffective =
    manualBreakMinutes > 0
      ? manualBreakStart || suggestBreakStart(manualStart, manualEnd, manualBreakMinutes)
      : null;
  const manualNetLabel = (() => {
    const toMin = (v: string) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(v);
      return m ? Number(m[1]) * 60 + Number(m[2]) : null;
    };
    const from = toMin(manualStart);
    const to = toMin(manualEnd);
    if (from === null || to === null || to <= from) return null;
    const net = Math.max(0, to - from - (Math.trunc(Number(manualBreak)) || 0));
    return t("selfService.timesheet.manualEntry.netHours", {
      hours: (net / 60).toLocaleString(locale, { maximumFractionDigits: 2 }),
    });
  })();

  const clockedIn = state?.session !== null;

  useEffect(() => {
    if (!clockedIn) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [clockedIn]);

  useEffect(() => {
    if (!state || !onDayTotalChange) return;
    const workedMs = computeWorkedMs(state.segments, clockedIn ? now : Date.now());
    onDayTotalChange(formatDurationMs(workedMs));
  }, [state, clockedIn, now, onDayTotalChange]);

  const run = (action: () => Promise<PunchActionResult>) =>
    startTransition(async () => {
      let res: PunchActionResult;
      try {
        res = await action();
      } catch {
        appToast.error(t("dashboard.panels.punch.errors.generic"));
        return;
      }
      if (!res.ok) {
        appToast.error(translateError(res.error));
        return;
      }
      await refresh();
      notifyPunchChanged();
      router.refresh();
    });

  if (!state) {
    if (loadFailed) {
      return (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-[var(--shell-text-secondary)]">
            {t("dashboard.panels.punch.loadFailed")}
          </p>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={pending}
            onClick={() => run(async () => ({ ok: true }))}
          >
            {t("dashboard.panels.punch.retry")}
          </Button>
        </div>
      );
    }
    return <PunchClockSkeleton className="max-w-none" />;
  }

  const projectItems = state.projects.map((p) => ({
    value: p.id,
    label: `${p.code} · ${p.name}`,
  }));
  const selectedProject = state.projects.find((p) => p.id === projectId) ?? null;
  const selectedProjectLabel = selectedProject
    ? `${selectedProject.code} · ${selectedProject.name}`
    : null;
  const manualProject = state.projects.find((p) => p.id === manualProjectId) ?? null;
  const manualProjectLabel = manualProject
    ? `${manualProject.code} · ${manualProject.name}`
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="shrink-0 space-y-3">
        {pendingSync > 0 ? (
          <div className="rounded-[5px] border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
            {t("dashboard.panels.punch.pendingSync", { count: pendingSync })}
          </div>
        ) : null}
        {!clockedIn ? (
          <div className="text-sm text-[var(--shell-text-secondary)]">
            {t("dashboard.panels.punch.clockedOut")}
          </div>
        ) : null}

        {!clockedIn ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="default"
                className="w-full"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const res = await punchClockIn();
                    if (!res.ok || !siteProjectId) return res;
                    return punchSwitchSegment("PROJECT", siteProjectId);
                  })
                }
              >
                <Play aria-hidden />
                {t("dashboard.panels.punch.clockIn")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={pending}
                onClick={() => {
                  // Übliche Zeiten für dieses Projekt (Baustelle/Büro) vorschlagen.
                  const suggestion = suggestEntry(manualProjectId);
                  const last = suggestion.breakMinutes || readLastBreakMinutes();
                  setManualStart(suggestion.start);
                  setManualEnd(suggestion.end);
                  setManualBreak(last > 0 ? String(last) : "");
                  setManualBreakStart("");
                  setManualOpen(true);
                }}
              >
                <PenLine aria-hidden />
                {t("dashboard.panels.punch.manualEntry")}
              </Button>
            </div>
            <Dialog open={manualOpen} onOpenChange={setManualOpen}>
              <DialogContent className={formDialogContentClass}>
                <DialogHeader className="shrink-0">
                  <DialogTitle>{t("dashboard.panels.punch.manualEntry")}</DialogTitle>
                </DialogHeader>
                <div className={formDialogFormClass}>
                <ModalDialogBody variant="form">
                  <label className="block space-y-1.5 text-sm text-[var(--shell-text-secondary)]">
                    {t("dashboard.panels.punch.manualDate")}
                    <Input
                      type="date"
                      value={manualDate}
                      max={localToday()}
                      onChange={(e) => setManualDate(e.target.value)}
                      className="w-full"
                    />
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <label className="space-y-1.5 text-sm text-[var(--shell-text-secondary)]">
                      {t("dashboard.panels.punch.manualFrom")}
                      <Input
                        type="time"
                        value={manualStart}
                        onChange={(e) => setManualStart(e.target.value)}
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm text-[var(--shell-text-secondary)]">
                      {t("dashboard.panels.punch.manualTo")}
                      <Input
                        type="time"
                        value={manualEnd}
                        onChange={(e) => setManualEnd(e.target.value)}
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm text-[var(--shell-text-secondary)]">
                      {t("dashboard.panels.punch.manualBreak")}
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={5}
                        placeholder="0"
                        value={manualBreak}
                        onChange={(e) => setManualBreak(e.target.value)}
                        className="w-full tabular-nums"
                      />
                    </label>
                  </div>
                  {manualNetLabel || manualBreakStartEffective ? (
                    <div className="-mt-1 flex items-center justify-between gap-3">
                      <p className="m-0 text-sm text-[var(--shell-text-secondary)] tabular-nums" data-manual-entry-net>
                        {manualNetLabel}
                      </p>
                      {manualBreakStartEffective ? (
                        <label className="flex items-center gap-2 text-sm text-[var(--shell-text-secondary)]">
                          {t("dashboard.panels.punch.manualBreakFrom")}
                          <Input
                            type="time"
                            value={manualBreakStartEffective}
                            onChange={(e) => setManualBreakStart(e.target.value)}
                            className="w-28 tabular-nums"
                            data-manual-entry-break-start
                          />
                        </label>
                      ) : null}
                    </div>
                  ) : null}
                  {state.projects.length > 0 ? (
                    <label className="block space-y-1.5 text-sm text-[var(--shell-text-secondary)]">
                      {t("dashboard.panels.punch.selectProject")}
                      <Select
                        items={[
                          {
                            value: "__internal__",
                            label: t("dashboard.panels.punch.segment.INTERNAL"),
                          },
                          ...projectItems,
                        ]}
                        value={manualProjectId ?? "__internal__"}
                        onValueChange={(value) => {
                          const next = value === "__internal__" ? null : value ?? null;
                          setManualProjectId(next);
                          const suggestion = suggestEntry(next);
                          setManualStart(suggestion.start);
                          setManualEnd(suggestion.end);
                          if (suggestion.breakMinutes > 0) setManualBreak(String(suggestion.breakMinutes));
                          setManualBreakStart("");
                        }}
                      >
                        <SelectTrigger size="sm" className="w-full">
                          <SelectValue placeholder={t("dashboard.panels.punch.selectProject")}>
                            {manualProjectLabel ?? t("dashboard.panels.punch.segment.INTERNAL")}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__internal__">
                            {t("dashboard.panels.punch.segment.INTERNAL")}
                          </SelectItem>
                          {state.projects.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.code} · {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                  ) : null}
                </ModalDialogBody>
                <DialogFooter className={formDialogFooterClass}>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() => setManualOpen(false)}
                  >
                    {t("dashboard.panels.punch.manualCancel")}
                  </Button>
                  <Button
                    type="button"
                    disabled={pending || !manualDate || !manualStart || !manualEnd}
                    onClick={() =>
                      run(async () => {
                        const entry = {
                          workDate: manualDate,
                          startedAt: combineLocalDateTime(manualDate, manualStart),
                          endedAt: combineLocalDateTime(manualDate, manualEnd),
                          breakMinutes: manualBreakMinutes,
                          breakStartedAt: manualBreakStartEffective
                            ? combineLocalDateTime(manualDate, manualBreakStartEffective)
                            : null,
                          projectId:
                            manualProjectId && manualProjectId !== "__internal__"
                              ? manualProjectId
                              : null,
                        };
                        if (
                          manualBreakStartEffective &&
                          !breakFitsInside(manualStart, manualEnd, manualBreakStartEffective, manualBreakMinutes)
                        ) {
                          return { ok: false, error: "PUNCH_MANUAL_BREAK_OUTSIDE" };
                        }
                        writeLastBreakMinutes(entry.breakMinutes);
                        rememberEntry({
                          projectId: entry.projectId,
                          start: manualStart,
                          end: manualEnd,
                          breakMinutes: entry.breakMinutes,
                        });
                        const queueOffline = (): PunchActionResult => {
                          if (!queueManualPunch(entry)) {
                            return { ok: false, error: "generic" };
                          }
                          setPendingSync(readPendingManualPunches().length);
                          setManualOpen(false);
                          appToast.success(t("dashboard.panels.punch.offlineQueued"));
                          return { ok: true };
                        };
                        if (typeof navigator !== "undefined" && navigator.onLine === false) {
                          return queueOffline();
                        }
                        let res: PunchActionResult;
                        try {
                          res = await punchManualEntryOnDate(entry);
                        } catch (error) {
                          if (isNetworkFailure(error)) return queueOffline();
                          throw error;
                        }
                        if (res.ok) {
                          setManualOpen(false);
                          setManualDate(localToday());
                          setManualBreak("");
                        }
                        return res;
                      })
                    }
                  >
                    {t("dashboard.panels.punch.manualSave")}
                  </Button>
                </DialogFooter>
                </div>
              </DialogContent>
            </Dialog>
          </>
        ) : (
          <>
            <nav
              className="flex flex-wrap gap-1 rounded-[5px] border border-border bg-background/95 p-1 backdrop-blur supports-[backdrop-filter]:bg-background/80"
              aria-label={t("dashboard.panels.punch.segmentNav")}
            >
              {SEGMENTS.map((seg) => {
                const isActive = state.segment?.segment_type === seg;
                return (
                  <button
                    key={seg}
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    disabled={pending || (seg === "PROJECT" && state.projects.length === 0)}
                    className={cn(
                      "rounded-[5px] px-3 py-1.5 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
                      isActive
                        ? "bg-muted text-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                    onClick={() => {
                      if (seg === "PROJECT") {
                        if (!projectId) return;
                        run(() => punchSwitchSegment("PROJECT", projectId));
                        return;
                      }
                      run(() => punchSwitchSegment(seg, null));
                    }}
                  >
                    {t(`dashboard.panels.punch.segment.${seg}`)}
                  </button>
                );
              })}
            </nav>

            {state.segment?.segment_type === "PROJECT" && !siteProjectId ? (
              state.projects.length > 0 ? (
                <Select
                  items={projectItems}
                  value={projectId ?? undefined}
                  onValueChange={(value) => {
                    const id = value ?? null;
                    if (!id) return;
                    setProjectId(id);
                    run(() => punchSwitchSegment("PROJECT", id));
                  }}
                >
                  <SelectTrigger size="sm" className="w-full">
                    <SelectValue placeholder={t("dashboard.panels.punch.selectProject")}>
                      {selectedProjectLabel}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {state.projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-xs text-[var(--shell-text-secondary)]">
                  {t("dashboard.panels.punch.noProjects")}
                </p>
              )
            ) : null}

            <div className="flex gap-1.5">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => run(punchClockOut)}
              >
                {t("dashboard.panels.punch.clockOut")}
              </Button>
              <Button type="button" disabled={pending} onClick={() => run(punchBookDay)}>
                {t("dashboard.panels.punch.bookDay")}
              </Button>
            </div>
          </>
        )}
      </div>

      {state.segments.length > 0 && (
        <div
          className={cn(
            "min-h-0 flex-1 space-y-2 border-t border-[var(--shell-border-subtle)] pt-3",
            isMobile ? "overflow-visible" : "overflow-y-auto",
          )}
        >
          <h3 className="text-xs font-medium text-[var(--shell-text-secondary)]">
            {t("dashboard.panels.punch.historyTitle")}
          </h3>
          <ul className="space-y-1.5 text-sm">
            {state.segments.map((seg) => (
              <li key={seg.id} className="flex items-start justify-between gap-2">
                <span className="shrink-0 tabular-nums text-[var(--shell-text-secondary)]">
                  {formatTime(seg.started_at, locale)}
                  {" – "}
                  {seg.ended_at
                    ? formatTime(seg.ended_at, locale)
                    : t("dashboard.panels.punch.runningShort")}
                </span>
                <span className="min-w-0 truncate text-right">{segmentLabel(seg, state.projects, t)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
