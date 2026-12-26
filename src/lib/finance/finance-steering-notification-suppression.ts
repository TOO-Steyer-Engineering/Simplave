import type { SupabaseClient } from "@supabase/supabase-js";

export type FinanceSteeringSuppressionRow = {
  tenant_id: string;
  user_id: string;
  rule_id: string;
  context_key: string;
  last_delivered_at: string;
  dismiss_until: string | null;
  acknowledged_at: string | null;
};

export function financeSteeringIsInCooldown(
  lastDeliveredAtIso: string,
  cooldownHours: number,
  nowMs: number
): boolean {
  const last = Date.parse(lastDeliveredAtIso);
  if (Number.isNaN(last)) return false;
  const until = last + cooldownHours * 60 * 60 * 1000;
  return nowMs < until;
}

export function financeSteeringIsDismissed(dismissUntilIso: string | null, nowMs: number): boolean {
  if (!dismissUntilIso) return false;
  const u = Date.parse(dismissUntilIso);
  if (Number.isNaN(u)) return false;
  return nowMs < u;
}

export async function financeSteeringFetchSuppressionRow(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  ruleId: string,
  contextKey: string
): Promise<FinanceSteeringSuppressionRow | null> {
  const { data, error } = await supabase
    .from("finance_steering_notification_suppression")
    .select("tenant_id, user_id, rule_id, context_key, last_delivered_at, dismiss_until, acknowledged_at")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("rule_id", ruleId)
    .eq("context_key", contextKey)
    .maybeSingle();
  if (error || !data) return null;
  return data as FinanceSteeringSuppressionRow;
}

export async function financeSteeringUpsertSuppressionAfterDelivery(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  ruleId: string,
  contextKey: string,
  deliveredAtIso: string
): Promise<void> {
  const { data: ex } = await supabase
    .from("finance_steering_notification_suppression")
    .select("tenant_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("rule_id", ruleId)
    .eq("context_key", contextKey)
    .maybeSingle();
  if (ex) {
    await supabase
      .from("finance_steering_notification_suppression")
      .update({ last_delivered_at: deliveredAtIso })
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .eq("rule_id", ruleId)
      .eq("context_key", contextKey);
    return;
  }
  await supabase.from("finance_steering_notification_suppression").insert({
    tenant_id: tenantId,
    user_id: userId,
    rule_id: ruleId,
    context_key: contextKey,
    last_delivered_at: deliveredAtIso,
  });
}

export async function financeSteeringSetDismissUntil(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  ruleId: string,
  contextKey: string,
  dismissUntilIso: string
): Promise<void> {
  const { data: ex } = await supabase
    .from("finance_steering_notification_suppression")
    .select("tenant_id, user_id, rule_id, context_key")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("rule_id", ruleId)
    .eq("context_key", contextKey)
    .maybeSingle();
  if (ex) {
    await supabase
      .from("finance_steering_notification_suppression")
      .update({ dismiss_until: dismissUntilIso })
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .eq("rule_id", ruleId)
      .eq("context_key", contextKey);
    return;
  }
  await supabase.from("finance_steering_notification_suppression").insert({
    tenant_id: tenantId,
    user_id: userId,
    rule_id: ruleId,
    context_key: contextKey,
    last_delivered_at: new Date().toISOString(),
    dismiss_until: dismissUntilIso,
  });
}

export async function financeSteeringClearDismissUntil(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  ruleId: string,
  contextKey: string
): Promise<void> {
  await supabase
    .from("finance_steering_notification_suppression")
    .update({ dismiss_until: null })
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("rule_id", ruleId)
    .eq("context_key", contextKey);
}
