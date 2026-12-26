"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Copy } from "lucide-react";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import { TaskAssigneeSelect } from "@/components/tasks/TaskAssigneeSelect";
import { TaskLinkFields } from "@/components/tasks/TaskLinkFields";
import { TaskTagsEditor } from "@/components/tasks/TaskTagsEditor";
import { TaskStatusSelectItems } from "@/components/tasks/TaskStatusSelectItems";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { appToast } from "@/lib/ui/app-toast";
import { formDialogControlClass, formDialogFieldLabelClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import {
  createTaskFromDialog,
  patchTenantTaskCell,
  updateTaskFromDialog,
  type TenantTaskCellPatch,
} from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import {
  loadTaskViewPayload,
  removeTaskAttachment,
  replaceTaskAttachment,
  uploadTaskAttachment,
  uploadTaskAttachments,
} from "@/app/(main)/dashboard/tasks/_actions/task-attachments";
import { reportTaskAttachmentBatch, taskAttachmentsFormData } from "@/lib/tasks/task-attachment-batch";
import { filterAssigneeOptionsForActor } from "@/lib/tasks/tenant-tasks-assignment-policy";
import {
  resolveTaskLinkLabel,
  type TenantTaskLinkType,
} from "@/lib/tasks/tenant-task-links";
import {
  draftToCreateInput,
  emptyTaskPeekDraft,
  titleCommitCreatesTask,
  type TaskPeekDraft,
} from "@/lib/tasks/task-peek-draft";
import { taskShareHref } from "@/lib/tasks/task-share-url";
import {
  displayTaskStatusLabel,
  firstActiveStatusKey,
  type TenantTaskStatusCatalogRow,
} from "@/lib/tasks/tenant-task-status-catalog";
import {
  isActiveTenantTaskStatus,
  type TenantTask,
  type TenantTaskAssigneeOption,
  type TenantTaskFormInitial,
  type TenantTaskLinkOption,
  type TenantTaskPriority,
  type TenantTaskStatus,
} from "@/lib/tasks/tenant-tasks-types";

export type TaskPeekState =
  | { mode: "closed" }
  | { mode: "draft"; status?: TenantTaskStatus }
  | { mode: "task"; id: string };

type TaskPeekSheetProps = {
  state: TaskPeekState;
  onClose: () => void;
  onOpenedTask: (taskId: string) => void;
  task: TenantTaskFormInitial | null;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  currentUserId: string;
  canAssignToOthers: boolean;
  canEdit: boolean;
  lockLink?: boolean;
  createDefaults?: Partial<
    Pick<TaskPeekDraft, "linkedEntityType" | "linkedEntityId" | "linkedEntityLabel" | "status">
  >;
  tagSuggestions?: string[];
  onCreated?: (taskId: string) => Promise<void>;
  onTaskMutated?: (task: TenantTask) => void;
  statuses: readonly TenantTaskStatusCatalogRow[];
  statusCounts?: Record<string, number>;
};

const PRIORITY_VALUES = ["low", "normal", "high"] as const;

function formFromTask(task: TenantTaskFormInitial): TaskPeekDraft {
  return {
    title: task.title,
    description: task.description ?? "",
    status: task.status,
    priority: task.priority,
    startDate: task.startDate ?? "",
    dueDate: task.dueDate ?? "",
    assigneeUserId: task.assigneeUserId ?? "",
    linkedEntityType: task.linkedEntityType ?? "",
    linkedEntityId: task.linkedEntityId,
    linkedEntityLabel: task.linkedEntityLabel,
  };
}

function toastTaskError(t: (key: string) => string, error?: string) {
  const key =
    error === "assignee_forbidden"
      ? "dashboard.tasks.errors.assigneeForbidden"
      : "dashboard.tasks.errors.generic";
  appToast.error(t(key));
}

export function TaskPeekTitleField({
  value,
  onChange,
  onCommit,
  disabled,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
  disabled?: boolean;
  placeholder: string;
}) {
  return (
    <Input
      data-testid="task-peek"
      className="text-lg font-medium"
      value={value}
      disabled={disabled}
      maxLength={200}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onBlur={(event) => onCommit(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        onCommit(event.currentTarget.value);
      }}
    />
  );
}

export function TaskPeekSheet({
  state,
  onClose,
  onOpenedTask,
  task,
  assigneeOptions,
  linkOptions,
  currentUserId,
  canAssignToOthers,
  canEdit,
  lockLink = false,
  createDefaults,
  tagSuggestions = [],
  onCreated,
  onTaskMutated,
  statuses,
  statusCounts,
}: TaskPeekSheetProps) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const open = state.mode !== "closed";
  const isDraft = state.mode === "draft";
  const draftStatus = state.mode === "draft" ? state.status : undefined;
  const [form, setForm] = useState<TaskPeekDraft>(() => emptyTaskPeekDraft());
  const formRef = useRef(form);
  formRef.current = form;
  const createInFlight = useRef(false);
  const openedFromDraftRef = useRef(false);
  const [, startAttachmentTransition] = useTransition();
  const attachmentLoadGen = useRef(0);
  const [attachmentPayload, setAttachmentPayload] = useState<Awaited<
    ReturnType<typeof loadTaskViewPayload>
  > | null>(null);
  const [tagsValue, setTagsValue] = useState<string[]>([]);
  const tagsValueRef = useRef(tagsValue);
  tagsValueRef.current = tagsValue;
  const taskId = task?.id;

  const reloadAttachments = useCallback((taskId: string) => {
    const gen = ++attachmentLoadGen.current;
    startAttachmentTransition(async () => {
      const res = await loadTaskViewPayload(taskId);
      if (gen !== attachmentLoadGen.current) return;
      setAttachmentPayload(res);
    });
  }, []);

  useEffect(() => {
    if (state.mode === "task" && task?.id) {
      setAttachmentPayload(null);
      reloadAttachments(task.id);
    } else {
      setAttachmentPayload(null);
    }
  }, [state.mode, task?.id, reloadAttachments]);

  useEffect(() => {
    if (state.mode === "task" && task) {
      setTagsValue(task.tags);
    } else {
      setTagsValue([]);
    }
    // Tags nur beim Aufgabenwechsel laden, nicht bei jeder Cache-Identität.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- task keyed by id
  }, [state.mode, taskId]);

  useEffect(() => {
    if (state.mode !== "draft") return;
    setForm(
      emptyTaskPeekDraft({
        status: draftStatus ?? createDefaults?.status,
        linkedEntityType: createDefaults?.linkedEntityType,
        linkedEntityId: createDefaults?.linkedEntityId,
        linkedEntityLabel: createDefaults?.linkedEntityLabel,
      }),
    );
  }, [
    state.mode,
    draftStatus,
    createDefaults?.status,
    createDefaults?.linkedEntityType,
    createDefaults?.linkedEntityId,
    createDefaults?.linkedEntityLabel,
  ]);

  useEffect(() => {
    if (state.mode !== "task" || !taskId || !task) return;
    setForm((prev) => {
      if (openedFromDraftRef.current) {
        openedFromDraftRef.current = false;
        return {
          ...formFromTask(task),
          title: prev.title.trim() ? prev.title : task.title,
          description: prev.description,
          status: prev.status ?? task.status,
          priority: prev.priority,
          startDate: prev.startDate,
          dueDate: prev.dueDate,
          assigneeUserId: prev.assigneeUserId,
          linkedEntityType: prev.linkedEntityType,
          linkedEntityId: prev.linkedEntityId,
          linkedEntityLabel: prev.linkedEntityLabel,
        };
      }
      return formFromTask(task);
    });
    // Nur bei Aufgabenwechsel hydrieren — sonst überschreibt eine neue
    // Objektidentität nach Cache-Updates ungespeicherte Titel/Beschreibung.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- task keyed by id
  }, [state.mode, taskId]);

  const visibleAssignees = filterAssigneeOptionsForActor(
    assigneeOptions,
    currentUserId,
    canAssignToOthers,
  );

  function toastPatchFailure(error?: string) {
    toastTaskError(t, error);
  }

  async function persistCell(patch: TenantTaskCellPatch, revert: TaskPeekDraft) {
    if (state.mode !== "task" || !task) return;
    const result = await patchTenantTaskCell(task.id, patch);
    if (!result.ok) {
      toastPatchFailure(result.error);
      setForm(revert);
      return;
    }
    onTaskMutated?.(result.task);
  }

  const fieldsEnabled = canEdit || isDraft || (state.mode === "task" && !task);

  function applyDraftOrPatch(
    next: TaskPeekDraft,
    cellPatch?: TenantTaskCellPatch,
  ) {
    if (!fieldsEnabled) return;
    const revert = formRef.current;
    setForm(next);
    if (state.mode === "task" && task && cellPatch) {
      void persistCell(cellPatch, revert);
    }
  }

  async function commitTitle(rawTitle: string) {
    const next = { ...formRef.current, title: rawTitle };
    setForm(next);

    if (isDraft) {
      if (!titleCommitCreatesTask(rawTitle)) return;
      if (createInFlight.current) return;
      createInFlight.current = true;
      try {
        const result = await createTaskFromDialog(draftToCreateInput(next));
        if (!result.ok) {
          toastPatchFailure(result.error);
          return;
        }
        openedFromDraftRef.current = true;
        onTaskMutated?.(result.task);
        await onCreated?.(result.task.id);
        const snapshot = formRef.current;
        onOpenedTask(result.task.id);
        const description = snapshot.description.trim() || null;
        if (description) {
          const update = await updateTaskFromDialog(result.task.id, {
            title: snapshot.title.trim() || result.task.title,
            description,
          });
          if (update.ok) onTaskMutated?.(update.task);
        }
      } finally {
        createInFlight.current = false;
      }
      return;
    }

    if (state.mode !== "task" || !task || !canEdit) return;
    const trimmed = rawTitle.trim();
    if (!trimmed) {
      appToast.error(t("dashboard.tasks.errors.titleRequired"));
      setForm((prev) => ({ ...prev, title: task.title }));
      return;
    }
    if (trimmed === task.title) return;
    const result = await updateTaskFromDialog(task.id, { title: trimmed });
    if (!result.ok) {
      toastPatchFailure(result.error);
      setForm((prev) => ({ ...prev, title: task.title }));
      return;
    }
    onTaskMutated?.(result.task);
  }

  async function commitDescription() {
    if (state.mode !== "task" || !task || !canEdit) return;
    const description = formRef.current.description.trim() || null;
    const result = await updateTaskFromDialog(task.id, {
      title: formRef.current.title.trim() || task.title,
      description,
    });
    if (!result.ok) {
      toastPatchFailure(result.error);
      setForm((prev) => ({ ...prev, description: task.description ?? "" }));
      return;
    }
    onTaskMutated?.(result.task);
  }

  function persistLink(next: TaskPeekDraft) {
    applyDraftOrPatch(next, {
      linkedEntityType: (next.linkedEntityType as TenantTaskLinkType | "") || null,
      linkedEntityId: next.linkedEntityId,
      linkedEntityLabel: resolveTaskLinkLabel(
        next.linkedEntityType,
        next.linkedEntityId ?? "",
        next.linkedEntityLabel ?? "",
        linkOptions,
      ),
    });
  }

  async function persistTags(next: string[]) {
    if (state.mode !== "task" || !task || !canEdit) return;
    const revert = tagsValueRef.current;
    setTagsValue(next);
    const result = await patchTenantTaskCell(task.id, { tags: next });
    if (!result.ok) {
      toastPatchFailure(result.error);
      setTagsValue(revert);
      return;
    }
    onTaskMutated?.(result.task);
  }

  async function copyShareLink() {
    if (!taskId) return;
    try {
      await navigator.clipboard.writeText(taskShareHref(window.location.origin, taskId));
      appToast.success(t("dashboard.tasks.linkCopied"));
    } catch {
      /* clipboard blocked */
    }
  }

  const sheetTitle = isDraft
    ? t("dashboard.tasks.create.dialogTitle")
    : form.title || t("dashboard.tasks.create.dialogTitle");
  const statusValue = form.status ?? firstActiveStatusKey(statuses) ?? "";
  const attachments = attachmentPayload?.ok ? attachmentPayload.data.attachments : [];
  const attachmentMeta = attachmentPayload?.ok ? attachmentPayload.data : null;
  const taskIsActive = task ? isActiveTenantTaskStatus(task.status, statuses) : false;

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) return;
        if (state.mode === "draft" && !titleCommitCreatesTask(form.title)) {
          onClose();
          return;
        }
        onClose();
      }}
    >
      <SheetContent side="right" fit="hug" className="sm:max-w-xl">
        <SheetHeader className="shrink-0">
          <SheetTitle className="sr-only">{sheetTitle}</SheetTitle>
          <SheetDescription className="sr-only">
            {isDraft
              ? t("dashboard.tasks.create.dialogDescription")
              : t("dashboard.tasks.pageTitle")}
          </SheetDescription>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <TaskPeekTitleField
                value={form.title}
                onChange={(title) => setForm((prev) => ({ ...prev, title }))}
                onCommit={(value) => {
                  void commitTitle(value);
                }}
                disabled={!fieldsEnabled}
                placeholder={t("dashboard.tasks.form.titlePlaceholder")}
              />
            </div>
            {state.mode === "task" && taskId ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label={t("dashboard.tasks.copyLink")}
                title={t("dashboard.tasks.copyLink")}
                onClick={() => {
                  void copyShareLink();
                }}
              >
                <Copy className="size-4" aria-hidden />
              </Button>
            ) : null}
          </div>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-6">
          <label className="flex flex-col gap-1 text-sm">
            <span className={formDialogFieldLabelClass}>
              {t("dashboard.tasks.form.description")}
            </span>
            <Textarea
              value={form.description}
              disabled={!fieldsEnabled}
              rows={6}
              className="min-h-32"
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
              onBlur={() => {
                void commitDescription();
              }}
            />
          </label>

          <div className="grid grid-cols-2 items-start gap-x-4 gap-y-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className={formDialogFieldLabelClass}>{t("common.status")}</span>
              <Select
                value={statusValue}
                disabled={!fieldsEnabled}
                onValueChange={(next) => {
                  if (!next) return;
                  const status = next as TenantTaskStatus;
                  applyDraftOrPatch({ ...formRef.current, status }, { status });
                }}
              >
                <SelectTrigger
                  className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium")}
                >
                  <SelectValue>{displayTaskStatusLabel(statusValue, statuses, t)}</SelectValue>
                </SelectTrigger>
                <SelectContent align="start" alignItemWithTrigger>
                  <TaskStatusSelectItems statuses={statuses} counts={statusCounts} t={t} />
                </SelectContent>
              </Select>
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.assignee")}</span>
              <TaskAssigneeSelect
                value={form.assigneeUserId}
                options={visibleAssignees}
                disabled={!fieldsEnabled}
                onChange={(assigneeUserId) => {
                  applyDraftOrPatch(
                    { ...formRef.current, assigneeUserId },
                    { assigneeUserId: assigneeUserId.trim() || null },
                  );
                }}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className={formDialogFieldLabelClass}>
                {t("dashboard.tasks.form.startDate")}
              </span>
              <DatePicker
                value={form.startDate}
                onChange={(startDate) => {
                  applyDraftOrPatch(
                    { ...formRef.current, startDate },
                    { startDate: startDate.trim() || null },
                  );
                }}
                aria-label={t("dashboard.tasks.form.startDate")}
                placeholder="—"
                formatSelected={(iso) => fmt.date(iso)}
                className="w-full"
                disabled={!fieldsEnabled}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.due")}</span>
              <DatePicker
                value={form.dueDate}
                onChange={(dueDate) => {
                  applyDraftOrPatch(
                    { ...formRef.current, dueDate },
                    { dueDate: dueDate.trim() || null },
                  );
                }}
                aria-label={t("dashboard.tasks.due")}
                placeholder="—"
                formatSelected={(iso) => fmt.date(iso)}
                className="w-full"
                disabled={!fieldsEnabled}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className={formDialogFieldLabelClass}>
                {t("dashboard.tasks.form.priority")}
              </span>
              <Select
                value={form.priority}
                disabled={!fieldsEnabled}
                onValueChange={(next) => {
                  if (!next) return;
                  const priority = next as TenantTaskPriority;
                  applyDraftOrPatch({ ...formRef.current, priority }, { priority });
                }}
              >
                <SelectTrigger
                  className={cn(formDialogControlClass, "h-8 justify-start text-left font-medium")}
                >
                  <SelectValue>{t(`dashboard.tasks.priority.${form.priority}`)}</SelectValue>
                </SelectTrigger>
                <SelectContent align="start" alignItemWithTrigger>
                  {PRIORITY_VALUES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`dashboard.tasks.priority.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>

            {lockLink ? null : (
              <TaskLinkFields
                linkedEntityType={form.linkedEntityType}
                linkedEntityId={form.linkedEntityId ?? ""}
                linkedEntityLabel={form.linkedEntityLabel ?? ""}
                disabled={!fieldsEnabled}
                onLinkedEntityTypeChange={(value) => {
                  persistLink({
                    ...formRef.current,
                    linkedEntityType: (value as TenantTaskLinkType | "") || "",
                    linkedEntityId: null,
                    linkedEntityLabel: null,
                  });
                }}
                onLinkedEntityIdChange={(value) => {
                  persistLink({
                    ...formRef.current,
                    linkedEntityId: value || null,
                  });
                }}
                onLinkedEntityLabelChange={(value) => {
                  persistLink({
                    ...formRef.current,
                    linkedEntityLabel: value || null,
                  });
                }}
                linkOptions={linkOptions}
              />
            )}
          </div>

          {state.mode === "task" && task ? (
            <div className="flex flex-col gap-1 text-sm">
              <span className={formDialogFieldLabelClass}>{t("dashboard.tasks.table.tags")}</span>
              <TaskTagsEditor
                value={tagsValue}
                suggestions={tagSuggestions}
                disabled={!canEdit}
                onChange={(next) => {
                  void persistTags(next);
                }}
              />
            </div>
          ) : null}

          {state.mode === "task" && task ? (
            <>
              {attachmentPayload === null ? (
                <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
              ) : null}
              {attachmentMeta ? (
                <DocumentAttachmentList
                  layout="stack"
                  items={attachments}
                  emptyLabel={t("common.noAttachments")}
                  allowedCategories={attachmentMeta.allowedCategories}
                  actions={
                    taskIsActive
                      ? {
                          documentType: "tenant_task",
                          documentId: task.id,
                          documentStatus: task.status,
                          allowedActions: attachmentMeta.allowedAttachmentActions,
                          onUpload: async (formData) => {
                            const result = await uploadTaskAttachment(formData);
                            if (result.success) reloadAttachments(task.id);
                            return result;
                          },
                          onUploadMany: async (files, category) => {
                            const result = await uploadTaskAttachments(
                              taskAttachmentsFormData(task.id, task.status, files, category),
                            );
                            if (result.uploaded > 0) reloadAttachments(task.id);
                            reportTaskAttachmentBatch(result, t);
                            return result;
                          },
                          onRemove: async (formData) => {
                            const result = await removeTaskAttachment(formData);
                            if (result.success) reloadAttachments(task.id);
                            return result;
                          },
                          onReplace: async (formData) => {
                            const result = await replaceTaskAttachment(formData);
                            if (result.success) reloadAttachments(task.id);
                            return result;
                          },
                        }
                      : undefined
                  }
                />
              ) : null}
              <EntityNotesPanel entityType="task" entityId={task.id} />
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
