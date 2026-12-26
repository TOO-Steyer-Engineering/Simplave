import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/database/server";
import {
  mapJoinRpcError,
  type InstallTenantForJoin,
  type PendingTenantJoinRequest,
} from "./tenant-join-request";

function unwrap<T>(data: T | null, error: { message: string } | null): T {
  if (error) throw new Error(mapJoinRpcError(error.message));
  return data as T;
}

export async function listInstallTenantsForJoin(
  supabase?: SupabaseClient,
): Promise<InstallTenantForJoin[]> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("list_install_tenants_for_join");
  if (error) return [];
  return ((data as Array<{
    tenant_id?: string | null;
    tenant_name?: string | null;
    is_member?: boolean | null;
    has_pending_request?: boolean | null;
    pending_request_id?: string | null;
  }>) ?? [])
    .filter((row) => Boolean(row.tenant_id))
    .map((row) => ({
      tenantId: row.tenant_id as string,
      tenantName: row.tenant_name ?? "",
      isMember: Boolean(row.is_member),
      hasPendingRequest: Boolean(row.has_pending_request),
      pendingRequestId: row.pending_request_id ?? null,
    }));
}

export async function listPendingTenantJoinRequests(
  supabase?: SupabaseClient,
): Promise<PendingTenantJoinRequest[]> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("list_pending_tenant_join_requests");
  if (error) return [];
  return ((data as Array<{
    request_id?: string | null;
    requester_id?: string | null;
    requester_email?: string | null;
    requester_display_name?: string | null;
    created_at?: string | null;
  }>) ?? [])
    .filter((row) => Boolean(row.request_id))
    .map((row) => ({
      requestId: row.request_id as string,
      requesterId: row.requester_id ?? "",
      requesterEmail: row.requester_email ?? "",
      requesterDisplayName: row.requester_display_name ?? "",
      createdAt: row.created_at ?? "",
    }));
}

export async function requestTenantJoin(
  tenantId: string,
  supabase?: SupabaseClient,
): Promise<string> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("request_tenant_join", {
    p_tenant_id: tenantId,
  });
  return unwrap(data as string | null, error);
}

export async function cancelTenantJoinRequest(
  requestId: string,
  supabase?: SupabaseClient,
): Promise<string> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("cancel_tenant_join_request", {
    p_request_id: requestId,
  });
  return unwrap(data as string | null, error);
}

export async function acceptTenantJoinRequest(
  requestId: string,
  roleId: string,
  supabase?: SupabaseClient,
): Promise<string> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("accept_tenant_join_request", {
    p_request_id: requestId,
    p_role_id: roleId,
  });
  return unwrap(data as string | null, error);
}

export async function rejectTenantJoinRequest(
  requestId: string,
  supabase?: SupabaseClient,
): Promise<string> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("reject_tenant_join_request", {
    p_request_id: requestId,
  });
  return unwrap(data as string | null, error);
}
