"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { processFinanceSteeringExternalDeliveryOutbox } from "@/lib/finance/finance-steering-a11a-external-delivery";
import { processFinanceSteeringA12aDigestDelivery } from "@/lib/finance/finance-steering-a12a-digest-delivery";
import { financeSteeringA12aRecordJobHeartbeat } from "@/lib/finance/finance-steering-a12a-job-heartbeat";

export type SteeringOpsA12aFormState =
  | null
  | { ok: true; message: string }
  | { ok: false; message: string };

async function getFinanceManageTenantId(): Promise<{ tenantId: string } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "auth" };
  if (!(await hasPermission(supabase, "finance.manage"))) return { error: "forbidden" };
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = (profile as { tenant_id?: string } | null)?.tenant_id;
  if (!tenantId) return { error: "no_tenant" };
  return { tenantId };
}

export async function steeringOpsA12aRunOutboxAction(
  _prev: SteeringOpsA12aFormState,
  _formData: FormData
): Promise<SteeringOpsA12aFormState> {
  const ctx = await getFinanceManageTenantId();
  if ("error" in ctx) return { ok: false, message: ctx.error };
  try {
    const service = await createServiceRoleClient();
    const r = await processFinanceSteeringExternalDeliveryOutbox({ service, limit: 25 });
    await financeSteeringA12aRecordJobHeartbeat({
      service,
      jobKind: "outbox",
      stats: {
        recovered: r.recovered,
        sent: r.sent,
        stubbed: r.stubbed,
        failed: r.failed,
        tallies: r.tallies,
        limit: 25,
        manual: true,
        tenantHint: ctx.tenantId,
      },
    });
    revalidatePath("/dashboard/settings/finance/steering-ops");
    return {
      ok: true,
      message: `outbox: recovered ${r.recovered}, sent ${r.sent}, stubbed ${r.stubbed}, failed ${r.failed} (email: sent ${r.tallies.email.sent}/stub ${r.tallies.email.stubbed}/fail ${r.tallies.email.failed}; push: sent ${r.tallies.push.sent}/stub ${r.tallies.push.stubbed}/fail ${r.tallies.push.failed})`,
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

export async function steeringOpsA12aRunDigestAction(
  _prev: SteeringOpsA12aFormState,
  _formData: FormData
): Promise<SteeringOpsA12aFormState> {
  const ctx = await getFinanceManageTenantId();
  if ("error" in ctx) return { ok: false, message: ctx.error };
  try {
    const service = await createServiceRoleClient();
    const r = await processFinanceSteeringA12aDigestDelivery({
      service,
      limit: 10,
      tenantId: ctx.tenantId,
      recoverClaims: true,
    });
    await financeSteeringA12aRecordJobHeartbeat({
      service,
      jobKind: "digest",
      stats: {
        sent: r.sent,
        skipped: r.skipped,
        failed: r.failed,
        released: r.released,
        claimsRecovered: r.claimsRecovered,
        limit: 10,
        manual: true,
        tenantHint: ctx.tenantId,
      },
    });
    revalidatePath("/dashboard/settings/finance/steering-ops");
    return {
      ok: true,
      message: `digest: sent ${r.sent}, skipped ${r.skipped}, failed ${r.failed}, released ${r.released}`,
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

export async function steeringOpsA12aRequeueRetryableFailedAction(
  _prev: SteeringOpsA12aFormState,
  _formData: FormData
): Promise<SteeringOpsA12aFormState> {
  const ctx = await getFinanceManageTenantId();
  if ("error" in ctx) return { ok: false, message: ctx.error };
  try {
    const service = await createServiceRoleClient();
    const { data, error } = await service
      .from("finance_steering_external_delivery_outbox")
      .update({
        status: "pending",
        last_error: null,
        next_retry_at: null,
        processing_started_at: null,
        is_terminal_failure: false,
        processed_at: null,
      })
      .eq("tenant_id", ctx.tenantId)
      .eq("status", "failed")
      .eq("is_terminal_failure", false)
      .select("id");
    if (error) return { ok: false, message: error.message };
    revalidatePath("/dashboard/settings/finance/steering-ops");
    return { ok: true, message: `requeued failed (retryable): ${data?.length ?? 0} row(s)` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

export async function steeringOpsA12aRequeueStubbedAction(
  _prev: SteeringOpsA12aFormState,
  _formData: FormData
): Promise<SteeringOpsA12aFormState> {
  const ctx = await getFinanceManageTenantId();
  if ("error" in ctx) return { ok: false, message: ctx.error };
  try {
    const service = await createServiceRoleClient();
    const { data, error } = await service
      .from("finance_steering_external_delivery_outbox")
      .update({
        status: "pending",
        last_error: null,
        next_retry_at: null,
        processing_started_at: null,
        is_terminal_failure: false,
        processed_at: null,
      })
      .eq("tenant_id", ctx.tenantId)
      .eq("status", "stubbed")
      .select("id");
    if (error) return { ok: false, message: error.message };
    revalidatePath("/dashboard/settings/finance/steering-ops");
    return { ok: true, message: `requeued stubbed: ${data?.length ?? 0} row(s)` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}
