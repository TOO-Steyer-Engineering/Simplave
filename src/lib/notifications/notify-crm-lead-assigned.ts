import { createServiceRoleClient } from "@/lib/database/server";
import { shouldNotifyLeadOwner } from "@/lib/notifications/crm-lead-assigned-notify";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { notificationSourceUuid } from "@/lib/notifications/notification-source-id";
import { Routes } from "@/lib/routes";

export async function notifyCrmLeadAssigned(input: {
  tenantId: string;
  actorUserId: string;
  leadId: string;
  company?: string | null;
  previousOwnerUserId?: string | null;
  nextOwnerUserId?: string | null;
}): Promise<void> {
  if (
    !shouldNotifyLeadOwner({
      actorUserId: input.actorUserId,
      previousOwnerUserId: input.previousOwnerUserId,
      nextOwnerUserId: input.nextOwnerUserId,
    })
  ) {
    return;
  }
  const ownerUserId = input.nextOwnerUserId!.trim();
  try {
    const service = await createServiceRoleClient();
    const company = input.company?.trim() || null;
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds: [ownerUserId],
      category: "ACTION",
      title: "Lead zugewiesen",
      body: company ? `Lead: ${company}` : "Dir wurde ein Lead zugewiesen.",
      link: Routes.crm.lead(input.leadId),
      sourceType: NOTIFICATION_SOURCE.CRM_LEAD_ASSIGNED,
      sourceId: notificationSourceUuid(input.leadId, ownerUserId),
    });
  } catch {
    /* Zuweisung bleibt gültig */
  }
}
