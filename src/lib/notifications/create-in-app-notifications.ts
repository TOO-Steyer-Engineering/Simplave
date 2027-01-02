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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * source_id ist in der Datenbank eine UUID. Schlüssel wie "projekt:tag" (Entdoppeln je Tag)
 * werden deshalb stabil auf eine UUID abgebildet (SHA-256, Version-5-Format); sonst scheitert
 * das Einfügen still und die Meldung kommt nie an.
 */
export async function notificationSourceUuid(sourceId: string): Promise<string> {
  if (UUID_RE.test(sourceId)) return sourceId.toLowerCase();
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(sourceId)));
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = [...digest.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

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
  const sourceId = input.sourceId ? await notificationSourceUuid(input.sourceId) : null;
  const notified: string[] = [];
  for (const userId of uniqueUserIds) {
    if (sourceId) {
      const existing = await supabase
        .from("hr_core_notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("source_type", input.sourceType)
        .eq("source_id", sourceId)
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
      source_id: sourceId,
    });
    if (error) console.warn(`[notifications] ${input.sourceType} nicht gespeichert:`, error.message);
    else notified.push(userId);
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
