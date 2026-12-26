"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { updateTaskFromDialog } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { TaskLinkFields } from "@/components/tasks/TaskLinkFields";
import {
  formDialogContentClass,
  formDialogControlClass,
  formDialogDatePairClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFooterClass,
  formDialogGridClass,
  formDialogPairClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { TaskAssigneeSelect } from "@/components/tasks/TaskAssigneeSelect";
import { filterAssigneeOptionsForActor } from "@/lib/tasks/tenant-tasks-assignment-policy";
import {
  isExternalTaskLinkType,
  isTextOnlyTaskLinkType,
  resolveTaskLinkLabel,
} from "@/lib/tasks/tenant-task-links";
import type { TenantTaskLinkType } from "@/lib/tasks/tenant-task-links";
import {
  displayTaskStatusLabel,
  firstActiveStatusKey,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";
import {
  type TenantTaskAssigneeOption,
  type TenantTaskFormInitial,
  type TenantTaskLinkOption,
  type TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TenantTaskFormInitial | null;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  currentUserId: string;
  canAssignToOthers: boolean;
  statuses: readonly TenantTaskStatusCatalogRow[];
};

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  assigneeOptions,
  linkOptions,
  currentUserId,
  canAssignToOthers,
  statuses,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeUserId, setAssigneeUserId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("normal");
  const [linkedEntityType, setLinkedEntityType] = useState("");
  const [linkedEntityId, setLinkedEntityId] = useState("");
  const [linkedEntityLabel, setLinkedEntityLabel] = useState("");
  const [status, setStatus] = useState(() => firstActiveStatusKey(statuses) ?? "");

  useEffect(() => {
    if (open && task) {
      setTitle(task.title);
      setDescription(task.description ?? "");
      setAssigneeUserId(task.assigneeUserId ?? "");
      setStartDate(task.startDate ?? "");
      setDueDate(task.dueDate ?? "");
      setPriority(task.priority);
      setLinkedEntityType(task.linkedEntityType ?? "");
      setLinkedEntityId(task.linkedEntityId ?? "");
      setLinkedEntityLabel(
        isTextOnlyTaskLinkType(task.linkedEntityType) ||
          isExternalTaskLinkType(task.linkedEntityType)
          ? task.linkedEntityLabel ?? ""
          : "",
      );
      setStatus(task.status);
      setError(null);
    }
  }, [open, task]);

  function resetAndClose() {
    setError(null);
    onOpenChange(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError(t("dashboard.tasks.errors.titleRequired"));
      return;
    }

    const resolvedLabel = resolveTaskLinkLabel(
      linkedEntityType,
      linkedEntityId,
      linkedEntityLabel,
      linkOptions,
    );

    startTransition(async () => {
      const result = await updateTaskFromDialog(task.id, {
        title: trimmedTitle,
        description: description.trim() || null,
        priority: priority as "low" | "normal" | "high",
        startDate: startDate || null,
        dueDate: dueDate || null,
        assigneeUserId: assigneeUserId.trim() || null,
        linkedEntityType: (linkedEntityType as TenantTaskLinkType | "") || null,
        linkedEntityId: linkedEntityId || null,
        linkedEntityLabel: resolvedLabel,
        status: status as TenantTaskStatus,
      });
      if (!result.ok) {
        const errKey =
          result.error === "assignee_forbidden"
            ? "dashboard.tasks.errors.assigneeForbidden"
            : "dashboard.tasks.errors.generic";
        setError(result.error ? t(errKey) : t("dashboard.tasks.errors.generic"));
        return;
      }
      router.refresh();
      resetAndClose();
    });
  }

  if (!task) return null;

  const visibleAssignees = filterAssigneeOptionsForActor(
    assigneeOptions,
    currentUserId,
    canAssignToOthers,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange(next);
      }}
    >
      <DialogContent className={formDialogContentClass} open={open}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("dashboard.tasks.edit.dialogTitle")}</DialogTitle>
          <DialogDescription>{task.title}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <ModalDialogBody variant="form">
            <div className={formDialogGridClass}>
              <label className={cn(formDialogFieldClass, "col-span-full")}>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={200}
                  placeholder={t("dashboard.tasks.form.titlePlaceholder")}
                  aria-label={t("dashboard.tasks.form.titlePlaceholder")}
                />
              </label>
              <label className={cn(formDialogFieldClass, "col-span-full")}>
                <span className={formDialogFieldLabelClass}>
                  {t("dashboard.tasks.form.description")}
                </span>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("common.status")}</span>
                <Select
                  value={status}
                  onValueChange={(next) => {
                    if (next) setStatus(next as typeof status);
                  }}
                >
                  <SelectTrigger className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium")}>
                    <SelectValue>{displayTaskStatusLabel(status, statuses, t)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent align="start" alignItemWithTrigger>
                    {statuses.map((row) => (
                      <SelectItem key={row.statusKey} value={row.statusKey}>
                        {displayTaskStatusLabel(row.statusKey, statuses, t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.assignee")}</span>
                <TaskAssigneeSelect
                  value={assigneeUserId}
                  onChange={setAssigneeUserId}
                  options={visibleAssignees}
                />
              </label>
              <div className={formDialogDatePairClass}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.startDate")}</span>
                  <DatePicker
                    value={startDate}
                    onChange={setStartDate}
                    aria-label={t("dashboard.tasks.form.startDate")}
                    className="w-full"
                  />
                </label>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.due")}</span>
                  <DatePicker
                    value={dueDate}
                    onChange={setDueDate}
                    aria-label={t("dashboard.tasks.due")}
                    className="w-full"
                  />
                </label>
              </div>
              <div className={cn(formDialogPairClass, "col-span-full")}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.priority")}</span>
                  <Select
                    value={priority}
                    onValueChange={(next) => {
                      if (next) setPriority(next);
                    }}
                  >
                    <SelectTrigger className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium")}>
                      <SelectValue>{t(`dashboard.tasks.priority.${priority}`)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent align="start" alignItemWithTrigger>
                      <SelectItem value="low">{t("dashboard.tasks.priority.low")}</SelectItem>
                      <SelectItem value="normal">{t("dashboard.tasks.priority.normal")}</SelectItem>
                      <SelectItem value="high">{t("dashboard.tasks.priority.high")}</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                <TaskLinkFields
                  linkedEntityType={linkedEntityType}
                  linkedEntityId={linkedEntityId}
                  linkedEntityLabel={linkedEntityLabel}
                  onLinkedEntityTypeChange={(v) => {
                    setLinkedEntityType(v);
                    setLinkedEntityId("");
                    setLinkedEntityLabel("");
                  }}
                  onLinkedEntityIdChange={setLinkedEntityId}
                  onLinkedEntityLabelChange={setLinkedEntityLabel}
                  linkOptions={linkOptions}
                />
              </div>
            </div>
            {error ? (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
