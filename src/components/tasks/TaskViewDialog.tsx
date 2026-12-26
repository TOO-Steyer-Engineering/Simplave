"use client";

import Link from "next/link";
import { Loader2, Pencil } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { tenantTaskLinkedEntityHref, formatTaskLinkedDisplay } from "@/lib/tasks/tenant-task-links";
import type { TenantTaskAssigneeOption, TenantTaskFormInitial } from "@/lib/tasks/tenant-tasks-types";
import { isActiveTenantTaskStatus, shortTaskId } from "@/lib/tasks/tenant-tasks-types";
import {
  taskPriorityBadgeVariant,
  taskStatusBadgeVariant,
} from "@/lib/ui/status-badge-variants";
import {
  ModalDialogBody,
  financeViewDialogContentClass,
  financeViewDialogFieldGridClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogLinkButton,
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { cn } from "@/lib/utils";
import {
  loadTaskViewPayload,
  removeTaskAttachment,
  replaceTaskAttachment,
  uploadTaskAttachment,
  uploadTaskAttachments,
} from "@/app/(main)/dashboard/tasks/_actions/task-attachments";
import { reportTaskAttachmentBatch, taskAttachmentsFormData } from "@/lib/tasks/task-attachment-batch";
import { completeDashboardTask } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TenantTaskFormInitial | null;
  assigneeOptions: TenantTaskAssigneeOption[];
  currentUserId: string;
  onEdit?: () => void;
};

export function TaskViewDialog({
  open,
  onOpenChange,
  task,
  assigneeOptions,
  currentUserId,
  onEdit,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const [pending, startTransition] = useTransition();
  const attachmentLoadGen = useRef(0);
  const [attachmentPayload, setAttachmentPayload] = useState<Awaited<
    ReturnType<typeof loadTaskViewPayload>
  > | null>(null);

  const reloadAttachments = useCallback((taskId: string) => {
    const gen = ++attachmentLoadGen.current;
    startTransition(async () => {
      const res = await loadTaskViewPayload(taskId);
      if (gen !== attachmentLoadGen.current) return;
      setAttachmentPayload(res);
    });
  }, []);

  useEffect(() => {
    if (open && task?.id) {
      reloadAttachments(task.id);
    } else {
      setAttachmentPayload(null);
    }
  }, [open, task?.id, reloadAttachments]);

  if (!task) return null;

  const assigneeName =
    task.assigneeUserId
      ? assigneeOptions.find((o) => o.userId === task.assigneeUserId)?.displayName
        ?? task.assigneeUserId.slice(0, 8)
      : t("dashboard.tasks.unassigned");

  const linkedHref = tenantTaskLinkedEntityHref(
    task.linkedEntityType || null,
    task.linkedEntityId,
  );

  const isActive = isActiveTenantTaskStatus(task.status);
  const canComplete =
    isActive && (task.assigneeUserId === currentUserId || task.createdBy === currentUserId);

  const attachments =
    attachmentPayload?.ok ? attachmentPayload.data.attachments : [];
  const attachmentMeta = attachmentPayload?.ok ? attachmentPayload.data : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="space-y-1.5">
              <DialogTitle className={financeViewDialogTitleClass}>{task.title}</DialogTitle>
              <DialogDescription>
                {t("dashboard.tasks.pageTitle")}
                {" · "}
                {shortTaskId(task.id)}
              </DialogDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={taskPriorityBadgeVariant(task.priority)}>
                {t(`dashboard.tasks.priority.${task.priority}`)}
              </Badge>
              <Badge variant={taskStatusBadgeVariant(task.status)}>
                {t(`dashboard.tasks.status.${task.status}`)}
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <div className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField label={t("dashboard.tasks.assignee")} value={assigneeName} />
            <FinanceViewDialogViewField
              label={t("dashboard.tasks.form.startDate")}
              value={task.startDate ? fmt.date(task.startDate) : "—"}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.tasks.due")}
              value={task.dueDate ? fmt.date(task.dueDate) : "—"}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.tasks.table.linked")}
              value={
                task.linkedEntityType && task.linkedEntityLabel ? (
                  linkedHref ? (
                    <Link href={linkedHref} className="ui-link">
                      {formatTaskLinkedDisplay(
                        task.linkedEntityType,
                        task.linkedEntityLabel,
                        t,
                      ) ?? task.linkedEntityLabel}
                    </Link>
                  ) : (
                    formatTaskLinkedDisplay(
                      task.linkedEntityType,
                      task.linkedEntityLabel,
                      t,
                    ) ?? task.linkedEntityLabel
                  )
                ) : (
                  "—"
                )
              }
            />
            {task.description ? (
              <FinanceViewDialogViewField
                className="sm:col-span-2"
                label={t("dashboard.tasks.form.description")}
                value={task.description}
              />
            ) : null}
          </div>

          {attachmentPayload === null ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {t("common.loading")}
            </div>
          ) : null}
          {attachmentMeta ? (
            <DocumentAttachmentList
              layout="stack"
              items={attachments}
              emptyLabel={t("common.noAttachments")}
              allowedCategories={attachmentMeta.allowedCategories}
              actions={
                isActive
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
        </ModalDialogBody>

        <DialogFooter className={cn(financeViewDialogFooterClass, "sm:justify-between")} bleed={false}>
          <div className={financeViewDialogFooterActionsClass}>
            {canComplete ? (
              <FinanceViewDialogPrimaryButton
                onClick={() => {
                  startTransition(async () => {
                    await completeDashboardTask(task.id);
                    onOpenChange(false);
                  });
                }}
              >
                {t("dashboard.tasks.complete")}
              </FinanceViewDialogPrimaryButton>
            ) : null}
          </div>
          <div className={financeViewDialogFooterActionsClass}>
            <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
            {onEdit ? (
              <FinanceViewDialogPrimaryButton onClick={onEdit} icon={<Pencil aria-hidden />}>
                {t("common.edit")}
              </FinanceViewDialogPrimaryButton>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
