"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import {
  FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE,
} from "@/lib/finance/finance-steering-notification-model";
import { parseFinanceSteeringNotificationPayload } from "@/lib/finance/finance-steering-notification-list";
import { financeSteeringSetDismissUntil, financeSteeringClearDismissUntil } from "@/lib/finance/finance-steering-notification-suppression";
import { markFinanceSteeringWorkflowDismissedForSignal } from "@/lib/finance/finance-steering-workflow";

const DISMISS_DAYS = 7;

export async function dismissFinanceSteeringInAppNotification(
  notificationId: string
): Promise<{ ok: boolean; error?: string }> {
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
  const tenantId = profile?.tenant_id as string | undefined;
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

  const { error: upErr } = await supabase
    .from("hr_core_notifications")
    .update({ is_archived: true })
    .eq("id", notificationId)
    .eq("user_id", user.id);
  if (upErr) return { ok: false, error: upErr.message };

  const payload = parseFinanceSteeringNotificationPayload((row as { payload: unknown }).payload);
  if (payload) {
    try {
      await markFinanceSteeringWorkflowDismissedForSignal(supabase, {
        tenantId,
        ownerUserId: user.id,
        payload,
        sourceNotificationId: notificationId,
        dismissedByUserId: user.id,
      });
    } catch {
      /* workflow optional if migration not applied */
    }
    try {
      const service = await createServiceRoleClient();
      const dismissUntil = new Date(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000).toISOString();
      await financeSteeringSetDismissUntil(service, tenantId, user.id, payload.ruleId, payload.contextKey, dismissUntil);
    } catch {
      /* service role optional in some dev setups */
    }
  }

  revalidatePath(Routes.finance.root);
  revalidatePath(Routes.finance.steering);
  return { ok: true };
}

export async function restoreFinanceSteeringInAppNotifications(
  notificationIds: readonly string[]
): Promise<{ ok: boolean; error?: string }> {
  const ids = [...new Set(notificationIds.filter(Boolean))];
  if (ids.length === 0) return { ok: true };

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
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const { data: rows, error: readErr } = await supabase
    .from("hr_core_notifications")
    .select("id, user_id, payload")
    .eq("source_type", FINANCE_STEERING_NOTIFICATION_SOURCE_TYPE)
    .in("id", ids);
  if (readErr) return { ok: false, error: readErr.message };

  const owned = (rows ?? []).filter((r) => (r as { user_id: string }).user_id === user.id);
  if (owned.length !== ids.length) return { ok: false, error: "not_found" };

  const { error: upErr } = await supabase
    .from("hr_core_notifications")
    .update({ is_archived: false })
    .eq("user_id", user.id)
    .in("id", ids);
  if (upErr) return { ok: false, error: upErr.message };

  try {
    const service = await createServiceRoleClient();
    for (const row of owned) {
      const payload = parseFinanceSteeringNotificationPayload((row as { payload: unknown }).payload);
      if (!payload) continue;
      await financeSteeringClearDismissUntil(
        service,
        tenantId,
        user.id,
        payload.ruleId,
        payload.contextKey
      );
    }
  } catch {
    /* service role optional in some dev setups */
  }

  revalidatePath(Routes.finance.root);
  revalidatePath(Routes.finance.steering);
  return { ok: true };
}
