"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE } from "@/lib/finance/finance-steering-notification-model";
import { parseFinanceSteeringNotificationPayload } from "@/lib/finance/finance-steering-notification-list";
import { hasPermission } from "@/lib/permissions/requirePermission";
import {
  applyFinanceSteeringWorkflowAcknowledge,
  applyFinanceSteeringWorkflowAssign,
  applyFinanceSteeringWorkflowComplete,
  applyFinanceSteeringWorkflowUnassign,
} from "@/lib/finance/finance-steering-workflow";
import type { FinanceSteeringNotificationPayloadV1 } from "@/lib/finance/finance-steering-notification-model";
import type { SupabaseClient, User } from "@supabase/supabase-js";

type LoadedNotification =
  | {
      ok: true;
      supabase: SupabaseClient;
      user: User;
      tenantId: string;
      payload: FinanceSteeringNotificationPayloadV1;
    }
  | { ok: false; error: string };

async function loadOwnedFinanceSteeringNotification(
  notificationId: string
): Promise<LoadedNotification> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "unauthorized" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = (profile as { tenant_id: string } | null)?.tenant_id;
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const { data: row, error: readErr } = await supabase
    .from("hr_core_notifications")
    .select("id, user_id, payload")
    .eq("id", notificationId)
    .eq("source_type", FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE)
    .maybeSingle();

  if (readErr || !row || (row as { user_id: string }).user_id !== user.id) {
    return { ok: false, error: "not_found" };
  }

  const payload = parseFinanceSteeringNotificationPayload((row as { payload: unknown }).payload);
  if (!payload) return { ok: false, error: "invalid_payload" };

  return { ok: true, supabase, user, tenantId, payload };
}

function revalidateFinanceSteeringAttentionSurfaces() {
  revalidatePath(Routes.finance.root);
  revalidatePath(Routes.finance.steering);
}

export async function acknowledgeFinanceSteeringWorkflowSignal(
  notificationId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await loadOwnedFinanceSteeringNotification(notificationId);
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const res = await applyFinanceSteeringWorkflowAcknowledge(ctx.supabase, {
    tenantId: ctx.tenantId,
    ownerUserId: ctx.user.id,
    actorUserId: ctx.user.id,
    payload: ctx.payload,
    sourceNotificationId: notificationId,
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidateFinanceSteeringAttentionSurfaces();
  return { ok: true };
}

export async function assignFinanceSteeringWorkflowSignal(
  notificationId: string,
  assigneeUserId?: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await loadOwnedFinanceSteeringNotification(notificationId);
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const target = assigneeUserId ?? ctx.user.id;
  const actorHasFinanceManage = await hasPermission(ctx.supabase, "finance.manage");
  const actorHasFinanceWrite = await hasPermission(ctx.supabase, "finance.write");

  const res = await applyFinanceSteeringWorkflowAssign(ctx.supabase, {
    tenantId: ctx.tenantId,
    ownerUserId: ctx.user.id,
    actorUserId: ctx.user.id,
    payload: ctx.payload,
    sourceNotificationId: notificationId,
    assigneeUserId: target,
    actorHasFinanceManage,
    actorHasFinanceWrite,
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidateFinanceSteeringAttentionSurfaces();
  return { ok: true };
}

export async function unassignFinanceSteeringWorkflowSignal(
  notificationId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await loadOwnedFinanceSteeringNotification(notificationId);
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const actorHasFinanceManage = await hasPermission(ctx.supabase, "finance.manage");

  const res = await applyFinanceSteeringWorkflowUnassign(ctx.supabase, {
    tenantId: ctx.tenantId,
    ownerUserId: ctx.user.id,
    actorUserId: ctx.user.id,
    payload: ctx.payload,
    actorHasFinanceManage,
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidateFinanceSteeringAttentionSurfaces();
  return { ok: true };
}

export async function completeFinanceSteeringWorkflowSignal(
  notificationId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await loadOwnedFinanceSteeringNotification(notificationId);
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const actorHasFinanceManage = await hasPermission(ctx.supabase, "finance.manage");

  const res = await applyFinanceSteeringWorkflowComplete(ctx.supabase, {
    tenantId: ctx.tenantId,
    ownerUserId: ctx.user.id,
    actorUserId: ctx.user.id,
    payload: ctx.payload,
    actorHasFinanceManage,
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidateFinanceSteeringAttentionSurfaces();
  return { ok: true };
}
