import type { SupabaseClient } from "@supabase/supabase-js";

import { findAuthUserByEmail } from "@/lib/auth/find-auth-user-by-email.server";
import { resolveRecoveryRedirectTo } from "@/lib/auth/recovery-redirect.server";
import { buildShareableRecoveryLink } from "@/lib/auth/shareable-recovery-link";
import { writeManagedUserAudit } from "@/lib/settings/managed-user-audit.server";
import { requireManagedUserAdminContext } from "@/lib/settings/managed-user-admin.server";

const DISPLAY_NAME_MAX_LENGTH = 200;
const EMAIL_MAX_LENGTH = 320;

export type ProvisionEmployeeAccountInput = {
  employeeId: string;
  displayName: string;
  email: string;
  roleIds: string[];
  sendRecoveryEmail: boolean;
};

export type ProvisionEmployeeAccountResult =
  | { status: "ok"; userId: string; recoveryLink?: string }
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

export async function provisionEmployeeAccount(
  input: ProvisionEmployeeAccountInput,
): Promise<ProvisionEmployeeAccountResult> {
  try {
    const context = await requireManagedUserAdminContext();
    const { service, tenantId, actorUserId } = context;

    const displayName = input.displayName.trim();
    const email = normalizeEmail(input.email);
    if (!displayName || displayName.length > DISPLAY_NAME_MAX_LENGTH) {
      throw new Error("display_name_invalid");
    }
    if (!validEmail(email)) throw new Error("email_invalid");

    const { data: employee, error: employeeError } = await service
      .from("hr_core_employees")
      .select("id, tenant_id, user_id, has_login, first_name, last_name, email, work_email")
      .eq("id", input.employeeId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (employeeError || !employee) throw new Error("employee_not_found");
    if (employee.user_id) throw new Error("employee_already_has_account");

    const { data: tenantRoles, error: rolesError } = await service
      .from("roles")
      .select("id")
      .eq("tenant_id", tenantId);
    if (rolesError) throw new Error("managed_user_action_failed");
    const validRoleIds = new Set((tenantRoles ?? []).map((row) => row.id as string));

    let authUserId: string;
    const { user: existingAuthUser, error: findError } = await findAuthUserByEmail(
      service,
      email,
    );
    if (findError) throw new Error("managed_user_action_failed");

    if (existingAuthUser) {
      authUserId = existingAuthUser.id;
      const { data: existingProfile, error: profileError } = await service
        .from("profiles")
        .select("id, tenant_id")
        .eq("id", authUserId)
        .maybeSingle();
      if (profileError) throw new Error("managed_user_action_failed");

      if (existingProfile && existingProfile.tenant_id !== tenantId) {
        throw new Error("profile_tenant_conflict");
      }
      // Konto ohne Profil, das schon benutzt wurde: nicht übernehmen (B-13).
      if (!existingProfile && existingAuthUser.last_sign_in_at) {
        throw new Error("profile_tenant_conflict");
      }

      if (existingProfile) {
        const { data: linkedEmployee, error: linkedError } = await service
          .from("hr_core_employees")
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("user_id", authUserId)
          .neq("id", input.employeeId)
          .maybeSingle();
        if (linkedError) throw new Error("managed_user_action_failed");
        if (linkedEmployee) throw new Error("employee_account_conflict");
      }
    } else {
      const { data: created, error: createError } = await service.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { display_name: displayName },
      });
      if (createError || !created.user) throw new Error("auth_create_failed");
      authUserId = created.user.id;
    }

    // Inaktive Restprofile gelöschter Konten halten die E-Mail fest (eindeutig pro Firma).
    // Profile ohne Auth-Konto geben die Adresse frei, damit das neue Profil angelegt werden kann.
    const { data: staleProfiles, error: staleError } = await service
      .from("profiles")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("email", email)
      .eq("is_active", false)
      .neq("id", authUserId);
    if (staleError) throw new Error("managed_user_action_failed");
    for (const stale of staleProfiles ?? []) {
      const { data: staleAuth } = await service.auth.admin.getUserById(stale.id as string);
      if (staleAuth?.user) continue;
      await service
        .from("profiles")
        .update({ email: null })
        .eq("id", stale.id as string)
        .eq("tenant_id", tenantId);
    }

    const { error: linkError } = await service
      .from("hr_core_employees")
      .update({
        user_id: authUserId,
        has_login: true,
        work_email: email,
      })
      .eq("id", input.employeeId)
      .eq("tenant_id", tenantId)
      .is("user_id", null);
    if (linkError) throw new Error("employee_link_failed");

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
    if (profileUpsertError) {
      // Keine halbe Anlage zurücklassen: Verknüpfung lösen, sonst zeigt der Mitarbeiter
      // auf ein Konto ohne Profil („Benutzer nicht gefunden“).
      await service
        .from("hr_core_employees")
        .update({ user_id: null, has_login: false })
        .eq("id", input.employeeId)
        .eq("tenant_id", tenantId)
        .eq("user_id", authUserId);
      throw new Error("profile_upsert_failed");
    }

    await assignRoles(service, tenantId, authUserId, input.roleIds, validRoleIds);

    let recoveryLink: string | undefined;
    if (input.sendRecoveryEmail) {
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
      recoveryLink = shareable;
    }

    await writeManagedUserAudit(service, {
      tenantId,
      actorUserId,
      targetUserId: authUserId,
      action: "managed_user.provisioned_from_employee",
      changes: {
        employeeId: input.employeeId,
        email,
        displayName,
        roleIds: input.roleIds,
        sendRecoveryEmail: input.sendRecoveryEmail,
      },
    });

    return { status: "ok", userId: authUserId, recoveryLink };
  } catch (cause) {
    const code = cause instanceof Error ? cause.message : "managed_user_action_failed";
    return { status: "error", code };
  }
}
