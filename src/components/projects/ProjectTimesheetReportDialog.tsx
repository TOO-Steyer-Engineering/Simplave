"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { completeRow, type TimesheetReportRow } from "@/lib/hr/timesheet-report/parse";
import { appToast } from "@/lib/ui/app-toast";
import {
  formDialogContentClass,
  formDialogControlClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import {
  analyzeTimesheetReport,
  saveTimesheetReport,
} from "@/app/(main)/dashboard/projects/_actions/timesheet-report";

const R = "projects.view.timeEntries.report";

export type TimesheetReportMember = { id: string; label: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  members: TimesheetReportMember[];
  onSaved: () => void;
};

function emptyRow(): TimesheetReportRow {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    start: null,
    end: null,
    breakMinutes: 0,
    hours: 0,
    note: null,
  };
}

/** Stundenbericht von Fremdpersonal (PDF/Foto) einlesen, prüfen und aufs Projekt buchen. */
export function ProjectTimesheetReportDialog({ open, onOpenChange, projectId, members, onSaved }: Props) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<TimesheetReportRow[] | null>(null);
  const [employeeId, setEmployeeId] = useState("");
  const [personName, setPersonName] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setFile(null);
    setRows(null);
    setEmployeeId("");
    setPersonName(null);
    setHint(null);
    setError(null);
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  function errorText(code: string): string {
    const key = `${R}.errors.${code}`;
    const label = t(key);
    return label === key ? t(`${R}.errors.failed`) : label;
  }

  function analyze() {
    if (!file) return;
    setError(null);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("file", file);
      try {
        const res = await analyzeTimesheetReport(fd);
        if (!res.ok) {
          setError(errorText(res.error));
          return;
        }
        setRows(res.rows.length > 0 ? res.rows : [emptyRow()]);
        setPersonName(res.personName);
        setEmployeeId(res.suggestedEmployeeId ?? "");
        setHint(
          res.rows.length === 0
            ? t(`${R}.noRowsFound`)
            : res.source === "text"
              ? t(`${R}.textSearchHint`)
              : null,
        );
      } catch {
        setError(errorText("failed"));
      }
    });
  }

  function updateRow(index: number, patch: Partial<TimesheetReportRow>) {
    setRows((current) => {
      if (!current) return current;
      const next = [...current];
      const merged = { ...next[index]!, ...patch };
      // Stunden neu rechnen, wenn Zeiten oder Pause geändert wurden.
      next[index] = "hours" in patch ? merged : completeRow({ ...merged, hours: 0 });
      return next;
    });
  }

  function save() {
    if (!rows || !employeeId) return;
    setError(null);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("projectId", projectId);
      fd.set("employeeId", employeeId);
      fd.set("rows", JSON.stringify(rows));
      if (file) fd.set("file", file);
      try {
        const res = await saveTimesheetReport(fd);
        if (!res.ok) {
          setError(errorText(res.error));
          return;
        }
        appToast.success(t(`${R}.saved`, { count: String(res.saved) }));
        if (res.skipped.length > 0) {
          appToast.error(t(`${R}.skipped`, { dates: res.skipped.join(", ") }));
        }
        onSaved();
        handleOpenChange(false);
      } catch {
        setError(errorText("failed"));
      }
    });
  }

  const total = (rows ?? []).reduce((sum, r) => sum + (r.hours || 0), 0);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={`${formDialogContentClass} sm:max-w-3xl`}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t(`${R}.title`)}</DialogTitle>
          <DialogDescription>{t(`${R}.description`)}</DialogDescription>
        </DialogHeader>
        <div className={formDialogFormClass}>
          <ModalDialogBody variant="form">
            {rows === null ? (
              <div className={formDialogFieldStackClass}>
                <label htmlFor="ts-report-file" className="text-sm font-medium">
                  {t(`${R}.file`)}
                </label>
                <Input
                  id="ts-report-file"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  disabled={pending}
                  className={formDialogControlClass}
                />
                <p className="text-xs text-muted-foreground">{t(`${R}.fileHint`)}</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className={formDialogFieldStackClass}>
                  <label htmlFor="ts-report-employee" className="text-sm font-medium">
                    {t(`${R}.person`)}
                  </label>
                  <NativeSelect
                    id="ts-report-employee"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className={formDialogControlClass}
                    disabled={pending}
                  >
                    <option value="">{t(`${R}.selectPerson`)}</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </NativeSelect>
                  {personName ? (
                    <p className="text-xs text-muted-foreground">{t(`${R}.nameOnSheet`, { name: personName })}</p>
                  ) : null}
                  {members.length === 0 ? (
                    <p className="text-xs text-muted-foreground">{t(`${R}.noMembers`)}</p>
                  ) : null}
                </div>
                {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
                <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead className="bg-muted text-left text-xs">
                      <tr>
                        <th className="px-2 py-1 font-medium">{t(`${R}.colDate`)}</th>
                        <th className="px-2 py-1 font-medium">{t(`${R}.colFrom`)}</th>
                        <th className="px-2 py-1 font-medium">{t(`${R}.colTo`)}</th>
                        <th className="px-2 py-1 font-medium">{t(`${R}.colBreak`)}</th>
                        <th className="px-2 py-1 font-medium">{t(`${R}.colHours`)}</th>
                        <th className="px-2 py-1" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr key={index} className="border-t border-[var(--shell-border-subtle)]">
                          <td className="px-1 py-1">
                            <Input
                              type="date"
                              value={row.date}
                              onChange={(e) => updateRow(index, { date: e.target.value })}
                              className="h-8"
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              type="time"
                              value={row.start ?? ""}
                              onChange={(e) => updateRow(index, { start: e.target.value || null })}
                              className="h-8"
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              type="time"
                              value={row.end ?? ""}
                              onChange={(e) => updateRow(index, { end: e.target.value || null })}
                              className="h-8"
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              type="number"
                              min={0}
                              step={5}
                              value={row.breakMinutes}
                              onChange={(e) => updateRow(index, { breakMinutes: Number(e.target.value) || 0 })}
                              className="h-8 w-20"
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              type="number"
                              min={0}
                              max={24}
                              step={0.25}
                              value={row.hours}
                              onChange={(e) => updateRow(index, { hours: Number(e.target.value) || 0 })}
                              className="h-8 w-20"
                            />
                          </td>
                          <td className="px-1 py-1 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t(`${R}.removeRow`)}
                              onClick={() => setRows((current) => current?.filter((_, i) => i !== index) ?? null)}
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRows((current) => [...(current ?? []), emptyRow()])}
                  >
                    <Plus aria-hidden />
                    {t(`${R}.addRow`)}
                  </Button>
                  <span className="text-sm font-medium tabular-nums">
                    {t(`${R}.total`, { hours: total.toFixed(2) })}
                  </span>
                </div>
              </div>
            )}
            {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={pending}>
              {t("common.cancel")}
            </Button>
            {rows === null ? (
              <Button type="button" onClick={analyze} disabled={pending || !file}>
                {pending ? t(`${R}.reading`) : t(`${R}.read`)}
              </Button>
            ) : (
              <Button type="button" onClick={save} disabled={pending || !employeeId || rows.length === 0}>
                {t(`${R}.save`)}
              </Button>
            )}
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
