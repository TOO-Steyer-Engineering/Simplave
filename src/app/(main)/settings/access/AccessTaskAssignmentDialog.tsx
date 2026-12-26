"use client";

import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";
import { TasksModuleSettingsClient } from "@/app/(main)/settings/modules/tasks/TasksModuleSettingsClient";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import type { TasksModuleSettingsInput } from "@/app/(main)/settings/modules/tasks/actions";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: TasksModuleSettingsInput;
  statuses: TenantTaskStatusCatalogRow[];
  canManageStatuses: boolean;
  taskCountsByStatus: Record<string, number>;
};

export function AccessTaskAssignmentDialog({
  open,
  onOpenChange,
  initial,
  statuses,
  canManageStatuses,
  taskCountsByStatus,
}: Props) {
  const t = useT();

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("settings.access.actions.taskAssignment")}</SheetTitle>
        <SheetDescription>{t("settings.tasksModule.description")}</SheetDescription>
      </SheetHeader>
      <ModalDialogBody variant="form" inset="sheet">
        {open ? (
          <TasksModuleSettingsClient
            initial={initial}
            statuses={statuses}
            canManageStatuses={canManageStatuses}
            taskCountsByStatus={taskCountsByStatus}
          />
        ) : null}
      </ModalDialogBody>
    </CreateSideSheet>
  );
}
