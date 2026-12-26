import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { shouldBypassTenantPermissionChecksInDev } from "@/lib/server/dev-access-bypass";

type RoleJoinRow = { roles: { name: string } | { name: string }[] | null };

type UserProfileRow = {
  id: string;
  tenant_id: string | null;
  active_tenant_id: string | null;
  display_name: string | null;
};

type TenantMemberRow = {
  tenant_id: string | null;
};

export type CurrentUserProfile = {
  id: string;
  /** Default-/Heimat-Firma aus profiles.tenant_id (unveraendert beim Wechsel). */
  tenant_id: string | null;
  /** Aktuell gewaehlte Firma (profiles.active_tenant_id), falls gesetzt. */
  active_tenant_id: string | null;
  /** Effektiver Mandant fuer diese Session: active_tenant_id oder tenant_id. */
  effective_tenant_id: string | null;
  display_name: string | null;
};

export type RequestAccessContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: User;
  profile: CurrentUserProfile | null;
  tenantId: string | null;
  roles: string[];
};

export const getServerSupabase = cache(async () => createClient());

export const getCurrentUserResult = cache(async () => {
  const supabase = await getServerSupabase();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  return { supabase, user: user ?? null, error };
});

export const getCurrentUser = cache(async () => {
  const { user } = await getCurrentUserResult();
  return user;
});

export const requireCurrentUser = cache(async (redirectTo: string = Routes.auth.login) => {
  const { user, error } = await getCurrentUserResult();
  if (error || !user) redirect(redirectTo);
  return user;
});

/**
 * Effektiver Mandant fuer die aktuelle Session.
 * Entspricht public.current_tenant_id() (active_tenant_id mit Mitgliedschafts-Check,
 * Fallback profiles.tenant_id). Wird nach Firmenwechsel im TopBar-Switcher aktualisiert.
 */
export const resolveEffectiveTenantId = cache(async (): Promise<string | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await getServerSupabase();
  const { data: rpcId, error: rpcErr } = await supabase.rpc("current_tenant_id");
  if (!rpcErr && typeof rpcId === "string" && rpcId.trim()) {
    return rpcId;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("tenant_id, active_tenant_id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(`Profile load failed: ${error.message}`);
  }

  const row = data as Pick<UserProfileRow, "tenant_id" | "active_tenant_id"> | null;
  if (!row) return null;
  return row.active_tenant_id ?? row.tenant_id ?? null;
});

export const getCurrentUserProfile = cache(async (): Promise<CurrentUserProfile | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, tenant_id, active_tenant_id, display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(`Profile load failed: ${error.message}`);
  }

  const profile = data as UserProfileRow | null;
  if (!profile) return null;

  const effectiveTenantId = await resolveEffectiveTenantId();

  return {
    id: profile.id,
    tenant_id: profile.tenant_id ?? null,
    active_tenant_id: profile.active_tenant_id ?? null,
    effective_tenant_id: effectiveTenantId,
    display_name: profile.display_name ?? null,
  };
});

/** PostgREST liefert `roles` je nach Beziehung als Objekt oder Array – beides normalisieren. */
function roleNamesFromEmbed(roles: RoleJoinRow["roles"]): string[] {
  if (!roles) return [];
  if (Array.isArray(roles)) {
    return roles
      .map((r) => r?.name)
      .filter((n): n is string => typeof n === "string" && n.length > 0);
  }
  if (typeof roles === "object" && typeof roles.name === "string" && roles.name.length > 0) {
    return [roles.name];
  }
  return [];
}

export const getCurrentUserRoles = cache(async (): Promise<string[]> => {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await getServerSupabase();
  const tenantId = await resolveEffectiveTenantId();

  let rolesQuery = supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
  if (tenantId) {
    rolesQuery = rolesQuery.eq("tenant_id", tenantId);
  }
  const { data } = await rolesQuery;

  const fromJoin = Array.from(
    new Set(
      ((data ?? []) as RoleJoinRow[]).flatMap((row) => roleNamesFromEmbed(row.roles))
    )
  );

  if (fromJoin.length > 0) return fromJoin;

  // Fallback: ohne Embed (Join/RLS kann leer aussehen) – role_id + roles, wie getPlusAdminRoles
  let urQuery = supabase.from("user_roles").select("role_id").eq("user_id", user.id);
  if (tenantId) {
    urQuery = urQuery.eq("tenant_id", tenantId);
  }
  const { data: ur, error: urErr } = await urQuery;

  if (urErr || !ur?.length) return [];

  const roleIds = ur.map((r) => r.role_id).filter(Boolean) as string[];
  const { data: rrows, error: rErr } = await supabase
    .from("roles")
    .select("name")
    .in("id", roleIds);

  if (rErr) return [];

  return Array.from(
    new Set(
      (rrows ?? [])
        .map((r) => r?.name)
        .filter((n): n is string => typeof n === "string" && n.length > 0)
    )
  );
});

export const getCurrentTenantId = cache(async (): Promise<string | null> => {
  const effective = await resolveEffectiveTenantId();
  if (effective) return effective;

  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await getServerSupabase();
  const { data } = await supabase
    .from("tenant_members")
    .select("tenant_id")
    .eq("user_id", user.id)
    .maybeSingle();

  return ((data as TenantMemberRow | null)?.tenant_id ?? null) || null;
});

export const getRequestAccessContext = cache(async (): Promise<RequestAccessContext | null> => {
  const { supabase, user, error } = await getCurrentUserResult();
  if (error || !user) return null;

  const [profile, rolesRaw, tenantId] = await Promise.all([
    getCurrentUserProfile(),
    getCurrentUserRoles(),
    getCurrentTenantId(),
  ]);

  /** Dev-Bypass: synthetische admin-Rolle, damit Rollen-Checks mit requireRequestAccessContext greifen. */
  const roles = shouldBypassTenantPermissionChecksInDev(user.email ?? null)
    ? Array.from(new Set([...rolesRaw, "admin"]))
    : rolesRaw;

  return {
    supabase,
    user,
    profile,
    tenantId,
    roles,
  };
});

export const requireRequestAccessContext = cache(
  async (redirectTo: string = Routes.auth.login): Promise<RequestAccessContext> => {
    const ctx = await getRequestAccessContext();
    if (!ctx) redirect(redirectTo);
    return ctx;
  }
);
