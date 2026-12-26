import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { notificationSourceUuid } from "@/lib/notifications/notification-source-id";
import { shouldNotifyTaskAssignee } from "@/lib/notifications/task-assignment-notify";
import { Routes } from "@/lib/routes";

export async function notifyTaskAssigned(input: {
  tenantId: string;
  actorUserId: string;
  taskId: string;
  taskTitle: string;
  previousAssigneeUserId?: string | null;
  nextAssigneeUserId?: string | null;
}): Promise<void> {
  if (
    !shouldNotifyTaskAssignee({
      actorUserId: input.actorUserId,
      previousAssigneeUserId: input.previousAssigneeUserId,
      nextAssigneeUserId: input.nextAssigneeUserId,
    })
  ) {
    return;
  }
  const assigneeUserId = input.nextAssigneeUserId!.trim();
  try {
    const service = await createServiceRoleClient();
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds: [assigneeUserId],
      category: "ACTION",
      title: "Aufgabe zugewiesen",
      body: input.taskTitle.trim() || "Dir wurde eine Aufgabe zugewiesen.",
      link: Routes.tasks.task(input.taskId),
      sourceType: NOTIFICATION_SOURCE.TASK_ASSIGNED,
      sourceId: notificationSourceUuid(input.taskId, assigneeUserId),
    });
  } catch {
    /* Fachvorgang bleibt gültig */
  }
}
