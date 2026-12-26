import type { SupabaseClient } from "@supabase/supabase-js";

import { findAuthUserByEmail } from "@/lib/auth/find-auth-user-by-email.server";
import { resolveRecoveryRedirectTo } from "@/lib/auth/recovery-redirect.server";
import { buildShareableRecoveryLink } from "@/lib/auth/shareable-recovery-link";
import { writeManagedUserAudit } from "@/lib/settings/managed-user-audit.server";
import { requireManagedUserAdminContext } from "@/lib/settings/managed-user-admin.server";

const DISPLAY_NAME_MAX_LENGTH = 200;
const EMAIL_MAX_LENGTH = 320;

export type InviteManagedUserInput = {
  displayName: string;
  email: string;
  roleIds: string[];
};

export type InviteManagedUserResult =
  | { status: "ok"; userId: string; recoveryLink?: string; attachedExisting: boolean }
  | { status: "error"; code: string };

function normalizeEmail(email: string): string {
  return email.trim().toLocaleLowerCase();
}

function validEmail(email: string): boolean {
  return (
    email.length > 3 &&
    email.length <= EMAIL_MAX_LENGTH &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)
  );
}

async function assignRoles(
  service: SupabaseClient,
  tenantId: string,
  userId: string,
  roleIds: string[],
  validRoleIds: Set<string>,
): Promise<void> {
  const uniqueRoleIds = [...new Set(roleIds.filter((id) => validRoleIds.has(id)))];
  for (const roleId of uniqueRoleIds) {
    const { data: existing } = await service
      .from("user_roles")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .eq("role_id", roleId)
      .maybeSingle();
    if (existing) continue;
    const { error } = await service.from("user_roles").insert({
      tenant_id: tenantId,
      user_id: userId,
      role_id: roleId,
    });
    if (error) throw new Error("role_assign_failed");
  }
}

async function loadValidRoleIds(
  service: SupabaseClient,
  tenantId: string,
  requestedRoleIds: string[],
): Promise<Set<string>> {
  const { data: tenantRoles, error: rolesError } = await service
    .from("roles")
    .select("id")
    .eq("tenant_id", tenantId);
  if (rolesError) throw new Error("managed_user_action_failed");
  const validRoleIds = new Set((tenantRoles ?? []).map((row) => row.id as string));
  if (requestedRoleIds.length === 0) throw new Error("role_required");
  if (requestedRoleIds.some((roleId) => !validRoleIds.has(roleId))) {
    throw new Error("role_not_found");
  }
  return validRoleIds;
}

async function generateRecoveryLink(
  service: SupabaseClient,
  email: string,
): Promise<string> {
  const redirectTo = await resolveRecoveryRedirectTo();
  const { data: linkData, error: linkGenError } = await service.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo },
  });
  if (linkGenError) throw new Error("recovery_delivery_failed");
  const shareable = buildShareableRecoveryLink({
    origin: new URL(redirectTo).origin,
    hashedToken: linkData?.properties?.hashed_token,
    actionLink: linkData?.properties?.action_link,
  });
  if (!shareable) throw new Error("recovery_delivery_failed");
  return shareable;
}

async function isAlreadyTenantMember(
  service: SupabaseClient,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  const { data: profile, error: profileError } = await service
    .from("profiles")
    .select("id, tenant_id")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw new Error("managed_user_action_failed");
  if (profile && profile.tenant_id === tenantId) return true;

  const { data: membership, error: membershipError } = await service
    .from("user_roles")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (membershipError) throw new Error("managed_user_action_failed");
  return Boolean(membership);
}

export async function inviteManagedUser(
  input: InviteManagedUserInput,
): Promise<InviteManagedUserResult> {
  try {
    const context = await requireManagedUserAdminContext();
    const { service, tenantId, actorUserId } = context;

    const displayName = input.displayName.trim();
    const email = normalizeEmail(input.email);
    if (!displayName || displayName.length > DISPLAY_NAME_MAX_LENGTH) {
      throw new Error("display_name_invalid");
    }
    if (!validEmail(email)) throw new Error("email_invalid");

    const validRoleIds = await loadValidRoleIds(service, tenantId, input.roleIds);

    const { user: existingAuthUser, error: findError } = await findAuthUserByEmail(
      service,
      email,
    );
    if (findError) throw new Error("managed_user_action_failed");

    let authUserId: string;
    let attachedExisting = false;
    let recoveryLink: string | undefined;

    if (existingAuthUser) {
      authUserId = existingAuthUser.id;
      if (await isAlreadyTenantMember(service, tenantId, authUserId)) {
        throw new Error("email_already_in_use");
      }

      const { data: existingProfile, error: profileError } = await service
        .from("profiles")
        .select("id, tenant_id")
        .eq("id", authUserId)
        .maybeSingle();
      if (profileError) throw new Error("managed_user_action_failed");

      if (!existingProfile) {
        // Konto ohne Profil, das schon benutzt wurde: nicht übernehmen und keinen
        // Passwort-Link dafür erzeugen, sonst gehört es danach dieser Firma (B-13).
        if (existingAuthUser.last_sign_in_at) throw new Error("email_account_in_use");
        const { error: profileUpsertError } = await service.from("profiles").upsert(
          {
            id: authUserId,
            tenant_id: tenantId,
            email,
            display_name: displayName,
            is_active: true,
          },
          { onConflict: "id" },
        );
        if (profileUpsertError) throw new Error("profile_upsert_failed");
        recoveryLink = await generateRecoveryLink(service, email);
      } else {
        attachedExisting = true;
      }
    } else {
      const { data: created, error: createError } = await service.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { display_name: displayName },
      });
      if (createError || !created.user) throw new Error("auth_create_failed");
      authUserId = created.user.id;

      const { error: profileUpsertError } = await service.from("profiles").upsert(
        {
          id: authUserId,
          tenant_id: tenantId,
          email,
          display_name: displayName,
          is_active: true,
        },
        { onConflict: "id" },
      );
      if (profileUpsertError) throw new Error("profile_upsert_failed");
      recoveryLink = await generateRecoveryLink(service, email);
    }

    await assignRoles(service, tenantId, authUserId, input.roleIds, validRoleIds);

    await writeManagedUserAudit(service, {
      tenantId,
      actorUserId,
      targetUserId: authUserId,
      action: attachedExisting ? "managed_user.invited_existing" : "managed_user.invited",
      changes: {
        email,
        displayName,
        roleIds: input.roleIds,
        attachedExisting,
      },
    });

    return { status: "ok", userId: authUserId, recoveryLink, attachedExisting };
  } catch (cause) {
    const code = cause instanceof Error ? cause.message : "managed_user_action_failed";
    return { status: "error", code };
  }
}
