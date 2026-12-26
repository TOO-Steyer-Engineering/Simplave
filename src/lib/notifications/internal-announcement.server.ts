import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import { listTenantTaskAssigneeOptions } from "@/lib/tasks/tenant-tasks-service";
import type { TenantTaskAssigneeOption } from "@/lib/tasks/tenant-tasks-types";

export type InternalAnnouncementMember = TenantTaskAssigneeOption;

export type InternalAnnouncementSenderContext =
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; user: { id: string }; tenantId: string }
  | { ok: false; error: "auth" | "no_tenant" | "forbidden" };

export async function requireInternalAnnouncementSender(): Promise<InternalAnnouncementSenderContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTIFICATIONS_WRITE))) {
    return { ok: false, error: "forbidden" };
  }
  return { ok: true, supabase, user, tenantId };
}

function unnamedFallback(option: TenantTaskAssigneeOption): TenantTaskAssigneeOption {
  if (isOpaqueUserIdLabel(option.displayName, option.userId)) {
    return { ...option, displayName: "" };
  }
  return option;
}

export async function loadInternalAnnouncementMembers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  actorUserId: string,
): Promise<InternalAnnouncementMember[]> {
  const options = await listTenantTaskAssigneeOptions(supabase, tenantId);
  return options.filter((option) => option.userId !== actorUserId).map(unnamedFallback);
}
