import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { shouldNotifyFileShareRecipient } from "@/lib/notifications/files-share-notify";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { notificationSourceUuid } from "@/lib/notifications/notification-source-id";
import { Routes } from "@/lib/routes";

export async function notifyFilesItemShared(input: {
  tenantId: string;
  actorUserId: string;
  recipientUserId: string;
  driveId: string;
  path: string;
}): Promise<void> {
  if (
    !shouldNotifyFileShareRecipient({
      actorUserId: input.actorUserId,
      recipientUserId: input.recipientUserId,
    })
  ) {
    return;
  }
  try {
    const service = await createServiceRoleClient();
    const label = input.path.split("/").filter(Boolean).at(-1) || input.path;
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds: [input.recipientUserId],
      category: "INFO",
      title: "Datei geteilt",
      body: label ? `Freigabe: ${label}` : "Dir wurde eine Datei freigegeben.",
      link: Routes.files.root,
      sourceType: NOTIFICATION_SOURCE.FILES_ITEM_SHARED,
      sourceId: notificationSourceUuid(input.driveId, input.path, input.recipientUserId),
    });
  } catch {
    /* Freigabe bleibt gültig */
  }
}
