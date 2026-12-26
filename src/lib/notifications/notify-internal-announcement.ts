import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";

export async function notifyInternalAnnouncement(input: {
  tenantId: string;
  userIds: string[];
  title: string;
  body: string | null;
  link: string | null;
  announcementId: string;
}): Promise<number> {
  const service = await createServiceRoleClient();
  return createInAppNotifications(service, {
    tenantId: input.tenantId,
    userIds: input.userIds,
    category: "INFO",
    title: input.title,
    body: input.body,
    link: input.link,
    sourceType: NOTIFICATION_SOURCE.INTERNAL_ANNOUNCEMENT,
    sourceId: input.announcementId,
  });
}
