import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { Routes } from "@/lib/routes";

type AtlasNotifyClient = Parameters<typeof createInAppNotifications>[0];

export async function notifyAtlasResearchDone(
  supabase: AtlasNotifyClient,
  input: { tenantId: string; userId: string; sourceId: string },
): Promise<void> {
  await createInAppNotifications(supabase, {
    tenantId: input.tenantId,
    userIds: [input.userId],
    category: "INFO",
    title: "Atlas-Recherche fertig",
    body: "Die Antwort liegt im Assistenten bereit.",
    link: Routes.dashboard,
    sourceType: NOTIFICATION_SOURCE.ATLAS_RESEARCH,
    sourceId: input.sourceId,
  });
}
