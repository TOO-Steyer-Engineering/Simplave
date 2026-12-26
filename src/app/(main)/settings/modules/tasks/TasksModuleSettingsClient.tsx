"use client";

import { useMemo, useState } from "react";
import { GripVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import { saveTasksModuleSettings, type TasksModuleSettingsInput } from "./actions";
import type { TasksAssignmentPolicy } from "@/lib/tasks/tenant-tasks-assignment-policy";
import {
  createTenantTaskStatus,
  deleteTenantTaskStatus,
  renameTenantTaskStatus,
  reorderTenantTaskStatuses,
} from "./status-actions";

type Props = {
  initial: TasksModuleSettingsInput;
  statuses: TenantTaskStatusCatalogRow[];
  canManageStatuses: boolean;
  taskCountsByStatus: Record<string, number>;
};

export function TasksModuleSettingsClient({
  initial,
  statuses: initialStatuses,
  canManageStatuses,
  taskCountsByStatus,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [state, setState] = useState<TasksModuleSettingsInput>(initial);
  const [statuses, setStatuses] = useState(initialStatuses);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [newStatusLabel, setNewStatusLabel] = useState("");
  const [addingStatus, setAddingStatus] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [deleteKey, setDeleteKey] = useState<string | null>(null);
  const [deleteTargetKey, setDeleteTargetKey] = useState<string>("");
  const [deleting, setDeleting] = useState(false);

  const sortedStatuses = useMemo(
    () => [...statuses].sort((a, b) => a.sortOrder - b.sortOrder),
    [statuses],
  );

  const deleteSource = deleteKey
    ? sortedStatuses.find((row) => row.statusKey === deleteKey) ?? null
    : null;
  const deleteTargetOptions = sortedStatuses.filter(
    (row) => row.statusKey !== deleteKey,
  );
  const deleteCount = deleteKey ? taskCountsByStatus[deleteKey] ?? 0 : 0;

  async function handleRename(statusKey: string, nextLabel: string, previousLabel: string) {
    const trimmed = nextLabel.trim();
    if (!trimmed || trimmed === previousLabel) return;
    const result = await renameTenantTaskStatus(statusKey, trimmed);
    if (!result.ok) return;
    setStatuses((rows) =>
      rows.map((row) => (row.statusKey === statusKey ? { ...row, label: trimmed } : row)),
    );
    router.refresh();
  }

  async function handleReorder(keysInOrder: string[]) {
    const result = await reorderTenantTaskStatuses(keysInOrder);
    if (!result.ok) return;
    setStatuses((rows) => {
      const byKey = new Map(rows.map((row) => [row.statusKey, row]));
      return keysInOrder
        .map((key, index) => {
          const row = byKey.get(key);
          return row ? { ...row, sortOrder: (index + 1) * 10 } : null;
        })
        .filter((row): row is TenantTaskStatusCatalogRow => row !== null);
    });
    router.refresh();
  }

  async function handleAddStatus() {
    const label = newStatusLabel.trim();
    if (!label) return;
    setAddingStatus(true);
    const result = await createTenantTaskStatus(label);
    setAddingStatus(false);
    if (!result.ok) return;
    setStatuses((rows) => [...rows, result.status]);
    setNewStatusLabel("");
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteKey || !deleteTargetKey) return;
    setDeleting(true);
    const result = await deleteTenantTaskStatus(deleteKey, deleteTargetKey);
    setDeleting(false);
    if (!result.ok) return;
    setStatuses((rows) => rows.filter((row) => row.statusKey !== deleteKey));
    setDeleteKey(null);
    setDeleteTargetKey("");
    router.refresh();
  }

  return (
    <>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setPending(true);
          setMsg(null);
          const r = await saveTasksModuleSettings(state);
          setPending(false);
          setMsg(r.ok ? t("settings.tasksModule.saved") : t("settings.tasksModule.error"));
          if (r.ok) router.refresh();
        }}
      >
        <div>
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
            {t("settings.tasksModule.fieldAssignmentPolicy")}
          </label>
          <select
            className="mt-1 rounded-[5px] border border-input px-2 py-1.5 text-sm dark:bg-gray-950"
            value={state.tasks_assignment_policy}
            onChange={(e) =>
              setState((s) => ({
                ...s,
                tasks_assignment_policy: e.target.value as TasksAssignmentPolicy,
              }))
            }
          >
            <option value="all_members">{t("settings.tasksModule.policyAllMembers")}</option>
            <option value="managers_assign_all">
              {t("settings.tasksModule.policyManagersAssignAll")}
            </option>
            <option value="self_only">{t("settings.tasksModule.policySelfOnly")}</option>
          </select>
          <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">
            {t(`settings.tasksModule.policyHint_${state.tasks_assignment_policy}`)}
          </p>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
            {t("settings.tasksModule.statusListTitle")}
          </h3>
          <ul className="space-y-2">
            {sortedStatuses.map((row) => (
              <li
                key={row.statusKey}
                data-status-key={row.statusKey}
                className="flex items-center gap-2 rounded-[5px] border border-input px-2 py-1.5"
                draggable={canManageStatuses}
                onDragStart={() => setDragKey(row.statusKey)}
                onDragOver={(e) => {
                  if (!canManageStatuses || !dragKey) return;
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!canManageStatuses || !dragKey || dragKey === row.statusKey) return;
                  const keys = sortedStatuses.map((s) => s.statusKey);
                  const from = keys.indexOf(dragKey);
                  const to = keys.indexOf(row.statusKey);
                  if (from < 0 || to < 0) return;
                  const next = [...keys];
                  next.splice(from, 1);
                  next.splice(to, 0, dragKey);
                  setDragKey(null);
                  void handleReorder(next);
                }}
                onDragEnd={() => setDragKey(null)}
              >
                {canManageStatuses ? (
                  <GripVertical
                    className="size-4 shrink-0 cursor-grab text-muted-foreground"
                    aria-hidden
                  />
                ) : null}
                <input
                  className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-sm focus:border-input focus:outline-none disabled:opacity-70"
                  value={row.label}
                  disabled={!canManageStatuses}
                  onChange={(e) =>
                    setStatuses((rows) =>
                      rows.map((s) =>
                        s.statusKey === row.statusKey ? { ...s, label: e.target.value } : s,
                      ),
                    )
                  }
                  onFocus={(e) => {
                    e.currentTarget.dataset.originalLabel = row.label;
                  }}
                  onBlur={(e) => {
                    const original = e.currentTarget.dataset.originalLabel ?? row.label;
                    void handleRename(row.statusKey, e.target.value, original);
                  }}
                />
                {row.kind !== "active" ? (
                  <Badge variant="secondary">{t("settings.tasksModule.statusSystem")}</Badge>
                ) : null}
                {canManageStatuses && row.kind === "active" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const fallback =
                        sortedStatuses.find((s) => s.statusKey !== row.statusKey)?.statusKey ??
                        "";
                      setDeleteKey(row.statusKey);
                      setDeleteTargetKey(fallback);
                    }}
                  >
                    {t("settings.tasksModule.statusDelete")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>

          {canManageStatuses ? (
            <div className="flex gap-2">
              <input
                className="min-w-0 flex-1 rounded-[5px] border border-input px-2 py-1.5 text-sm dark:bg-gray-950"
                placeholder={t("settings.tasksModule.statusAddPlaceholder")}
                value={newStatusLabel}
                onChange={(e) => setNewStatusLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddStatus();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                disabled={addingStatus || !newStatusLabel.trim()}
                onClick={() => void handleAddStatus()}
              >
                {t("settings.tasksModule.statusAdd")}
              </Button>
            </div>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={pending}
          className="rounded-[5px] border border-input px-3 py-1.5 text-sm font-medium"
        >
          {pending ? t("common.saving") : t("common.save")}
        </button>

        {msg ? <p className="text-sm text-[var(--shell-text-secondary)]">{msg}</p> : null}
      </form>

      <AlertDialog
        open={deleteKey !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteKey(null);
            setDeleteTargetKey("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.tasksModule.statusDeleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("settings.tasksModule.statusDeleteBody", { count: deleteCount })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteSource ? (
            <div className="space-y-2 px-4">
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
                {t("settings.tasksModule.statusTarget")}
              </label>
              <select
                className="w-full rounded-[5px] border border-input px-2 py-1.5 text-sm dark:bg-gray-950"
                value={deleteTargetKey}
                onChange={(e) => setDeleteTargetKey(e.target.value)}
              >
                {deleteTargetOptions.map((option) => (
                  <option key={option.statusKey} value={option.statusKey}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting || !deleteTargetKey}
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDelete();
              }}
            >
              {t("settings.tasksModule.statusConfirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
