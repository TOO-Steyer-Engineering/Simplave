"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { validateManualEntry } from "@/lib/self-service/manual-entry-validation";
import { formatWorkLineLabel } from "@/lib/projects/project-work-lines";
import type { SegmentForTimesheet, TimesheetLine } from "@/lib/self-service/timesheet-types";
import { groupSegmentsByDayCustomerProject } from "@/lib/self-service/timesheet-grouping";
import { readLastProjectId, rememberEntry, suggestEntry, type EntryPattern } from "@/lib/hr/entry-patterns";
import {
  breakFitsInside,
  readLastBreakMinutes,
  suggestBreakStart,
  writeLastBreakMinutes,
} from "@/lib/hr/last-break";

const TS = "selfService.timesheet";

/** Zeitfelder wie die übrigen Eingaben: gleiche Höhe, Rahmen und Schrift. */
const TIME_FIELD_CLASS =
  "h-10 w-full justify-start rounded-[5px] border border-input bg-transparent px-3 text-sm font-normal tabular-nums";

function minutesOf(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export type ManualEntryDialogState =
  | { mode: "create"; workDate: string }
  | { mode: "edit"; workDate: string; line: TimesheetLine }
  | null;

type ProjectOption = {
  id: string;
  code: string;
  name: string;
};

type Props = {
  state: ManualEntryDialogState;
  onClose: () => void;
  employeeId: string;
  segments: SegmentForTimesheet[];
  projects: ProjectOption[];
  onSaved: () => void;
  /** Rechte Spalte neben der Eingabe (z. B. Zeiten dieser Woche, aus „Heute“). */
  aside?: React.ReactNode;
};

type ValidationCode = "END_BEFORE_START" | "BREAK_TOO_LONG" | "OVERLAP";

function toTimeInput(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function combineDateAndTime(workDate: string, time: string): string {
  const [hh, mm] = time.split(":").map((v) => parseInt(v, 10));
  const d = new Date(`${workDate}T12:00:00`);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
}

function existingIntervalsForDay(
  segments: SegmentForTimesheet[],
  workDate: string,
  excludeSessionId?: string,
): Array<{ startedAt: string; endedAt: string }> {
  return segments
    .filter(
      (segment) =>
        segment.workDate === workDate &&
        segment.endedAt != null &&
        (!excludeSessionId || segment.sessionId !== excludeSessionId),
    )
    .map((segment) => ({ startedAt: segment.startedAt, endedAt: segment.endedAt! }));
}

/** Beginn der Pause eines bestehenden Eintrags; leer, wenn sie (alt) am Ende hängt. */
function existingBreakStart(segments: SegmentForTimesheet[], line: TimesheetLine): string {
  const pause = segments.find((s) => s.sessionId === line.sessionId && s.segmentType === "BREAK");
  if (!pause) return "";
  if (pause.endedAt && line.endedAt && Date.parse(pause.endedAt) === Date.parse(line.endedAt)) return "";
  return toTimeInput(pause.startedAt);
}

/** Geladene Einträge als Muster, neueste zuerst (für Zeitvorschläge). */
function historyFromSegments(segments: SegmentForTimesheet[]): EntryPattern[] {
  const out: Array<EntryPattern & { at: string }> = [];
  for (const day of groupSegmentsByDayCustomerProject(segments)) {
    for (const customer of day.customers) {
      for (const project of customer.projects) {
        for (const line of project.lines) {
          if (line.running || !line.endedAt) continue;
          out.push({
            projectId: line.projectId ?? null,
            start: toTimeInput(line.startedAt),
            end: toTimeInput(line.endedAt),
            breakMinutes: line.breakMinutes,
            at: line.startedAt,
          });
        }
      }
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).map(({ at: _at, ...rest }) => rest);
}

function mapValidationCode(
  code: ValidationCode,
  t: (key: string) => string,
): string {
  switch (code) {
    case "END_BEFORE_START":
      return t(`${TS}.errors.endBeforeStart`);
    case "BREAK_TOO_LONG":
      return t(`${TS}.errors.breakTooLong`);
    case "OVERLAP":
      return t(`${TS}.errors.overlap`);
  }
}

function mapRpcError(message: string, t: (key: string) => string): string | null {
  if (message.includes("PUNCH_MANUAL_INVALID_RANGE")) {
    return t(`${TS}.errors.endBeforeStart`);
  }
  if (message.includes("PUNCH_MANUAL_BREAK_TOO_LONG")) {
    return t(`${TS}.errors.breakTooLong`);
  }
  if (message.includes("PUNCH_MANUAL_BREAK_OUTSIDE")) {
    return t(`${TS}.errors.breakOutside`);
  }
  if (message.includes("PROJECT_NOT_ASSIGNED")) {
    return t(`${TS}.errors.projectNotAssigned`);
  }
  if (message.includes("PUNCH_MANUAL_OVERLAP")) {
    return t(`${TS}.errors.overlap`);
  }
  if (message.includes("PUNCH_WORK_LINE")) {
    return t(`${TS}.errors.saveFailed`);
  }
  if (message.includes("PUNCH_CLOSE_NOT_OPEN") || message.includes("PUNCH_FORBIDDEN")) {
    return t(`${TS}.errors.saveFailed`);
  }
  if (message.includes("PUNCH_SEGMENT_NOT_REASSIGNABLE")) {
    return t(`${TS}.errors.saveFailed`);
  }
  return null;
}

export function ManualTimeEntryDialog({
  state,
  onClose,
  employeeId,
  segments,
  projects,
  onSaved,
  aside,
}: Props) {
  const { t } = useI18n();
  const supabaseRef = React.useRef<ReturnType<typeof createSupabaseClient> | null>(null);
  const [workDate, setWorkDate] = React.useState("");
  const [startTime, setStartTime] = React.useState("");
  const [endTime, setEndTime] = React.useState("");
  const [breakMinutes, setBreakMinutes] = React.useState("0");
  /** Leer = Vorschlag (12:00 bzw. Mitte); sonst gesetzt (vom Nutzer oder aus dem Eintrag). */
  const [breakStart, setBreakStart] = React.useState("");
  const [projectId, setProjectId] = React.useState("");
  const [workLineId, setWorkLineId] = React.useState("");
  const [workLines, setWorkLines] = React.useState<Array<{ id: string; position: number; title: string }>>(
    [],
  );
  const [note, setNote] = React.useState("");
  /** Neuer Eintrag: Zeiten von Hand geändert? Dann beim Projektwechsel nicht neu vorschlagen. */
  const timesTouchedRef = React.useRef(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const open = state != null;
  const netLabel = React.useMemo(() => {
    const from = minutesOf(startTime);
    const to = minutesOf(endTime);
    const pause = parseInt(breakMinutes || "0", 10) || 0;
    if (from === null || to === null || to <= from) return null;
    const net = Math.max(0, to - from - pause);
    const hours = (net / 60).toLocaleString("de-DE", { maximumFractionDigits: 2 });
    return t(`${TS}.manualEntry.netHours`, { hours });
  }, [startTime, endTime, breakMinutes, t]);
  const breakMinsNumber = parseInt(breakMinutes || "0", 10) || 0;
  const breakStartEffective =
    breakMinsNumber > 0 ? breakStart || suggestBreakStart(startTime, endTime, breakMinsNumber) : null;
  const isEdit = state?.mode === "edit";
  const editLine = state?.mode === "edit" ? state.line : null;
  const isPunchEdit = Boolean(isEdit && editLine && editLine.origin === "punch");
  const isPunchRunning = Boolean(isPunchEdit && editLine?.running);
  const punchTimesLocked = Boolean(isPunchEdit && !editLine?.running);

  React.useEffect(() => {
    supabaseRef.current = createSupabaseClient();
  }, []);

  React.useEffect(() => {
    if (!state) return;
    setError(null);
    setWorkDate(state.workDate);
    if (state.mode === "edit") {
      setStartTime(toTimeInput(state.line.startedAt));
      setEndTime(state.line.endedAt ? toTimeInput(state.line.endedAt) : "17:00");
      setBreakMinutes(String(state.line.breakMinutes));
      setBreakStart(existingBreakStart(segments, state.line));
      setProjectId(state.line.projectId ?? "");
      setWorkLineId(state.line.workLineId ?? "");
      setNote(state.line.note ?? "");
    } else {
      // Letztes Projekt vorwählen, Zeiten nach dem üblichen Muster dieses Projekts vorschlagen.
      const history = historyFromSegments(segments);
      const remembered = readLastProjectId();
      const candidate = remembered ?? history[0]?.projectId ?? "";
      const lastProject =
        candidate && (projects.length === 0 || projects.some((p) => p.id === candidate)) ? candidate : "";
      const suggestion = suggestEntry(lastProject || null, history);
      timesTouchedRef.current = false;
      setStartTime(suggestion.start);
      setEndTime(suggestion.end);
      setBreakMinutes(String(suggestion.breakMinutes || readLastBreakMinutes()));
      setBreakStart("");
      setProjectId(lastProject);
      setWorkLineId("");
      setNote("");
    }
    // segments nur beim Öffnen lesen, nicht bei jedem Nachladen überschreiben
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  React.useEffect(() => {
    const supabase = supabaseRef.current;
    if (!supabase || !projectId) {
      setWorkLines([]);
      return;
    }
    let cancelled = false;
    void supabase
      .from("project_work_lines")
      .select("id, position, title")
      .eq("project_id", projectId)
      .order("position", { ascending: true })
      .then(({ data }) => {
        if (cancelled) return;
        setWorkLines((data ?? []) as Array<{ id: string; position: number; title: string }>);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  function close() {
    if (busy) return;
    onClose();
  }

  async function handleSave() {
    const supabase = supabaseRef.current;
    if (!supabase || !state) return;

    if (!workDate || !startTime || !endTime) {
      setError(t("common.requiredField"));
      return;
    }

    const startedAt = combineDateAndTime(workDate, startTime);
    const endedAt = combineDateAndTime(workDate, endTime);
    const breakMins = parseInt(breakMinutes, 10);
    if (!Number.isFinite(breakMins) || breakMins < 0) {
      setError(t(`${TS}.errors.breakTooLong`));
      return;
    }
    if (
      !isPunchEdit &&
      breakStartEffective &&
      !breakFitsInside(startTime, endTime, breakStartEffective, breakMins)
    ) {
      setError(t(`${TS}.errors.breakOutside`));
      return;
    }
    const pBreakStartedAt =
      breakMins > 0 && breakStartEffective ? combineDateAndTime(workDate, breakStartEffective) : null;

    const pProjectId = projectId ? projectId : null;
    const pNote = note.trim() ? note.trim() : null;

    if (isPunchEdit && editLine) {
      if (!isPunchRunning && !pProjectId) {
        setError(t("common.requiredField"));
        return;
      }
      if (isPunchRunning) {
        const existing = existingIntervalsForDay(segments, workDate, editLine.sessionId);
        const validation = validateManualEntry(
          { startedAt, endedAt, breakMinutes: breakMins },
          existing,
        );
        if (!validation.ok) {
          setError(mapValidationCode(validation.code, t));
          return;
        }
      }

      setBusy(true);
      setError(null);
      try {
        if (isPunchRunning) {
          const { error: closeError } = await supabase.rpc("hr_punch_close_session", {
            p_session_id: editLine.sessionId,
            p_ended_at: endedAt,
          });
          if (closeError) throw closeError;
        }
        if (pProjectId) {
          const { error: reassignError } = await supabase.rpc("hr_punch_reassign_segment", {
            p_segment_id: editLine.id,
            p_project_id: pProjectId,
          });
          if (reassignError) throw reassignError;
        }
        onSaved();
        onClose();
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        setError(mapRpcError(raw, t) ?? t(`${TS}.errors.saveFailed`));
      } finally {
        setBusy(false);
      }
      return;
    }

    const existing = existingIntervalsForDay(
      segments,
      workDate,
      isEdit ? editLine?.sessionId : undefined,
    );
    const validation = validateManualEntry(
      { startedAt, endedAt, breakMinutes: breakMins },
      existing,
    );
    if (!validation.ok) {
      setError(mapValidationCode(validation.code, t));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (state.mode === "create") {
        const { error: rpcError } = await supabase.rpc("hr_punch_manual_entry", {
          p_employee_id: employeeId,
          p_work_date: workDate,
          p_started_at: startedAt,
          p_ended_at: endedAt,
          p_break_minutes: breakMins,
          p_project_id: pProjectId,
          p_note: pNote,
          p_project_work_line_id: workLineId || null,
          p_break_started_at: pBreakStartedAt,
        });
        if (rpcError) throw rpcError;
      } else {
        const { error: rpcError } = await supabase.rpc("hr_punch_manual_update", {
          p_session_id: editLine!.sessionId,
          p_started_at: startedAt,
          p_ended_at: endedAt,
          p_break_minutes: breakMins,
          p_project_id: pProjectId,
          p_note: pNote,
          p_project_work_line_id: workLineId || null,
          p_break_started_at: pBreakStartedAt,
        });
        if (rpcError) throw rpcError;
      }

      if (!isPunchEdit) {
        writeLastBreakMinutes(breakMins);
        rememberEntry({ projectId: pProjectId, start: startTime, end: endTime, breakMinutes: breakMins });
      }
      onSaved();
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setError(mapRpcError(raw, t) ?? t(`${TS}.errors.saveFailed`));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    const supabase = supabaseRef.current;
    if (!supabase || !editLine) return;

    setBusy(true);
    setError(null);
    try {
      const { error: rpcError } = await supabase.rpc("hr_punch_manual_delete", {
        p_session_id: editLine.sessionId,
      });
      if (rpcError) throw rpcError;
      onSaved();
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setError(mapRpcError(raw, t) ?? t(`${TS}.errors.deleteFailed`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className={cn(formDialogContentClass, aside ? "sm:max-w-3xl" : null)}>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t(`${TS}.manualEntry.editTitle`) : t(`${TS}.manualEntry.createTitle`)}
          </DialogTitle>
        </DialogHeader>
        <form
          className={formDialogFormClass}
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
        >
          <ModalDialogBody>
            {error ? (
              <div
                className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]"
                role="alert"
              >
                {error}
              </div>
            ) : null}
            <div className={cn(aside ? "grid gap-5 md:grid-cols-[minmax(0,1fr)_17rem]" : null)}>
            <div className="space-y-4">
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t(`${TS}.manualEntry.date`)}</span>
                <DatePicker
                  value={workDate}
                  onChange={setWorkDate}
                  disabled={busy || isEdit}
                  className="w-full"
                />
                {isEdit ? (
                  <span className="text-xs text-muted-foreground" data-manual-entry-date-locked>
                    {t(`${TS}.manualEntry.dateLockedHint`)}
                  </span>
                ) : null}
              </label>
              {/* Von, Bis und Pause in einer Zeile, gleich hoch; darunter die Arbeitszeit. */}
              <div className="grid grid-cols-3 gap-3" data-manual-entry-times>
                <label className={formDialogFieldStackClass}>
                  <span className="text-sm font-medium">{t(`${TS}.manualEntry.start`)}</span>
                  <TimePicker
                    value={startTime}
                    onChange={(v) => {
                      timesTouchedRef.current = true;
                      setStartTime(v);
                    }}
                    disabled={busy || isPunchEdit}
                    className={TIME_FIELD_CLASS}
                  />
                </label>
                <label className={formDialogFieldStackClass}>
                  <span className="text-sm font-medium">{t(`${TS}.manualEntry.end`)}</span>
                  <TimePicker
                    value={endTime}
                    onChange={(v) => {
                      timesTouchedRef.current = true;
                      setEndTime(v);
                    }}
                    disabled={busy || punchTimesLocked}
                    className={TIME_FIELD_CLASS}
                  />
                </label>
                <label className={formDialogFieldStackClass}>
                  <span className="text-sm font-medium">{t(`${TS}.manualEntry.breakShort`)}</span>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={breakMinutes}
                      onChange={(e) => {
                        timesTouchedRef.current = true;
                        setBreakMinutes(e.target.value.replace(/\D/g, "").slice(0, 3));
                      }}
                      disabled={busy || isPunchEdit}
                      className="h-10 pr-11 tabular-nums"
                      data-manual-entry-break
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                      {t(`${TS}.manualEntry.minutesUnit`)}
                    </span>
                  </div>
                </label>
              </div>
              {netLabel || (breakStartEffective && !isPunchEdit) ? (
                <div className="-mt-1 flex items-center justify-between gap-3">
                  <p className="m-0 text-sm text-muted-foreground tabular-nums" data-manual-entry-net>
                    {netLabel}
                  </p>
                  {breakStartEffective && !isPunchEdit ? (
                    <label className="flex items-center gap-2 text-sm">
                      <span className="font-medium">{t(`${TS}.manualEntry.breakFrom`)}</span>
                      <TimePicker
                        value={breakStartEffective}
                        onChange={setBreakStart}
                        disabled={busy}
                        className={cn(TIME_FIELD_CLASS, "w-28")}
                      />
                    </label>
                  ) : null}
                </div>
              ) : null}
              {isPunchEdit ? (
                <p className="-mt-1 text-xs text-muted-foreground">{t(`${TS}.manualEntry.punchLockedHint`)}</p>
              ) : null}
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t(`${TS}.manualEntry.project`)}</span>
                <NativeSelect
                  value={projectId}
                  onChange={(e) => {
                    setProjectId(e.target.value);
                    setWorkLineId("");
                    if (state?.mode === "create" && !timesTouchedRef.current) {
                      const suggestion = suggestEntry(e.target.value || null, historyFromSegments(segments));
                      setStartTime(suggestion.start);
                      setEndTime(suggestion.end);
                      if (suggestion.breakMinutes > 0) setBreakMinutes(String(suggestion.breakMinutes));
                      setBreakStart("");
                    }
                  }}
                  disabled={busy}
                >
                  <option value="">{t("selfService.punch.internal")}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code}: {p.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              {projectId && !isPunchEdit ? (
                <label className={formDialogFieldStackClass}>
                  <span className="text-sm font-medium">{t(`${TS}.manualEntry.workLine`)}</span>
                  <NativeSelect
                    value={workLineId}
                    onChange={(e) => setWorkLineId(e.target.value)}
                    disabled={busy}
                  >
                    <option value="">{t(`${TS}.manualEntry.noWorkLine`)}</option>
                    {workLines.map((line) => (
                      <option key={line.id} value={line.id}>
                        {formatWorkLineLabel(line)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              ) : null}
              <label className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t(`${TS}.manualEntry.note`)}</span>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={busy || isPunchEdit}
                  rows={3}
                />
              </label>
            </div>
            {aside ? (
              <aside
                className="min-w-0 border-t border-[var(--shell-border-subtle)] pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5"
                data-manual-entry-aside
              >
                {aside}
              </aside>
            ) : null}
            </div>
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" size="sm" onClick={close} disabled={busy}>
                {t("common.cancel")}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                {isEdit && !isPunchEdit ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => void handleDelete()}
                    disabled={busy}
                  >
                    {t("common.delete")}
                  </Button>
                ) : null}
                <Button type="submit" size="sm" disabled={busy}>
                  {busy ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
