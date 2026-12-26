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
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { createTaskFromDialog } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { uploadTaskAttachment } from "@/app/(main)/dashboard/tasks/_actions/task-attachments";
import { TaskLinkFields } from "@/components/tasks/TaskLinkFields";
import { TaskPendingFilePicker } from "@/components/tasks/TaskPendingFilePicker";
import {
  formDialogControlClass,
  formDialogDatePairClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFooterClass,
  formDialogGridClass,
  formDialogPairClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TaskAssigneeSelect } from "@/components/tasks/TaskAssigneeSelect";
import { filterAssigneeOptionsForActor } from "@/lib/tasks/tenant-tasks-assignment-policy";
import { resolveTaskLinkLabel } from "@/lib/tasks/tenant-task-links";
import type { TenantTaskLinkType } from "@/lib/tasks/tenant-task-links";
import type {
  TenantTaskAssigneeOption,
  TenantTaskLinkOption,
  TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";

type FormState = {
  title: string;
  description: string;
  assigneeUserId: string;
  startDate: string;
  dueDate: string;
  priority: string;
  linkedEntityType: string;
  linkedEntityId: string;
  linkedEntityLabel: string;
};

const emptyForm = (): FormState => ({
  title: "",
  description: "",
  assigneeUserId: "",
  startDate: "",
  dueDate: "",
  priority: "normal",
  linkedEntityType: "",
  linkedEntityId: "",
  linkedEntityLabel: "",
});

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  currentUserId: string;
  canAssignToOthers: boolean;
  defaults?: {
    title?: string;
    description?: string;
    startDate?: string;
    dueDate?: string;
    priority?: "low" | "normal" | "high";
    linkedEntityType?: TenantTaskLinkType;
    linkedEntityId?: string;
    status?: TenantTaskStatus;
  };
  /** Bezugsfelder ausblenden, wenn der Kontext ihn vorgibt (z. B. Projektseite). */
  lockLink?: boolean;
  onCreated?: (taskId: string) => Promise<void>;
};

export function TaskCreateDialog({
  open,
  onOpenChange,
  assigneeOptions,
  linkOptions,
  currentUserId,
  canAssignToOthers,
  defaults,
  lockLink = false,
  onCreated,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setForm({
        ...emptyForm(),
        ...(defaults?.title ? { title: defaults.title } : {}),
        ...(defaults?.description ? { description: defaults.description } : {}),
        ...(defaults?.startDate ? { startDate: defaults.startDate } : {}),
        ...(defaults?.dueDate ? { dueDate: defaults.dueDate } : {}),
        ...(defaults?.priority ? { priority: defaults.priority } : {}),
        ...(defaults?.linkedEntityType ? { linkedEntityType: defaults.linkedEntityType } : {}),
        ...(defaults?.linkedEntityId ? { linkedEntityId: defaults.linkedEntityId } : {}),
      });
      setPendingFiles([]);
      setError(null);
    }
  }, [open, defaults]);

  function resetAndClose() {
    setForm(emptyForm());
    setPendingFiles([]);
    setError(null);
    onOpenChange(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError(t("dashboard.tasks.errors.titleRequired"));
      return;
    }

    const linkedEntityLabel = resolveTaskLinkLabel(
      form.linkedEntityType,
      form.linkedEntityId,
      form.linkedEntityLabel,
      linkOptions,
    );

    startTransition(async () => {
      const result = await createTaskFromDialog({
        title,
        description: form.description.trim() || null,
        priority: form.priority as "low" | "normal" | "high",
        startDate: form.startDate || null,
        dueDate: form.dueDate || null,
        assigneeUserId: form.assigneeUserId.trim() || null,
        linkedEntityType: (form.linkedEntityType as TenantTaskLinkType | "") || null,
        linkedEntityId: form.linkedEntityId || null,
        linkedEntityLabel,
        status: defaults?.status,
      });
      if (!result.ok) {
        const errKey =
          result.error === "assignee_forbidden"
            ? "dashboard.tasks.errors.assigneeForbidden"
            : "dashboard.tasks.errors.generic";
        setError(result.error ? t(errKey) : t("dashboard.tasks.errors.generic"));
        return;
      }

      if (result.task && onCreated) {
        try {
          await onCreated(result.task.id);
        } catch {
          setError(t("dashboard.tasks.errors.generic"));
          return;
        }
      }

      if (pendingFiles.length > 0 && result.task) {
        for (const file of pendingFiles) {
          const fd = new FormData();
          fd.set("documentId", result.task.id);
          fd.set("documentStatus", "open");
          fd.set("file", file);
          fd.set("label", file.name);
          if (file.type.startsWith("image/")) {
            fd.set("category", "receipt_scan");
          }
          await uploadTaskAttachment(fd);
        }
      }

      router.refresh();
      resetAndClose();
    });
  }

  const visibleAssignees = filterAssigneeOptionsForActor(
    assigneeOptions,
    currentUserId,
    canAssignToOthers,
  );

  return (
    <CreateSideSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange(next);
      }}
    >
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("dashboard.tasks.create.dialogTitle")}</SheetTitle>
        <SheetDescription>{t("dashboard.tasks.create.dialogDescription")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ModalDialogBody variant="form" inset="sheet">
          <div className={formDialogGridClass}>
              <label className={cn(formDialogFieldClass, "col-span-full")}>
                <Input
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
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
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  rows={3}
                />
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.assignee")}</span>
                <TaskAssigneeSelect
                  value={form.assigneeUserId}
                  onChange={(v) => setForm((p) => ({ ...p, assigneeUserId: v }))}
                  options={visibleAssignees}
                />
              </label>
              <div className={formDialogDatePairClass}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.startDate")}</span>
                  <DatePicker
                    value={form.startDate}
                    onChange={(v) => setForm((p) => ({ ...p, startDate: v }))}
                    aria-label={t("dashboard.tasks.form.startDate")}
                    placeholder="—"
                    formatSelected={(iso) => fmt.date(iso)}
                    className="w-full"
                  />
                </label>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.due")}</span>
                  <DatePicker
                    value={form.dueDate}
                    onChange={(v) => setForm((p) => ({ ...p, dueDate: v }))}
                    aria-label={t("dashboard.tasks.due")}
                    placeholder="—"
                    formatSelected={(iso) => fmt.date(iso)}
                    className="w-full"
                  />
                </label>
              </div>
              <div className={cn(formDialogPairClass, "col-span-full")}>
                <label className={formDialogFieldClass}>
                  <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.form.priority")}</span>
                  <Select
                    value={form.priority}
                    onValueChange={(next) => {
                      if (next) setForm((p) => ({ ...p, priority: next }));
                    }}
                  >
                    <SelectTrigger className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium")}>
                      <SelectValue>{t(`dashboard.tasks.priority.${form.priority}`)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent align="start" alignItemWithTrigger>
                      <SelectItem value="low">{t("dashboard.tasks.priority.low")}</SelectItem>
                      <SelectItem value="normal">{t("dashboard.tasks.priority.normal")}</SelectItem>
                      <SelectItem value="high">{t("dashboard.tasks.priority.high")}</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                {lockLink ? null : (
                  <TaskLinkFields
                    linkedEntityType={form.linkedEntityType}
                    linkedEntityId={form.linkedEntityId}
                    linkedEntityLabel={form.linkedEntityLabel}
                    onLinkedEntityTypeChange={(v) =>
                      setForm((p) => ({
                        ...p,
                        linkedEntityType: v,
                        linkedEntityId: "",
                        linkedEntityLabel: "",
                      }))
                    }
                    onLinkedEntityIdChange={(v) => setForm((p) => ({ ...p, linkedEntityId: v }))}
                    onLinkedEntityLabelChange={(v) => setForm((p) => ({ ...p, linkedEntityLabel: v }))}
                    linkOptions={linkOptions}
                  />
                )}
              </div>
              <TaskPendingFilePicker
                files={pendingFiles}
                onChange={setPendingFiles}
                disabled={isPending}
              />
            </div>
            {error ? (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </ModalDialogBody>
          <SheetFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t("common.saving") : t("dashboard.tasks.form.submit")}
            </Button>
          </SheetFooter>
        </form>
    </CreateSideSheet>
  );
}
