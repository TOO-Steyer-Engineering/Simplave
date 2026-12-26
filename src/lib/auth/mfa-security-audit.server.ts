"use server";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { writeManagedUserAudit } from "@/lib/settings/managed-user-audit.server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";

type MfaSelfAuditAction = "managed_user.mfa_enrolled" | "managed_user.mfa_removed_self";

async function logSelfMfaAudit(action: MfaSelfAuditAction): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const tenantId = await getSessionTenantId();
  if (!tenantId) return;

  const service = await createServiceRoleClient();
  await writeManagedUserAudit(service, {
    tenantId,
    actorUserId: user.id,
    targetUserId: user.id,
    action,
    changes: { factorType: "totp" },
  });
}

export async function logSelfMfaEnrolled(): Promise<void> {
  try {
    await logSelfMfaAudit("managed_user.mfa_enrolled");
  } catch (error) {
    console.error("Self MFA enroll audit write failed", error);
  }
}

export async function logSelfMfaRemoved(): Promise<void> {
  try {
    await logSelfMfaAudit("managed_user.mfa_removed_self");
  } catch (error) {
    console.error("Self MFA remove audit write failed", error);
  }
}
