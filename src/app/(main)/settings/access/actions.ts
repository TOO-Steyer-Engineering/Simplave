"use server";

import { revalidatePath } from "next/cache";

import { resolveRecoveryRedirectTo } from "@/lib/auth/recovery-redirect.server";
import { buildShareableRecoveryLink } from "@/lib/auth/shareable-recovery-link";
import { Routes } from "@/lib/routes";
import {
  inviteManagedUser,
  type InviteManagedUserInput,
} from "@/lib/settings/invite-managed-user.server";
import type { ManagedUserActionResult } from "@/lib/settings/managed-user-admin.types";
import {
  requireManagedUserAdminContext,
  requireManagedUserAccountOwner,
  requireManagedUserTarget,
} from "@/lib/settings/managed-user-admin.server";
import { writeManagedUserAudit } from "@/lib/settings/managed-user-audit.server";
import { shouldRevokeSessionsOnMfaReset } from "@/lib/settings/managed-user-mfa";
import {
  assertManagedUserOperation,
  type ManagedUserOperation,
} from "@/lib/settings/managed-user-guards";
import { isAdminRoleName, pickMembershipRole } from "@/lib/settings/managed-user-tenants";
import { AVATAR_ALLOWED_MIME, AVATAR_MAX_BYTES } from "@/lib/user-avatar/limits";
import { toRelativePublicUrl, USER_AVATARS_BUCKET } from "@/lib/user-avatar/public-avatar";

type ManagedTargetContext = Awaited<ReturnType<typeof requireManagedUserTarget>>;

const DISPLAY_NAME_MAX_LENGTH = 200;
const EMAIL_MAX_LENGTH = 320;
const KNOWN_ERROR_CODES = new Set([
  "auth_create_failed",
  "auth_delete_blocked",
  "auth_email_update_failed",
  "auth_user_not_found",
  "email_already_in_use",
  "email_account_in_use",
  "avatar_file_too_large",
  "avatar_invalid_file_type",
  "avatar_no_file",
  "avatar_upload_failed",
  "display_name_invalid",
  "email_confirmation_mismatch",
  "email_invalid",
  "last_admin_forbidden",
  "managed_user_not_found",
  "managed_user_foreign_account",
  "permission_not_found",
  "profile_email_sync_failed",
  "profile_upsert_failed",
  "role_required",
  "recovery_delivery_failed",
  "recovery_origin_not_configured",
  "role_assigned",
  "role_assign_failed",
  "role_has_permissions",
  "role_name_invalid",
  "role_not_found",
  "self_action_forbidden",
  "session_revoke_failed",
  "mfa_not_enrolled",
  "mfa_reset_failed",
  "system_role_immutable",
  "user_role_not_found",
  "tenant_not_found",
  "tenant_not_assignable",
  "tenant_home_protected",
  "tenant_member_role_missing",
  "tenant_not_member",
]);

function ok(message?: string): ManagedUserActionResult {
  return message ? { status: "ok", message } : { status: "ok" };
}

function errorResult(cause: unknown): ManagedUserActionResult {
  const raw = cause instanceof Error ? cause.message : "";
  const code = KNOWN_ERROR_CODES.has(raw) ? raw : "managed_user_action_failed";
  return { status: "error", code, message: code };
}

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

function revalidateAccessPage(): void {
  revalidatePath(Routes.settings.access);
}

async function auditChanged(
  context: ManagedTargetContext,
  action: string,
  changes: Record<string, unknown>,
): Promise<ManagedUserActionResult> {
  revalidateAccessPage();
  try {
    await writeManagedUserAudit(context.service, {
      tenantId: context.tenantId,
      actorUserId: context.actorUserId,
      targetUserId: context.profile.id,
      action,
      changes,
    });
    return ok();
  } catch {
    console.error("Managed-user audit write failed", {
      action,
      targetUserId: context.profile.id,
    });
    return {
      status: "changed_audit_failed",
      code: "audit_failed",
      message: "audit_failed",
    };
  }
}

async function auditAdminChanged(
  context: Awaited<ReturnType<typeof requireManagedUserAdminContext>>,
  targetUserId: string,
  action: string,
  changes: Record<string, unknown>,
): Promise<ManagedUserActionResult> {
  revalidateAccessPage();
  try {
    await writeManagedUserAudit(context.service, {
      tenantId: context.tenantId,
      actorUserId: context.actorUserId,
      targetUserId,
      action,
      changes,
    });
    return ok();
  } catch {
    console.error("Managed-user audit write failed", { action, targetUserId });
    return {
      status: "changed_audit_failed",
      code: "audit_failed",
      message: "audit_failed",
    };
  }
}

export async function inviteManagedUserAction(
  input: InviteManagedUserInput,
): Promise<ManagedUserActionResult> {
  const result = await inviteManagedUser(input);
  if (result.status === "ok") {
    revalidateAccessPage();
    return {
      status: "ok",
      userId: result.userId,
      recoveryLink: result.recoveryLink,
      message: result.attachedExisting ? "attached" : "created",
    };
  }
  return errorResult(new Error(result.code));
}

async function getEffectiveRolesManage(
  context: ManagedTargetContext,
  userId: string,
): Promise<boolean> {
  const { data, error } = await context.supabase.rpc("get_user_access", {
    p_user_id: userId,
  });
  if (error || !Array.isArray(data)) throw new Error("managed_user_action_failed");
  return data.some(
    (row) =>
      row &&
      typeof row === "object" &&
      "permission_key" in row &&
      row.permission_key === "roles.manage" &&
      "granted" in row &&
      row.granted === true,
  );
}

async function getActiveManagerState(
  context: ManagedTargetContext,
): Promise<{ activeRolesManagerCount: number; targetHasRolesManage: boolean }> {
  const { data: activeProfiles, error } = await context.service
    .from("profiles")
    .select("id")
    .eq("tenant_id", context.tenantId)
    .eq("is_active", true);
  if (error) throw new Error("managed_user_action_failed");
  const states = await Promise.all(
    (activeProfiles ?? []).map(async (profile) => ({
      id: profile.id as string,
      hasRolesManage: await getEffectiveRolesManage(context, profile.id as string),
    })),
  );
  return {
    activeRolesManagerCount: states.filter((state) => state.hasRolesManage).length,
    targetHasRolesManage:
      states.find((state) => state.id === context.profile.id)?.hasRolesManage ??
      false,
  };
}

async function enforceManagedUserGuard(
  context: ManagedTargetContext,
  operation: ManagedUserOperation,
  removesRolesManage = false,
): Promise<void> {
  const state = await getActiveManagerState(context);
  const result = assertManagedUserOperation({
    actorUserId: context.actorUserId,
    targetUserId: context.profile.id,
    operation,
    targetHasRolesManage: state.targetHasRolesManage,
    activeRolesManagerCount: state.activeRolesManagerCount,
    removesRolesManage,
  });
  if (!result.ok) throw new Error(result.code);
}

async function getPermissionKey(
  context: ManagedTargetContext,
  permissionId: string,
): Promise<string> {
  const { data, error } = await context.service
    .from("permissions")
    .select("key")
    .eq("id", permissionId)
    .maybeSingle();
  if (error || !data) throw new Error("permission_not_found");
  return data.key as string;
}

async function roleGrantsRolesManage(
  context: ManagedTargetContext,
  roleId: string,
): Promise<boolean> {
  const [roleResult, permissionResult] = await Promise.all([
    context.service
      .from("roles")
      .select("id, name")
      .eq("id", roleId)
      .eq("tenant_id", context.tenantId)
      .maybeSingle(),
    context.service
      .from("permissions")
      .select("id")
      .eq("key", "roles.manage")
      .maybeSingle(),
  ]);
  if (roleResult.error || permissionResult.error) {
    throw new Error("managed_user_action_failed");
  }
  const role = roleResult.data;
  const permission = permissionResult.data;
  if (!role) throw new Error("role_not_found");
  if (!permission) return false;
  const { data: direct, error: directError } = await context.service
    .from("role_permissions")
    .select("role_id")
    .eq("role_id", roleId)
    .eq("permission_id", permission.id as string)
    .maybeSingle();
  if (directError) throw new Error("managed_user_action_failed");
  if (direct) return true;

  const { data: templateGrant, error: templateError } = await context.service
    .schema("templates_plus")
    .from("role_permission_assignments")
    .select("role_name")
    .eq("tenant_id", context.tenantId)
    .eq("role_name", role.name as string)
    .eq("permission_key", "roles.manage")
    .eq("is_active", true)
    .maybeSingle();
  if (templateError) {
    console.warn("Template roles.manage grant lookup unavailable:", templateError.message);
    return false;
  }
  return Boolean(templateGrant);
}

async function targetKeepsRolesManageWithoutRole(
  context: ManagedTargetContext,
  excludedRoleId: string,
): Promise<boolean> {
  const { data: permission, error: permissionError } = await context.service
    .from("permissions")
    .select("id")
    .eq("key", "roles.manage")
    .maybeSingle();
  if (permissionError) throw new Error("managed_user_action_failed");
  if (!permission) return false;
  const { data: override, error: overrideError } = await context.service
    .from("user_permission_overrides")
    .select("is_granted, valid_until")
    .eq("tenant_id", context.tenantId)
    .eq("user_id", context.profile.id)
    .eq("permission_id", permission.id as string)
    .maybeSingle();
  if (overrideError) throw new Error("managed_user_action_failed");
  const overrideActive =
    override &&
    (!override.valid_until || Date.parse(override.valid_until as string) > Date.now());
  if (overrideActive) return override.is_granted === true;

  const { data: assignments, error } = await context.service
    .from("user_roles")
    .select("role_id")
    .eq("tenant_id", context.tenantId)
    .eq("user_id", context.profile.id);
  if (error) throw new Error("managed_user_action_failed");
  for (const assignment of assignments ?? []) {
    const roleId = assignment.role_id as string;
    if (roleId !== excludedRoleId && (await roleGrantsRolesManage(context, roleId))) {
      return true;
    }
  }
  return false;
}

export async function updateManagedUserProfile(
  userId: string,
  input: { displayName: string },
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    const displayName = input.displayName.trim();
    if (!displayName || displayName.length > DISPLAY_NAME_MAX_LENGTH) {
      throw new Error("display_name_invalid");
    }
    const { error } = await context.service
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", context.profile.id)
      .eq("tenant_id", context.tenantId);
    if (error) throw new Error("managed_user_action_failed");
    return auditChanged(context, "managed_user.profile_updated", {
      displayName,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function uploadManagedUserAvatar(
  userId: string,
  formData: FormData,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    const file = formData.get("avatar");
    if (!(file instanceof File) || file.size === 0) {
      throw new Error("avatar_no_file");
    }
    if (!AVATAR_ALLOWED_MIME.includes(file.type as (typeof AVATAR_ALLOWED_MIME)[number])) {
      throw new Error("avatar_invalid_file_type");
    }
    if (file.size > AVATAR_MAX_BYTES) {
      throw new Error("avatar_file_too_large");
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const storagePath = `${context.profile.id}/avatar.${ext}`;
    const { error: uploadError } = await context.service.storage
      .from(USER_AVATARS_BUCKET)
      .upload(storagePath, file, { contentType: file.type, upsert: true });
    if (uploadError) throw new Error("avatar_upload_failed");

    const { data: urlData } = context.service.storage
      .from(USER_AVATARS_BUCKET)
      .getPublicUrl(storagePath);
    const avatarUrl = toRelativePublicUrl(urlData.publicUrl);

    const { error } = await context.service
      .from("profiles")
      .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
      .eq("id", context.profile.id)
      .eq("tenant_id", context.tenantId);
    if (error) throw new Error("avatar_upload_failed");

    revalidatePath("/", "layout");
    return auditChanged(context, "managed_user.avatar_updated", { avatarUrl });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function updateManagedUserEmail(
  userId: string,
  emailInput: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    const email = normalizeEmail(emailInput);
    if (!validEmail(email)) throw new Error("email_invalid");
    const { error: authError } = await context.service.auth.admin.updateUserById(
      context.profile.id,
      { email },
    );
    if (authError) throw new Error("auth_email_update_failed");

    let profileSynced = false;
    for (let attempt = 0; attempt < 2 && !profileSynced; attempt += 1) {
      const { error } = await context.service
        .from("profiles")
        .update({ email })
        .eq("id", context.profile.id)
        .eq("tenant_id", context.tenantId);
      profileSynced = !error;
    }
    if (!profileSynced) {
      const auditResult = await auditChanged(
        context,
        "managed_user.email_updated_profile_sync_failed",
        {
          previousEmail: context.profile.email,
          email,
          profileSynced: false,
        },
      );
      return auditResult.status === "changed_audit_failed"
        ? auditResult
        : {
            status: "error",
            code: "profile_email_sync_failed",
            message: "profile_email_sync_failed",
          };
    }
    return auditChanged(context, "managed_user.email_updated", {
      previousEmail: context.profile.email,
      email,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function setManagedUserSuspended(
  userId: string,
  suspended: boolean,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    if (suspended) await enforceManagedUserGuard(context, "suspend");
    const { error: authError } = await context.service.auth.admin.updateUserById(
      context.profile.id,
      { ban_duration: suspended ? "876000h" : "none" },
    );
    if (authError) throw new Error("managed_user_action_failed");
    const { error: profileError } = await context.service
      .from("profiles")
      .update({ is_active: !suspended })
      .eq("id", context.profile.id)
      .eq("tenant_id", context.tenantId);
    if (profileError) throw new Error("managed_user_action_failed");
    if (suspended) {
      const { error: sessionError } = await context.service.rpc(
        "revoke_auth_user_sessions",
        { p_user_id: context.profile.id },
      );
      if (sessionError) throw new Error("session_revoke_failed");
    }
    return auditChanged(
      context,
      suspended ? "managed_user.suspended" : "managed_user.unsuspended",
      { suspended },
    );
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function requestManagedUserPasswordRecovery(
  userId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    const { data, error } = await context.service.auth.admin.getUserById(
      context.profile.id,
    );
    const email = data?.user?.email;
    if (error || !email) throw new Error("auth_user_not_found");

    // GoTrue ohne SMTP nutzt einen Noop-Mailer (API kann 200 liefern, ohne dass
    // eine Mail ankommt). Deshalb erzeugen wir den Recovery-Link per Admin-API
    // und geben ihn an die Oberfläche zurück — der Admin kann ihn zustellen.
    const redirectTo = await resolveRecoveryRedirectTo();
    const { data: linkData, error: linkError } =
      await context.service.auth.admin.generateLink({
        type: "recovery",
        email,
        options: { redirectTo },
      });
    if (linkError) throw new Error("recovery_delivery_failed");
    const recoveryLink = buildShareableRecoveryLink({
      origin: new URL(redirectTo).origin,
      hashedToken: linkData?.properties?.hashed_token,
      actionLink: linkData?.properties?.action_link,
    });
    if (!recoveryLink) throw new Error("recovery_delivery_failed");

    const audited = await auditChanged(
      context,
      "managed_user.password_recovery_requested",
      {},
    );
    if (audited.status === "ok") {
      return { status: "ok", recoveryLink };
    }
    return audited;
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function revokeManagedUserSessions(
  userId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    const { error } = await context.service.rpc("revoke_auth_user_sessions", {
      p_user_id: context.profile.id,
    });
    if (error) throw new Error("session_revoke_failed");
    return auditChanged(context, "managed_user.sessions_revoked", {});
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function resetManagedUserMfa(
  userId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    const { data, error } = await context.service.auth.admin.mfa.listFactors({
      userId: context.profile.id,
    });
    if (error) throw new Error("mfa_reset_failed");
    const factors = data?.factors ?? [];
    if (factors.length === 0) throw new Error("mfa_not_enrolled");

    for (const factor of factors) {
      const { error: deleteError } = await context.service.auth.admin.mfa.deleteFactor({
        id: factor.id,
        userId: context.profile.id,
      });
      if (deleteError) throw new Error("mfa_reset_failed");
    }

    const sessionsRevoked = shouldRevokeSessionsOnMfaReset(
      context.actorUserId,
      context.profile.id,
    );
    if (sessionsRevoked) {
      const { error: sessionError } = await context.service.rpc("revoke_auth_user_sessions", {
        p_user_id: context.profile.id,
      });
      if (sessionError) throw new Error("session_revoke_failed");
    }

    return auditChanged(context, "managed_user.mfa_reset", {
      factorCount: factors.length,
      sessionsRevoked,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

/**
 * Benutzer vollständig entfernen: Anmeldekonto, Rollen, Sonderrechte, Verknüpfung zum
 * Mitarbeiter und Profil. Ein Admin muss dafür keine E-Mail mehr eintippen; die Rückfrage im
 * Dialog genügt. Ist das Anmeldekonto schon weg (früher halb gelöscht, Profil hing als
 * „gesperrt“ in der Liste), wird nur noch aufgeräumt. Das Profil bleibt nur dann inaktiv
 * stehen, wenn Belege oder Notizen noch fest darauf verweisen.
 */
export async function deleteManagedUserAuthAccount(
  userId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAccountOwner(userId);
    await enforceManagedUserGuard(context, "delete");
    const targetId = context.profile.id;

    const { data: authData } = await context.service.auth.admin.getUserById(targetId);
    const authExists = Boolean(authData?.user);

    if (authExists) {
      const { error: sessionError } = await context.service.rpc("revoke_auth_user_sessions", {
        p_user_id: targetId,
      });
      if (sessionError) throw new Error("session_revoke_failed");
    }

    const cleanupResults = await Promise.all([
      context.service.from("user_roles").delete().eq("tenant_id", context.tenantId).eq("user_id", targetId),
      context.service
        .from("user_permission_overrides")
        .delete()
        .eq("tenant_id", context.tenantId)
        .eq("user_id", targetId),
      context.service
        .from("hr_core_employees")
        .update({ user_id: null, has_login: false })
        .eq("tenant_id", context.tenantId)
        .eq("user_id", targetId),
      context.service
        .from("profiles")
        .update({ is_active: false })
        .eq("id", targetId)
        .eq("tenant_id", context.tenantId),
    ]);
    if (cleanupResults.some((result) => result.error)) {
      throw new Error("managed_user_action_failed");
    }

    if (authExists) {
      const { error: deleteError } = await context.service.auth.admin.deleteUser(targetId);
      if (deleteError) {
        try {
          await writeManagedUserAudit(context.service, {
            tenantId: context.tenantId,
            actorUserId: context.actorUserId,
            targetUserId: targetId,
            action: "managed_user.auth_delete_blocked",
            changes: { accessRemoved: true, profileActive: false },
          });
        } catch {
          console.error("Managed-user audit write failed", {
            action: "managed_user.auth_delete_blocked",
            targetUserId: targetId,
          });
        }
        revalidateAccessPage();
        throw new Error("auth_delete_blocked");
      }
    }

    // Profil entfernen, damit der Benutzer aus der Liste verschwindet. Verweisen Belege oder
    // Notizen noch fest darauf (ON DELETE RESTRICT), bleibt es inaktiv stehen.
    const { error: profileDeleteError } = await context.service
      .from("profiles")
      .delete()
      .eq("id", targetId)
      .eq("tenant_id", context.tenantId);
    if (profileDeleteError) {
      // Bleibt das Profil stehen, die E-Mail freigeben: sie ist pro Firma eindeutig und
      // würde sonst ein neues Konto mit derselben Adresse blockieren.
      await context.service
        .from("profiles")
        .update({ email: null })
        .eq("id", targetId)
        .eq("tenant_id", context.tenantId);
    }

    return auditChanged(context, "managed_user.auth_deleted", {
      accessRemoved: true,
      authDeleted: authExists,
      profileRemoved: !profileDeleteError,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function assignUserRole(
  userId: string,
  roleId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserTarget(userId);
    const { data: role } = await context.service
      .from("roles")
      .select("id, name")
      .eq("tenant_id", context.tenantId)
      .eq("id", roleId)
      .maybeSingle();
    if (!role) throw new Error("role_not_found");
    const { data: existing } = await context.service
      .from("user_roles")
      .select("id")
      .eq("tenant_id", context.tenantId)
      .eq("user_id", context.profile.id)
      .eq("role_id", roleId)
      .maybeSingle();
    if (!existing) {
      const { error } = await context.service.from("user_roles").insert({
        tenant_id: context.tenantId,
        user_id: context.profile.id,
        role_id: roleId,
      });
      if (error) throw new Error("managed_user_action_failed");
    }
    return auditChanged(context, "managed_user.role_assigned", {
      roleId,
      roleName: role.name as string,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function removeUserRole(
  userId: string,
  roleId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserTarget(userId);
    const grantsRolesManage = await roleGrantsRolesManage(context, roleId);
    const removesRolesManage =
      grantsRolesManage &&
      (await getEffectiveRolesManage(context, context.profile.id)) &&
      !(await targetKeepsRolesManageWithoutRole(context, roleId));
    if (removesRolesManage) {
      await enforceManagedUserGuard(
        context,
        "remove_roles_manage",
        removesRolesManage,
      );
    }
    const { data: role } = await context.service
      .from("roles")
      .select("id, name")
      .eq("tenant_id", context.tenantId)
      .eq("id", roleId)
      .maybeSingle();
    const { error } = await context.service
      .from("user_roles")
      .delete()
      .eq("tenant_id", context.tenantId)
      .eq("user_id", context.profile.id)
      .eq("role_id", roleId);
    if (error) throw new Error("managed_user_action_failed");
    return auditChanged(context, "managed_user.role_removed", {
      roleId,
      roleName: (role?.name as string | undefined) ?? null,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function setPermissionOverride(
  userId: string,
  permissionId: string,
  granted: boolean | null,
  reason?: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserTarget(userId);
    const permissionKey = await getPermissionKey(context, permissionId);
    if (permissionKey === "roles.manage") {
      const currentlyGranted = await getEffectiveRolesManage(
        context,
        context.profile.id,
      );
      let grantedAfter = granted === true;
      if (granted === null) {
        const { data: assignments } = await context.service
          .from("user_roles")
          .select("role_id")
          .eq("tenant_id", context.tenantId)
          .eq("user_id", context.profile.id);
        grantedAfter = false;
        for (const assignment of assignments ?? []) {
          if (await roleGrantsRolesManage(context, assignment.role_id as string)) {
            grantedAfter = true;
            break;
          }
        }
      }
      if (currentlyGranted && !grantedAfter) {
        await enforceManagedUserGuard(context, "remove_roles_manage", true);
      }
    }

    if (granted === null) {
      const { error } = await context.service
        .from("user_permission_overrides")
        .delete()
        .eq("tenant_id", context.tenantId)
        .eq("user_id", context.profile.id)
        .eq("permission_id", permissionId);
      if (error) throw new Error("managed_user_action_failed");
    } else {
      const { error } = await context.service
        .from("user_permission_overrides")
        .upsert(
          {
            tenant_id: context.tenantId,
            user_id: context.profile.id,
            permission_id: permissionId,
            is_granted: granted,
            reason: reason?.trim() || null,
          },
          { onConflict: "tenant_id,user_id,permission_id" },
        );
      if (error) throw new Error("managed_user_action_failed");
    }
    return auditChanged(context, "managed_user.permission_override_updated", {
      permissionId,
      permissionKey,
      granted,
      reason: reason?.trim() || null,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function createTenantRole(
  name: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAdminContext();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
      throw new Error("role_name_invalid");
    }
    const { data: role, error } = await context.service
      .from("roles")
      .insert({
        tenant_id: context.tenantId,
        name: trimmed,
        is_system: false,
      })
      .select("id")
      .single();
    if (error || !role) throw new Error("managed_user_action_failed");
    return auditAdminChanged(
      context,
      context.actorUserId,
      "managed_user.role_created",
      { roleId: role.id, name: trimmed },
    );
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function renameTenantRole(
  roleId: string,
  name: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAdminContext();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
      throw new Error("role_name_invalid");
    }
    const { data: role } = await context.service
      .from("roles")
      .select("id, name, is_system")
      .eq("tenant_id", context.tenantId)
      .eq("id", roleId)
      .maybeSingle();
    if (!role) throw new Error("role_not_found");
    if (role.is_system) throw new Error("system_role_immutable");
    const { error } = await context.service
      .from("roles")
      .update({ name: trimmed })
      .eq("tenant_id", context.tenantId)
      .eq("id", roleId);
    if (error) throw new Error("managed_user_action_failed");
    return auditAdminChanged(
      context,
      context.actorUserId,
      "managed_user.role_renamed",
      { roleId, previousName: role.name, name: trimmed },
    );
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function deleteTenantRole(
  roleId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAdminContext();
    const { data: role } = await context.service
      .from("roles")
      .select("id, name, is_system")
      .eq("tenant_id", context.tenantId)
      .eq("id", roleId)
      .maybeSingle();
    if (!role) throw new Error("role_not_found");
    if (role.is_system) throw new Error("system_role_immutable");
    const [{ count: assignments }, { count: permissions }] = await Promise.all([
      context.service
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", context.tenantId)
        .eq("role_id", roleId),
      context.service
        .from("role_permissions")
        .select("role_id", { count: "exact", head: true })
        .eq("role_id", roleId),
    ]);
    if ((assignments ?? 0) > 0) throw new Error("role_assigned");
    if ((permissions ?? 0) > 0) throw new Error("role_has_permissions");
    const { error } = await context.service
      .from("roles")
      .delete()
      .eq("tenant_id", context.tenantId)
      .eq("id", roleId);
    if (error) throw new Error("managed_user_action_failed");
    return auditAdminChanged(
      context,
      context.actorUserId,
      "managed_user.role_deleted",
      { roleId, name: role.name },
    );
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function setRolePermission(
  roleId: string,
  permissionId: string,
  enabled: boolean,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserAdminContext();
    const { data: role } = await context.service
      .from("roles")
      .select("id")
      .eq("tenant_id", context.tenantId)
      .eq("id", roleId)
      .maybeSingle();
    if (!role) throw new Error("role_not_found");
    const { data: permission } = await context.service
      .from("permissions")
      .select("key")
      .eq("id", permissionId)
      .maybeSingle();
    if (!permission) throw new Error("permission_not_found");

    if (!enabled && permission.key === "roles.manage") {
      const { data: assignments, error } = await context.service
        .from("user_roles")
        .select("user_id")
        .eq("tenant_id", context.tenantId)
        .eq("role_id", roleId);
      if (error) throw new Error("managed_user_action_failed");
      const losingTargets: ManagedTargetContext[] = [];
      for (const assignment of assignments ?? []) {
        const target = await requireManagedUserTarget(assignment.user_id as string);
        if (
          (await getEffectiveRolesManage(target, target.profile.id)) &&
          !(await targetKeepsRolesManageWithoutRole(target, roleId))
        ) {
          losingTargets.push(target);
        }
      }
      const actorLosesAccess = losingTargets.some(
        (target) => target.profile.id === context.actorUserId,
      );
      if (actorLosesAccess) throw new Error("self_action_forbidden");
      if (losingTargets.length > 0) {
        const managerState = await getActiveManagerState(losingTargets[0]);
        if (managerState.activeRolesManagerCount <= losingTargets.length) {
          throw new Error("last_admin_forbidden");
        }
      }
    }

    if (enabled) {
      const { error } = await context.service.from("role_permissions").upsert(
        { role_id: roleId, permission_id: permissionId },
        { onConflict: "role_id,permission_id" },
      );
      if (error) throw new Error("managed_user_action_failed");
    } else {
      const { error } = await context.service
        .from("role_permissions")
        .delete()
        .eq("role_id", roleId)
        .eq("permission_id", permissionId);
      if (error) throw new Error("managed_user_action_failed");
    }
    return auditAdminChanged(
      context,
      context.actorUserId,
      "managed_user.role_permission_updated",
      { roleId, permissionId, enabled },
    );
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function grantUserTenant(
  userId: string,
  tenantId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserTarget(userId);
    if (!tenantId) throw new Error("tenant_not_found");
    const { data: tenant } = await context.service
      .from("tenants")
      .select("id, name")
      .eq("id", tenantId)
      .maybeSingle();
    if (!tenant) throw new Error("tenant_not_found");
    if (!(await actorCanManageTenant(context, tenantId))) {
      throw new Error("tenant_not_assignable");
    }
    if (tenantId === context.profile.tenant_id) {
      return auditChanged(context, "managed_user.tenant_granted", {
        tenantId,
        tenantName: tenant.name as string,
        alreadyMember: true,
      });
    }
    const { data: existing } = await context.service
      .from("user_roles")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("user_id", context.profile.id)
      .limit(1)
      .maybeSingle();
    if (existing) {
      return auditChanged(context, "managed_user.tenant_granted", {
        tenantId,
        tenantName: tenant.name as string,
        alreadyMember: true,
      });
    }
    const { data: roles, error: rolesError } = await context.service
      .from("roles")
      .select("id, name")
      .eq("tenant_id", tenantId);
    if (rolesError) throw new Error("managed_user_action_failed");
    const memberRole = pickMembershipRole(
      (roles ?? []).map((role) => ({ id: role.id as string, name: role.name as string })),
    );
    if (!memberRole) throw new Error("tenant_member_role_missing");
    const { error } = await context.service.from("user_roles").insert({
      tenant_id: tenantId,
      user_id: context.profile.id,
      role_id: memberRole.id,
    });
    if (error) throw new Error("managed_user_action_failed");
    return auditChanged(context, "managed_user.tenant_granted", {
      tenantId,
      tenantName: tenant.name as string,
      roleId: memberRole.id,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

export async function revokeUserTenant(
  userId: string,
  tenantId: string,
): Promise<ManagedUserActionResult> {
  try {
    const context = await requireManagedUserTarget(userId);
    if (!tenantId) throw new Error("tenant_not_found");
    if (tenantId === context.profile.tenant_id) {
      throw new Error("tenant_home_protected");
    }
    const { data: tenant } = await context.service
      .from("tenants")
      .select("id, name")
      .eq("id", tenantId)
      .maybeSingle();
    if (!tenant) throw new Error("tenant_not_found");
    if (!(await actorCanManageTenant(context, tenantId))) {
      throw new Error("tenant_not_assignable");
    }
    const { data: memberships, error: membershipError } = await context.service
      .from("user_roles")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("user_id", context.profile.id);
    if (membershipError) throw new Error("managed_user_action_failed");
    if (!memberships || memberships.length === 0) {
      throw new Error("tenant_not_member");
    }
    await assertNotLastAdminOfTenant(context, tenantId);
    const { error } = await context.service
      .from("user_roles")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("user_id", context.profile.id);
    if (error) throw new Error("managed_user_action_failed");
    const { error: activeError } = await context.service
      .from("profiles")
      .update({ active_tenant_id: context.profile.tenant_id })
      .eq("id", context.profile.id)
      .eq("active_tenant_id", tenantId);
    if (activeError) throw new Error("managed_user_action_failed");
    return auditChanged(context, "managed_user.tenant_revoked", {
      tenantId,
      tenantName: tenant.name as string,
    });
  } catch (cause) {
    return errorResult(cause);
  }
}

async function actorCanManageTenant(
  context: ManagedTargetContext,
  tenantId: string,
): Promise<boolean> {
  if (tenantId === context.tenantId) return true;
  const { data: permission } = await context.service
    .from("permissions")
    .select("id")
    .eq("key", "roles.manage")
    .maybeSingle();
  if (!permission) return false;
  const { data: assignments, error } = await context.service
    .from("user_roles")
    .select("role_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", context.actorUserId);
  if (error) throw new Error("managed_user_action_failed");
  const roleIds = (assignments ?? []).map((row) => row.role_id as string);
  if (roleIds.length === 0) return false;
  const { data: grants, error: grantError } = await context.service
    .from("role_permissions")
    .select("role_id")
    .eq("permission_id", permission.id as string)
    .in("role_id", roleIds);
  if (grantError) throw new Error("managed_user_action_failed");
  return (grants ?? []).length > 0;
}

async function assertNotLastAdminOfTenant(
  context: ManagedTargetContext,
  tenantId: string,
): Promise<void> {
  const { data: roles, error: rolesError } = await context.service
    .from("roles")
    .select("id, name")
    .eq("tenant_id", tenantId);
  if (rolesError) throw new Error("managed_user_action_failed");
  const adminRoleIds = (roles ?? [])
    .filter((role) => isAdminRoleName(role.name as string))
    .map((role) => role.id as string);
  if (adminRoleIds.length === 0) return;
  const { data: adminAssignments, error } = await context.service
    .from("user_roles")
    .select("user_id, role_id")
    .eq("tenant_id", tenantId)
    .in("role_id", adminRoleIds);
  if (error) throw new Error("managed_user_action_failed");
  const adminUserIds = new Set(
    (adminAssignments ?? []).map((row) => row.user_id as string),
  );
  if (adminUserIds.has(context.profile.id) && adminUserIds.size <= 1) {
    throw new Error("last_admin_forbidden");
  }
}
