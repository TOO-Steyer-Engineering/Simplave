"use client";

import Link from "next/link";

import { buttonClasses } from "@/components/ui/button-classes";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { formatBytes } from "@/lib/backup/format-bytes";
import type { BackupSettings } from "@/lib/backup/settings.server";

import { deleteBackupAction, runBackupNowAction, saveBackupSettingsAction } from "./actions";

type JobRow = {
  id: string;
  trigger: "manual" | "scheduled";
  status: "pending" | "running" | "completed" | "failed";
  startedAt: string;
  fileRef: string | null;
  bytes: number | null;
  sha256: string | null;
  errorMessage: string | null;
};

type Props = {
  settings: BackupSettings;
  jobs: JobRow[];
  storedFileNames: string[];
  nextRunIso: string | null;
  overdue: boolean;
  /** Übersetzte Rückmeldung aus `?ok=…` (Task-11-Fix: sonst bleibt jede Aktion unsichtbar). */
  feedbackOkMessage: string | null;
  /** Übersetzte Rückmeldung aus `?error=…` (Task-11-Fix: sonst bleibt jede Aktion unsichtbar). */
  feedbackErrorMessage: string | null;
};

export function BackupsClient({
  settings,
  jobs,
  storedFileNames,
  nextRunIso,
  overdue,
  feedbackOkMessage,
  feedbackErrorMessage,
}: Props) {
  const t = useT();
  const latestJob = jobs[0] ?? null;

  return (
    <div className="space-y-6">
      {feedbackErrorMessage ? (
        <div className="ui-callout ui-callout-amber">
          <p className="text-sm">{feedbackErrorMessage}</p>
        </div>
      ) : null}
      {feedbackOkMessage ? (
        <div className="ui-callout ui-callout-emerald">
          <p className="text-sm">{feedbackOkMessage}</p>
        </div>
      ) : null}

      <div className="ui-section p-4">
        <h2 className="font-medium mb-2">{t("backup.status.title")}</h2>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-sm">
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("backup.status.lastRun")}</dt>
            <dd>
              {latestJob
                ? `${new Date(latestJob.startedAt).toLocaleString()} · ${t(`backup.state.${latestJob.status}`)}`
                : t("backup.status.never")}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("backup.status.nextRun")}</dt>
            <dd>{nextRunIso ? new Date(nextRunIso).toLocaleString() : t("backup.status.automaticOff")}</dd>
          </div>
        </dl>

        {overdue ? (
          <div className="ui-callout mt-3">
            <p className="text-sm">{t("backup.status.overdue")}</p>
          </div>
        ) : null}

        {latestJob?.status === "failed" ? (
          <div className="ui-callout mt-3">
            <p className="text-sm">{t("backup.status.failed")}</p>
            {latestJob.errorMessage ? (
              <p className="mt-1 text-sm ui-text-secondary">{latestJob.errorMessage}</p>
            ) : null}
            <Link
              href={Routes.settings.dataHosting.status}
              className={`${buttonClasses({ variant: "outline", size: "sm" })} mt-2`}
            >
              {t("backup.status.openSystemStatus")}
            </Link>
          </div>
        ) : null}

        <form action={runBackupNowAction} className="mt-3">
          <button type="submit" className={buttonClasses({ variant: "default", size: "sm" })}>
            {t("backup.run.now")}
          </button>
        </form>
      </div>

      <form action={saveBackupSettingsAction} className="ui-section p-4 space-y-4">
        <h2 className="font-medium">{t("backup.settings.title")}</h2>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={settings.enabled}
            className="size-4 rounded-[5px] border border-input"
          />
          {t("backup.settings.enabled")}
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="backup-frequency">{t("backup.settings.frequency")}</FieldLabel>
            <NativeSelect id="backup-frequency" name="frequency" defaultValue={settings.frequency}>
              <option value="daily">{t("backup.settings.daily")}</option>
              <option value="weekly">{t("backup.settings.weekly")}</option>
            </NativeSelect>
          </Field>

          <Field>
            <FieldLabel htmlFor="backup-time-of-day">{t("backup.settings.timeOfDay")}</FieldLabel>
            <Input
              id="backup-time-of-day"
              type="time"
              name="time_of_day"
              defaultValue={settings.timeOfDay}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="backup-weekday">{t("backup.settings.weekday")}</FieldLabel>
            <NativeSelect id="backup-weekday" name="weekday" defaultValue={String(settings.weekday ?? 1)}>
              {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                <option key={day} value={day}>
                  {t(`backup.weekdayName.${day}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="backup-target-path">{t("backup.settings.targetPath")}</FieldLabel>
          <Input
            id="backup-target-path"
            type="text"
            name="target_path"
            defaultValue={settings.targetPath ?? ""}
            placeholder="/var/backups/easyerp"
          />
          <FieldDescription>{t("backup.settings.targetPathHint")}</FieldDescription>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="backup-keep-count">{t("backup.settings.keepCount")}</FieldLabel>
            <Input
              id="backup-keep-count"
              type="number"
              name="keep_count"
              min={0}
              defaultValue={settings.keepCount}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="backup-keep-days">{t("backup.settings.keepDays")}</FieldLabel>
            <Input
              id="backup-keep-days"
              type="number"
              name="keep_days"
              min={0}
              defaultValue={settings.keepDays}
            />
          </Field>
        </div>
        <p className="text-xs text-[var(--shell-text-muted)]">{t("backup.settings.unlimitedHint")}</p>

        <button type="submit" className={buttonClasses({ variant: "default", size: "sm" })}>
          {t("backup.settings.save")}
        </button>
      </form>

      <div className="ui-section p-4">
        <h2 className="font-medium mb-2">{t("backup.list.title")}</h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-muted)]">{t("backup.list.empty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="py-2">{t("backup.list.createdAt")}</th>
                  <th className="py-2">{t("backup.list.trigger")}</th>
                  <th className="py-2">{t("backup.list.state")}</th>
                  <th className="py-2">{t("backup.list.size")}</th>
                  <th className="py-2">{t("backup.list.checksum")}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const exists = job.fileRef != null && storedFileNames.includes(job.fileRef);
                  return (
                    <tr key={job.id} className="border-b last:border-0">
                      <td className="py-2">{new Date(job.startedAt).toLocaleString()}</td>
                      <td className="py-2">{t(`backup.trigger.${job.trigger}`)}</td>
                      <td className="py-2">{t(`backup.state.${job.status}`)}</td>
                      <td className="py-2">{formatBytes(job.bytes)}</td>
                      <td className="py-2 font-mono text-xs">{job.sha256 ? job.sha256.slice(0, 12) : "—"}</td>
                      <td className="py-2 text-right">
                        {exists ? (
                          <span className="inline-flex gap-2">
                            <Link
                              href={`${Routes.settings.dataHosting.backups}/download/${job.fileRef}`}
                              className={buttonClasses({ variant: "outline", size: "sm" })}
                            >
                              {t("backup.list.download")}
                            </Link>
                            <form
                              action={deleteBackupAction}
                              onSubmit={(e) => {
                                if (!confirm(t("backup.list.deleteConfirm"))) e.preventDefault();
                              }}
                            >
                              <input type="hidden" name="file_name" value={job.fileRef ?? ""} />
                              <button type="submit" className={buttonClasses({ variant: "outline", size: "sm" })}>
                                {t("backup.list.delete")}
                              </button>
                            </form>
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
