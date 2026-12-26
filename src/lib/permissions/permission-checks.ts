/**
 * Client-safe permission RPC helpers (no next/headers, no redirect).
 * Server guards live in requirePermission.ts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { shouldBypassTenantPermissionChecksInDev } from "@/lib/server/dev-access-bypass";

/** Permission keys used for module gating */
export const PERMISSION_KEYS = {
  HR_MANAGE: "hr.manage",
  FINANCE_MANAGE: "finance.manage",
  PROJECTS_MANAGE: "projects.manage",
  LEGAL_ADMIN: "legal.admin",
  DOCUMENTS_PLATFORM_READ: "documents.platform.read",
  DOCUMENTS_PLATFORM_MANAGE: "documents.platform.manage",
  AI_ASSIST: "ai.assist",
  NOTES_READ: "notes.read",
  NOTES_WRITE: "notes.write",
  NOTES_MANAGE: "notes.manage",
  FILES_READ: "files.read",
  FILES_WRITE: "files.write",
  FILES_SHARE: "files.share",
  FILES_MANAGE: "files.manage",
  NOTIFICATIONS_WRITE: "notifications.write",
  COLLECTIONS_READ: "collections.read",
  COLLECTIONS_WRITE: "collections.write",
  COLLECTIONS_MANAGE: "collections.manage",
  CHAT_USE: "chat.use",
} as const;

export type PermissionKey =
  | (typeof PERMISSION_KEYS)[keyof typeof PERMISSION_KEYS]
  | string;

const permissionCache = new WeakMap<object, Map<string, Promise<boolean>>>();

function getPermissionCacheForClient(supabase: SupabaseClient) {
  let clientCache = permissionCache.get(supabase as object);
  if (!clientCache) {
    clientCache = new Map<string, Promise<boolean>>();
    permissionCache.set(supabase as object, clientCache);
  }
  return clientCache;
}

/**
 * Checks if the current user has the given permission via public.has_permission RPC.
 */
export async function hasPermission(
  supabase: SupabaseClient,
  key: PermissionKey
): Promise<boolean> {
  const cacheKey = String(key);
  const clientCache = getPermissionCacheForClient(supabase);
  const cached = clientCache.get(cacheKey);
  if (cached) return cached;

  const pending = (async () => {
    const { data: auth } = await supabase.auth.getUser();
    const email = auth?.user?.email ?? null;
    if (
      String(key) !== PERMISSION_KEYS.LEGAL_ADMIN &&
      shouldBypassTenantPermissionChecksInDev(email)
    ) {
      return true;
    }
    const { data, error } = await supabase.rpc("has_permission", {
      p_key: key,
    });
    return !error && data === true;
  })();
  clientCache.set(cacheKey, pending);
  return pending;
}

/**
 * Returns true if the user has any of the given permissions.
 */
export async function hasAnyPermission(
  supabase: SupabaseClient,
  keys: PermissionKey[]
): Promise<boolean> {
  for (const key of keys) {
    if (await hasPermission(supabase, key)) return true;
  }
  return false;
}
