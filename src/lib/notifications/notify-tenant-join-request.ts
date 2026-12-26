import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import type { InAppNotificationCategory } from "@/lib/notifications/create-in-app-notifications";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { excludeActor } from "@/lib/notifications/notification-source-id";
import { Routes } from "@/lib/routes";
import { isAdminRoleName } from "@/lib/settings/managed-user-tenants";
import { joinRequestSettingsHref } from "@/lib/setup/tenant-join-request";

export function tenantJoinRequestCopy(
  kind: "requested" | "accepted" | "rejected",
  tenantName: string,
): { category: InAppNotificationCategory; title: string; body: string } {
  if (kind === "requested") {
    return {
      category: "APPROVAL",
      title: "Beitrittsanfrage",
      body: `${tenantName}: jemand möchte der Firma beitreten.`,
    };
  }
  if (kind === "accepted") {
    return {
      category: "INFO",
      title: "Beitritt angenommen",
      body: `Du bist jetzt Mitglied von ${tenantName}.`,
    };
  }
  return {
    category: "INFO",
    title: "Beitritt abgelehnt",
    body: `Die Anfrage für ${tenantName} wurde abgelehnt.`,
  };
}

export async function notifyTenantJoinRequested(input: {
  tenantId: string;
  tenantName: string;
  requestId: string;
  actorUserId: string;
}): Promise<void> {
  try {
    const service = await createServiceRoleClient();
    const { data } = await service
      .from("user_roles")
      .select("user_id, roles!inner(name)")
      .eq("tenant_id", input.tenantId);
    const adminIds = excludeActor(
      (data ?? [])
        .filter((row) => {
          const roles = row.roles as { name?: string } | { name?: string }[] | null;
          const name = Array.isArray(roles) ? roles[0]?.name : roles?.name;
          return isAdminRoleName(String(name ?? ""));
        })
        .map((row) => String(row.user_id ?? ""))
        .filter(Boolean),
      input.actorUserId,
    );
    if (adminIds.length === 0) return;
    const copy = tenantJoinRequestCopy("requested", input.tenantName);
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds: adminIds,
      category: copy.category,
      title: copy.title,
      body: copy.body,
      link: joinRequestSettingsHref(input.tenantId),
      sourceType: NOTIFICATION_SOURCE.TENANT_JOIN_REQUEST,
      sourceId: input.requestId,
    });
  } catch {
    /* Anfrage bleibt */
  }
}

export async function notifyTenantJoinDecided(input: {
  requesterId: string;
  tenantName: string;
  requestId: string;
  accepted: boolean;
}): Promise<void> {
  try {
    const service = await createServiceRoleClient();
    const { data: profile } = await service
      .from("profiles")
      .select("id, tenant_id, active_tenant_id")
      .eq("id", input.requesterId)
      .maybeSingle();
    const tenantId =
      (profile?.active_tenant_id as string | null) ??
      (profile?.tenant_id as string | null) ??
      null;
    if (!tenantId) return;
    const copy = tenantJoinRequestCopy(
      input.accepted ? "accepted" : "rejected",
      input.tenantName,
    );
    await createInAppNotifications(service, {
      tenantId,
      userIds: [input.requesterId],
      category: copy.category,
      title: copy.title,
      body: copy.body,
      link: Routes.settings.company.tenants,
      sourceType: NOTIFICATION_SOURCE.TENANT_JOIN_REQUEST,
      sourceId: input.requestId,
    });
  } catch {
    /* Entscheidung bleibt */
  }
}
