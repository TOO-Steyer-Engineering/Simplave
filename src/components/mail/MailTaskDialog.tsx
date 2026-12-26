"use client";

import { useEffect, useState, useTransition } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { createTaskFromMailMessage } from "@/app/(main)/dashboard/mail/_actions/mail-tasks";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TaskAssigneeSelect } from "@/components/tasks/TaskAssigneeSelect";
import { filterAssigneeOptionsForActor } from "@/lib/tasks/tenant-tasks-assignment-policy";
import type { TenantTaskAssigneeOption } from "@/lib/tasks/tenant-tasks-types";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFooterClass,
  formDialogGridClass,
} from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

/** Aufgabenkontext des Mail-Moduls — vom RSC-Loader der Mail-Seite. */
export type MailTaskContext = {
  assigneeOptions: TenantTaskAssigneeOption[];
  currentUserId: string;
  canAssignToOthers: boolean;
};

/**
 * Aufgabe aus einer E-Mail. Titel und Beschreibung sind aus der Nachricht
 * vorbelegt; die Aufgabe traegt danach den Bezug zur E-Mail.
 */
export function MailTaskDialog({
  open,
  onOpenChange,
  messageId,
  defaultTitle,
  defaultDescription,
  context,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  messageId: string;
  defaultTitle: string;
  defaultDescription: string;
  context: MailTaskContext;
  onCreated?: () => void;
}) {
  const { t } = useI18n();
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState(defaultDescription);
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("normal");
  const [assigneeUserId, setAssigneeUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    setTitle(defaultTitle);
    setDescription(defaultDescription);
    setDueDate("");
    setPriority("normal");
    setAssigneeUserId("");
    setError(null);
  }, [open, defaultTitle, defaultDescription]);

  const visibleAssignees = filterAssigneeOptionsForActor(
    context.assigneeOptions,
    context.currentUserId,
    context.canAssignToOthers,
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError(t("dashboard.tasks.errors.titleRequired"));
      return;
    }
    startTransition(async () => {
      const result = await createTaskFromMailMessage({
        messageId,
        title: trimmed,
        description: description.trim() || null,
        priority: priority as "low" | "normal" | "high",
        dueDate: dueDate || null,
        assigneeUserId: assigneeUserId.trim() || null,
      });
      if (!result.ok) {
        setError(
          result.error === "assignee_forbidden"
            ? t("dashboard.tasks.errors.assigneeForbidden")
            : t("dashboard.tasks.errors.generic"),
        );
        return;
      }
      onCreated?.();
      onOpenChange(false);
    });
  };

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("mail.task.dialogTitle")}</SheetTitle>
        <SheetDescription>{t("mail.task.dialogDescription")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ModalDialogBody variant="form" inset="sheet">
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
                <span className={formDialogFieldLabelClass}>
                  {t("dashboard.tasks.assignee")}
                </span>
                <TaskAssigneeSelect
                  value={assigneeUserId}
                  onChange={setAssigneeUserId}
                  options={visibleAssignees}
                />
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>
                  {t("dashboard.tasks.due")}
                </span>
                <DatePicker
                  value={dueDate}
                  onChange={setDueDate}
                  aria-label={t("dashboard.tasks.due")}
                  className="w-full"
                />
              </label>
              <label className={formDialogFieldClass}>
                <span className={formDialogFieldLabelClass}>
                  {t("dashboard.tasks.form.priority")}
                </span>
                <NativeSelect
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className={formDialogControlClass}
                >
                  <option value="low">{t("dashboard.tasks.priority.low")}</option>
                  <option value="normal">{t("dashboard.tasks.priority.normal")}</option>
                  <option value="high">{t("dashboard.tasks.priority.high")}</option>
                </NativeSelect>
              </label>
            </div>
            {error ? (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </ModalDialogBody>
          <SheetFooter className={formDialogFooterClass}>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t("common.saving") : t("mail.task.submit")}
            </Button>
          </SheetFooter>
        </form>
    </CreateSideSheet>
  );
}
