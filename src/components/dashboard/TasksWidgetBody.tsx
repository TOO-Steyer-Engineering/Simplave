"use client";
import { Input } from "@/components/ui/input";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_ROW_CLASS, MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { Button } from "@/components/ui/button";
import type { ChartType } from "@/lib/dashboard/metric-types";
import {
  isActiveTenantTaskStatus,
  type TenantTask,
  type TenantTaskAssigneeOption,
} from "@/lib/tasks/tenant-tasks-types";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import { completeDashboardTask, createDashboardTask } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { cn } from "@/lib/utils";

function assigneeLabel(
  userId: string | null,
  options: TenantTaskAssigneeOption[],
  t: (key: string) => string
): string {
  if (!userId) return t("dashboard.tasks.unassigned");
  const name = options.find((o) => o.userId === userId)?.displayName ?? "";
  if (!name || isOpaqueUserIdLabel(name, userId)) return t("dashboard.tasks.unnamedUser");
  return name;
}

export function TasksWidgetBody({
  tasks,
  assigneeOptions,
  currentUserId,
  layout,
  compact,
}: {
  tasks: TenantTask[];
  assigneeOptions: TenantTaskAssigneeOption[];
  currentUserId: string;
  layout: ChartType;
  compact?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const isMobile = useIsMobile();
  const tapPrimary = isMobile ? MOBILE_TAP_ROW_CLASS : undefined;
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;
  const [pending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [visibleTasks, setVisibleTasks] = useState(tasks);
  const [error, setError] = useState<string | null>(null);
  const isGrid = layout === "grid";

  useEffect(() => {
    setVisibleTasks(tasks);
  }, [tasks]);

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) {
        setError(res.error ?? t("dashboard.tasks.errors.generic"));
        return;
      }
      router.refresh();
    });
  }

  function complete(taskId: string) {
    const previous = visibleTasks;
    setVisibleTasks((current) => current.filter((task) => task.id !== taskId));
    setError(null);
    startTransition(async () => {
      const res = await completeDashboardTask(taskId);
      if (!res.ok) {
        setVisibleTasks(previous);
        setError(res.error ?? t("dashboard.tasks.errors.generic"));
        return;
      }
      router.refresh();
    });
  }

  if (visibleTasks.length === 0 && !showForm) {
    return (
      <div className="space-y-2">
        {error ? <p className="text-sm text-[var(--status-bad-fg)]">{error}</p> : null}
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.tasks.empty")}</p>
        {!compact ? (
          <Button type="button" variant="outline" size="sm" className={tapPrimary} onClick={() => setShowForm(true)}>
            {t("dashboard.tasks.add")}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!compact ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="xs" className={tapPrimary} onClick={() => setShowForm((v) => !v)}>
            {showForm ? t("dashboard.tasks.hideForm") : t("dashboard.tasks.add")}
          </Button>
          <Link href={Routes.tasks.root} className={shellInlineLinkClasses("text-xs")}>
            {t("dashboard.tasks.viewAll")}
          </Link>
        </div>
      ) : null}

      {error ? <p className="text-sm text-[var(--status-bad-fg)]">{error}</p> : null}

      {showForm ? (
        <form
          className="grid gap-2 sm:grid-cols-2"
          action={(fd) => run(() => createDashboardTask(fd))}
        >
          <label className="sm:col-span-2 block text-sm">
            <Input
              name="title"
              required
              maxLength={200}
              placeholder={t("dashboard.tasks.form.titlePlaceholder")} className="w-full border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]"
             />
          </label>
          <input type="hidden" name="priority" value="normal" />
          <Button type="submit" size="xs" disabled={pending} className={cn("sm:col-span-2 w-fit", tapRow)}>
            {pending ? t("common.saving") : t("dashboard.tasks.form.submit")}
          </Button>
        </form>
      ) : null}

      <ul className={isGrid ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "space-y-2"}>
        {visibleTasks.map((task) => {
          const canComplete =
            isActiveTenantTaskStatus(task.status) &&
            (task.assigneeUserId === currentUserId || task.createdBy === currentUserId);
          return (
            <li
              key={task.id}
              className="flex items-start justify-between gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--shell-text-primary)]">{task.title}</p>
                <p className="mt-0.5 truncate text-xs text-[var(--shell-text-secondary)]">
                  {assigneeLabel(task.assigneeUserId, assigneeOptions, t)}
                  {task.dueDate ? ` · ${task.dueDate}` : ""}
                </p>
              </div>
              {canComplete ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={pending}
                  className={cn("shrink-0", tapRow)}
                  onClick={() => complete(task.id)}
                >
                  {t("dashboard.tasks.complete")}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
