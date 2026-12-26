"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import {
  createAdditionalTenant,
  switchActiveTenant,
} from "@/lib/setup/tenant-membership.server";
import {
  acceptTenantJoinRequest,
  cancelTenantJoinRequest,
  rejectTenantJoinRequest,
  requestTenantJoin,
} from "@/lib/setup/tenant-join-request.server";
import {
  notifyTenantJoinDecided,
  notifyTenantJoinRequested,
} from "@/lib/notifications/notify-tenant-join-request";

async function actorId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, userId: data.user?.id ?? "" };
}

async function lookupTenantName(tenantId: string, fallback: string): Promise<string> {
  try {
    const service = await createServiceRoleClient();
    const { data } = await service
      .from("tenants")
      .select("name")
      .eq("id", tenantId)
      .maybeSingle();
    const name = String(data?.name ?? "").trim();
    return name || fallback;
  } catch {
    return fallback;
  }
}

async function lookupJoinRequestForNotify(requestId: string) {
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("tenant_join_requests")
    .select("requester_id, tenant_id")
    .eq("id", requestId)
    .maybeSingle();
  if (!data?.requester_id || !data?.tenant_id) return null;
  const tenantName = await lookupTenantName(String(data.tenant_id), "");
  return {
    requesterId: String(data.requester_id),
    tenantName,
  };
}

function fail(error: string): never {
  redirect(`${Routes.settings.company.tenants}?error=${encodeURIComponent(error)}`);
}

export async function createAdditionalTenantAction(formData: FormData) {
  const companyName = String(formData.get("companyName") ?? "").trim();
  const companyEmail = String(formData.get("companyEmail") ?? "").trim();

  if (!companyName || companyName.length < 2) {
    fail("tenant_company_name_required");
  }
  if (companyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(companyEmail)) {
    fail("tenant_company_email_invalid");
  }

  const supabase = await createClient();
  try {
    await createAdditionalTenant(
      {
        companyName,
        companyEmail: companyEmail.length > 0 ? companyEmail : null,
      },
      supabase,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown_error";
    fail(msg);
  }

  revalidatePath("/", "layout");
  redirect(`${Routes.settings.company.tenants}?ok=created`);
}

export async function switchActiveTenantAction(formData: FormData) {
  const tenantId = String(formData.get("tenantId") ?? "").trim();
  if (!tenantId) {
    fail("tenant_id_missing");
  }

  const supabase = await createClient();
  try {
    await switchActiveTenant(tenantId, supabase);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown_error";
    fail(msg);
  }

  revalidatePath("/", "layout");
  redirect(`${Routes.settings.company.tenants}?ok=switched`);
}

export async function requestTenantJoinAction(formData: FormData) {
  const tenantId = String(formData.get("tenantId") ?? "").trim();
  const formTenantName = String(formData.get("tenantName") ?? "").trim();
  if (!tenantId) fail("tenant_id_missing");
  const { supabase, userId } = await actorId();
  try {
    const requestId = await requestTenantJoin(tenantId, supabase);
    try {
      const tenantName = await lookupTenantName(tenantId, formTenantName);
      await notifyTenantJoinRequested({
        tenantId,
        tenantName,
        requestId,
        actorUserId: userId,
      });
    } catch {
      /* Anfrage bleibt */
    }
  } catch (err) {
    fail(err instanceof Error ? err.message : "unknown_error");
  }
  revalidatePath("/", "layout");
  redirect(`${Routes.settings.company.tenants}?ok=requested`);
}

export async function cancelTenantJoinRequestAction(formData: FormData) {
  const requestId = String(formData.get("requestId") ?? "").trim();
  if (!requestId) fail("request_not_found");
  const { supabase } = await actorId();
  try {
    await cancelTenantJoinRequest(requestId, supabase);
  } catch (err) {
    fail(err instanceof Error ? err.message : "unknown_error");
  }
  revalidatePath("/", "layout");
  redirect(`${Routes.settings.company.tenants}?ok=cancelled`);
}

export async function acceptTenantJoinRequestAction(formData: FormData) {
  const requestId = String(formData.get("requestId") ?? "").trim();
  const roleId = String(formData.get("roleId") ?? "").trim();
  if (!requestId) fail("request_not_found");
  if (!roleId) fail("role_not_found");
  const { supabase } = await actorId();
  try {
    await acceptTenantJoinRequest(requestId, roleId, supabase);
    try {
      const notifyCtx = await lookupJoinRequestForNotify(requestId);
      if (notifyCtx) {
        await notifyTenantJoinDecided({
          requesterId: notifyCtx.requesterId,
          tenantName: notifyCtx.tenantName,
          requestId,
          accepted: true,
        });
      }
    } catch {
      /* Entscheidung bleibt */
    }
  } catch (err) {
    fail(err instanceof Error ? err.message : "unknown_error");
  }
  revalidatePath("/", "layout");
  redirect(`${Routes.settings.company.tenants}?ok=accepted`);
}

export async function rejectTenantJoinRequestAction(formData: FormData) {
  const requestId = String(formData.get("requestId") ?? "").trim();
  if (!requestId) fail("request_not_found");
  const { supabase } = await actorId();
  try {
    await rejectTenantJoinRequest(requestId, supabase);
    try {
      const notifyCtx = await lookupJoinRequestForNotify(requestId);
      if (notifyCtx) {
        await notifyTenantJoinDecided({
          requesterId: notifyCtx.requesterId,
          tenantName: notifyCtx.tenantName,
          requestId,
          accepted: false,
        });
      }
    } catch {
      /* Entscheidung bleibt */
    }
  } catch (err) {
    fail(err instanceof Error ? err.message : "unknown_error");
  }
  revalidatePath("/", "layout");
  redirect(`${Routes.settings.company.tenants}?ok=rejected`);
}
