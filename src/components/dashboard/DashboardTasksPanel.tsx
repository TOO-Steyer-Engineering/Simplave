"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { TaskCreateDialog } from "@/components/tasks/TaskCreateDialog";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_ROW_CLASS, MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { Button } from "@/components/ui/button";
import {
  isActiveTenantTaskStatus,
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskLinkOption,
} from "@/lib/tasks/tenant-tasks-types";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import { completeDashboardTask } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";

function assigneeLabel(
  userId: string | null,
  options: TenantTaskAssigneeOption[],
  t: (key: string) => string,
): string {
  if (!userId) return t("dashboard.tasks.unassigned");
  const name = options.find((o) => o.userId === userId)?.displayName ?? "";
  if (!name || isOpaqueUserIdLabel(name, userId)) return t("dashboard.tasks.unnamedUser");
  return name;
}

export function DashboardTasksPanel({
  tasks,
  assigneeOptions,
  linkOptions,
  currentUserId,
  canAssignToOthers = true,
}: {
  tasks: TenantTask[];
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  currentUserId: string;
  canAssignToOthers?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const isMobile = useIsMobile();
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;
  const tapPrimary = isMobile ? MOBILE_TAP_ROW_CLASS : undefined;
  const [pending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function complete(taskId: string) {
    setError(null);
    startTransition(async () => {
      const res = await completeDashboardTask(taskId);
      if (!res.ok) {
        setError(res.error ?? t("dashboard.tasks.errors.generic"));
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="ui-section p-4" aria-labelledby="dashboard-tasks-title">
      <TaskCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        assigneeOptions={assigneeOptions}
        linkOptions={linkOptions}
        currentUserId={currentUserId}
        canAssignToOthers={canAssignToOthers}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="dashboard-tasks-title" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("dashboard.tasks.title")}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" className={tapPrimary} onClick={() => setCreateOpen(true)}>
            {t("dashboard.tasks.add")}
          </Button>
          <Link href={Routes.tasks.root} className={shellInlineLinkClasses("text-xs")}>
            {t("dashboard.tasks.viewAll")}
          </Link>
        </div>
      </div>

      {error ? <p className="mt-2 text-sm text-[var(--status-bad-fg)]">{error}</p> : null}

      {tasks.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--shell-text-secondary)]">{t("dashboard.tasks.empty")}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {tasks.map((task) => {
            const canComplete =
              isActiveTenantTaskStatus(task.status) &&
              (task.assigneeUserId === currentUserId || task.createdBy === currentUserId);
            return (
              <li
                key={task.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[var(--shell-text-primary)]">{task.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--shell-text-muted)]">
                    {t(`dashboard.tasks.priority.${task.priority}`)}
                    {" · "}
                    {t("dashboard.tasks.assignee")}: {assigneeLabel(task.assigneeUserId, assigneeOptions, t)}
                    {task.dueDate ? ` · ${t("dashboard.tasks.due")}: ${task.dueDate}` : ""}
                  </p>
                </div>
                {canComplete ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={tapRow}
                    disabled={pending}
                    onClick={() => complete(task.id)}
                  >
                    {t("dashboard.tasks.complete")}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
