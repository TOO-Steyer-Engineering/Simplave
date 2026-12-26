"use client";

import Link from "next/link";
import { Camera } from "lucide-react";

import { PunchClockWidgetBody } from "@/components/dashboard/PunchClockWidgetBody";
import { PunchHistoryWeeks } from "@/components/dashboard/PunchHistoryWeeks";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { siteFieldHref } from "@/lib/site-field/site-field-url";
import { taskStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

export type SiteTodayEntry = {
  id: string;
  time: string;
  category: string;
  text: string;
  photoCount: number;
};

export type SiteTodayTask = {
  id: string;
  title: string;
  status: string;
  statusLabel: string;
  dueLabel: string | null;
};

function SectionHead({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between pt-2">
      <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--shell-text-muted)] uppercase">{title}</h2>
      {aside}
    </div>
  );
}

export function SiteToday({
  projectId,
  entries,
  tasks,
}: {
  projectId: string;
  entries: SiteTodayEntry[];
  tasks: SiteTodayTask[];
}) {
  const t = useT();

  return (
    <div className="flex flex-col gap-2" data-site-today>
      <div className="rounded-[8px] bg-[var(--theme-tint)] p-3">
        <PunchClockWidgetBody siteProjectId={projectId} />
        <PunchHistoryWeeks className="mt-2" />
      </div>

      <SectionHead
        title={t("siteField.todayView.diaryToday")}
        aside={
          entries.length > 0 ? (
            <Link href={siteFieldHref(projectId, "diary")} className="text-xs text-[var(--theme-link)]">
              {entries.length === 1
                ? t("siteField.todayView.entriesOne")
                : t("siteField.todayView.entries", { n: String(entries.length) })}
            </Link>
          ) : null
        }
      />
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteField.todayView.noEntries")}</p>
      ) : (
        <ul className="divide-y divide-[var(--shell-border-subtle)]">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-start gap-3 py-2 text-sm">
              <span className="w-11 shrink-0 tabular-nums text-[var(--shell-text-secondary)]">{entry.time}</span>
              <span className="min-w-0 flex-1">
                {entry.category === "obstruction" ? (
                  <Badge variant="danger" className="mr-2 align-middle">
                    {t("siteField.quick.catObstruction")}
                  </Badge>
                ) : null}
                <span className="break-words">{entry.text}</span>
              </span>
              {entry.photoCount > 0 ? (
                <span className="flex shrink-0 items-center gap-1 text-xs text-[var(--shell-text-secondary)]">
                  <Camera className="size-3.5" strokeWidth={1.5} aria-hidden />
                  {entry.photoCount}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <SectionHead
        title={t("siteField.todayView.openTasks")}
        aside={
          <Link href={siteFieldHref(projectId, "tasks")} className="text-xs text-[var(--theme-link)]">
            {t("siteField.todayView.all")}
          </Link>
        }
      />
      {tasks.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteField.todayView.noTasks")}</p>
      ) : (
        <ul className="divide-y divide-[var(--shell-border-subtle)]">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-3 py-2 text-sm">
              <Badge variant={taskStatusBadgeVariant(task.status)} aria-label={task.statusLabel} />
              <span className="min-w-0 flex-1 truncate">{task.title}</span>
              {task.dueLabel ? (
                <span className="shrink-0 text-xs text-[var(--shell-text-secondary)]">{task.dueLabel}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
