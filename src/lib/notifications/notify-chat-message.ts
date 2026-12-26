import { createServiceRoleClient } from "@/lib/database/server";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";

export async function notifyChatMessage(input: {
  tenantId: string;
  recipientIds: string[];
  roomId: string;
  preview: string;
}): Promise<number> {
  const service = await createServiceRoleClient();
  const uniqueUserIds = [...new Set(input.recipientIds.filter(Boolean))];
  let inserted = 0;

  for (const userId of uniqueUserIds) {
    const existing = await service
      .from("hr_core_notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("source_type", NOTIFICATION_SOURCE.CHAT_MESSAGE)
      .eq("source_id", input.roomId)
      .eq("is_read", false)
      .maybeSingle();
    if (existing.data?.id) continue;

    const { error } = await service.from("hr_core_notifications").insert({
      tenant_id: input.tenantId,
      user_id: userId,
      category: "INFO",
      title: input.preview.slice(0, 200),
      body: null,
      link: null,
      source_type: NOTIFICATION_SOURCE.CHAT_MESSAGE,
      source_id: input.roomId,
    });
    if (!error) inserted += 1;
  }

  return inserted;
}
