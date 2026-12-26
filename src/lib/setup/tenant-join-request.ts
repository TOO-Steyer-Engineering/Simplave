import { Routes } from "@/lib/routes";
import { pickMembershipRole } from "@/lib/settings/managed-user-tenants";

export const JOIN_TENANT_QUERY = "joinTenant";

export const JOIN_RPC_ERROR_CODES = [
  "not_authenticated",
  "join_request_forbidden",
  "already_member",
  "already_pending",
  "request_not_found",
  "not_requester",
  "already_decided",
  "not_target_admin",
  "role_not_found",
] as const;

export type JoinRpcErrorCode = (typeof JOIN_RPC_ERROR_CODES)[number];

export type InstallTenantForJoin = {
  tenantId: string;
  tenantName: string;
  isMember: boolean;
  hasPendingRequest: boolean;
  pendingRequestId: string | null;
};

export type PendingTenantJoinRequest = {
  requestId: string;
  requesterId: string;
  requesterEmail: string;
  requesterDisplayName: string;
  createdAt: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function joinRequestSettingsHref(tenantId: string): string {
  return `${Routes.settings.company.tenants}?${JOIN_TENANT_QUERY}=${encodeURIComponent(tenantId)}`;
}

export function parseJoinTenantQuery(raw: string | undefined): string | null {
  const value = raw?.trim() ?? "";
  return UUID_RE.test(value) ? value : null;
}

export function shouldPromptSwitchToJoinTenant(
  activeTenantId: string | null,
  joinTenantId: string | null,
): boolean {
  return Boolean(joinTenantId && activeTenantId && joinTenantId !== activeTenantId);
}

export function pickJoinAcceptRole(
  roles: { id: string; name: string }[],
): { id: string; name: string } | null {
  return pickMembershipRole(roles) ?? roles[0] ?? null;
}

export function mapJoinRpcError(message: string): string {
  const code = message.trim();
  return (JOIN_RPC_ERROR_CODES as readonly string[]).includes(code)
    ? code
    : "unknown_error";
}
