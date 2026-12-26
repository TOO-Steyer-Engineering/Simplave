export type InAppNotificationCategory = "INFO" | "WARNING" | "ACTION" | "APPROVAL" | "SUPPORT";

export type CreateInAppNotificationsInput = {
  tenantId: string;
  userIds: string[];
  category: InAppNotificationCategory;
  title: string;
  body?: string | null;
  link?: string | null;
  sourceType: string;
  sourceId?: string | null;
};

/**
 * supabase-js Query-Generics nicht spiegeln: strukturelle eq-Ketten führen zu
 * "Type instantiation is excessively deep", natives Promise zu
 * PostgrestBuilder (thenable, aber ohne catch/finally).
 */
export async function createInAppNotifications(
  supabase: { from: (table: string) => any },
  input: CreateInAppNotificationsInput,
): Promise<number> {
  const uniqueUserIds = [...new Set(input.userIds.filter(Boolean))];
  const notified: string[] = [];
  for (const userId of uniqueUserIds) {
    if (input.sourceId) {
      const existing = await supabase
        .from("hr_core_notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("source_type", input.sourceType)
        .eq("source_id", input.sourceId)
        .maybeSingle();
      if (existing.data?.id) continue;
    }
    const { error } = await supabase.from("hr_core_notifications").insert({
      tenant_id: input.tenantId,
      user_id: userId,
      category: input.category,
      title: input.title.slice(0, 200),
      body: input.body?.slice(0, 1000) ?? null,
      link: input.link?.slice(0, 500) ?? null,
      source_type: input.sourceType,
      source_id: input.sourceId ?? null,
    });
    if (!error) notified.push(userId);
  }
  if (notified.length) await pushNotifications(notified, input);
  return notified.length;
}

/** Dieselbe Meldung als Push auf die angemeldeten Geräte; scheitert nie die eigentliche Aktion. */
async function pushNotifications(userIds: string[], input: CreateInAppNotificationsInput): Promise<void> {
  if (typeof window !== "undefined") return;
  try {
    const { sendWebPushToUsers } = await import("@/lib/push/web-push.server");
    await sendWebPushToUsers(userIds, {
      title: input.title.slice(0, 120),
      body: (input.body ?? "").slice(0, 240),
      url: input.link ?? "/heute",
      tag: input.sourceId ? `${input.sourceType}:${input.sourceId}` : input.sourceType,
    });
  } catch (error) {
    console.error("[WebPush] Benachrichtigung nicht gesendet:", error);
  }
}
