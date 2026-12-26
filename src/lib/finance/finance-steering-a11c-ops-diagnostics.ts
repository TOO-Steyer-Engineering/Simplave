import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { FinanceSteeringWorkflowStatus } from "./finance-steering-workflow";
import { financeSteeringA12aFetchRecentHeartbeats, type FinanceSteeringA12aHeartbeatRow } from "./finance-steering-a12a-job-heartbeat";

export type FinanceSteeringOpsWorkflowCounts = Record<FinanceSteeringWorkflowStatus, number>;

export type FinanceSteeringOpsOutboxSample = {
  id: string;
  channel?: string;
  status: string;
  last_error: string | null;
  created_at: string;
  is_terminal_failure?: boolean | null;
  next_retry_at?: string | null;
};

export type FinanceSteeringOpsOutboxChannelBundle = {
  pending: number;
  processing: number;
  sent: number;
  stubbed: number;
  failed: number;
  skipped: number;
};

export type FinanceSteeringOpsDiagnostics = {
  tenantExternalEmailAllowed: boolean;
  tenantExternalPushAllowed: boolean;
  mailFromConfigured: boolean;
  resendConfigValid: boolean;
  pushEnvEnabled: boolean;
  workflowCounts: FinanceSteeringOpsWorkflowCounts;
  outboxPending: number;
  outboxProcessing: number;
  outboxSent: number;
  outboxStubbed: number;
  outboxFailed: number;
  outboxSkipped: number;
  outboxChannels: {
    email: FinanceSteeringOpsOutboxChannelBundle;
    push: FinanceSteeringOpsOutboxChannelBundle;
  };
  outboxSamples: {
    pending: FinanceSteeringOpsOutboxSample[];
    stubbed: FinanceSteeringOpsOutboxSample[];
    failed: FinanceSteeringOpsOutboxSample[];
  };
  digestLedgerRowCount: number;
  digestLatestUpdatedAt: string | null;
  suppressionRowsWithFutureDismiss: number;
  outboxRetryableFailed: number;
  outboxTerminalFailed: number;
  digestBacklogRows: number;
  digestSentLogCount: number;
  recentJobHeartbeats: FinanceSteeringA12aHeartbeatRow[];
};

const EMPTY_WORKFLOW: FinanceSteeringOpsWorkflowCounts = {
  open: 0,
  acknowledged: 0,
  in_progress: 0,
  completed: 0,
  dismissed: 0,
};

async function countOutboxByStatus(
  service: SupabaseClient,
  tenantId: string,
  status: string
): Promise<number> {
  const { count, error } = await service
    .from("finance_steering_external_delivery_outbox")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("status", status);
  if (error) return 0;
  return count ?? 0;
}

async function countOutboxFailedSplit(
  service: SupabaseClient,
  tenantId: string,
  terminal: boolean
): Promise<number> {
  const { count, error } = await service
    .from("finance_steering_external_delivery_outbox")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("status", "failed")
    .eq("is_terminal_failure", terminal);
  if (error) return 0;
  return count ?? 0;
}

async function countOutboxChannelStatus(
  service: SupabaseClient,
  tenantId: string,
  channel: "email" | "push",
  status: string
): Promise<number> {
  const { count, error } = await service
    .from("finance_steering_external_delivery_outbox")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("channel", channel)
    .eq("status", status);
  if (error) return 0;
  return count ?? 0;
}

async function loadOutboxChannelBundle(
  service: SupabaseClient,
  tenantId: string,
  channel: "email" | "push"
): Promise<FinanceSteeringOpsOutboxChannelBundle> {
  const [pending, processing, sent, stubbed, failed, skipped] = await Promise.all([
    countOutboxChannelStatus(service, tenantId, channel, "pending"),
    countOutboxChannelStatus(service, tenantId, channel, "processing"),
    countOutboxChannelStatus(service, tenantId, channel, "sent"),
    countOutboxChannelStatus(service, tenantId, channel, "stubbed"),
    countOutboxChannelStatus(service, tenantId, channel, "failed"),
    countOutboxChannelStatus(service, tenantId, channel, "skipped"),
  ]);
  return { pending, processing, sent, stubbed, failed, skipped };
}

export async function loadFinanceSteeringOpsDiagnostics(args: {
  service: SupabaseClient;
  tenantId: string;
  mailFromConfigured: boolean;
  resendConfigValid: boolean;
}): Promise<FinanceSteeringOpsDiagnostics> {
  const { service, tenantId } = args;
  const nowIso = new Date().toISOString();

  const { data: ts } = await service
    .from("tenant_settings")
    .select("finance_steering_external_email_allowed, finance_steering_external_push_allowed")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const tenantExternalEmailAllowed =
    (ts as { finance_steering_external_email_allowed?: boolean | null } | null)
      ?.finance_steering_external_email_allowed !== false;
  const tenantExternalPushAllowed =
    (ts as { finance_steering_external_push_allowed?: boolean | null } | null)
      ?.finance_steering_external_push_allowed !== false;

  const workflowCounts: FinanceSteeringOpsWorkflowCounts = { ...EMPTY_WORKFLOW };
  const { data: wfRows, error: wfErr } = await service
    .from("finance_steering_workflow_items")
    .select("status")
    .eq("tenant_id", tenantId);
  if (!wfErr && wfRows) {
    for (const r of wfRows) {
      const s = (r as { status: FinanceSteeringWorkflowStatus }).status;
      if (s in workflowCounts) workflowCounts[s] += 1;
    }
  }

  const [outboxPending, outboxProcessing, outboxSent, outboxStubbed, outboxFailed, outboxSkipped] =
    await Promise.all([
      countOutboxByStatus(service, tenantId, "pending"),
      countOutboxByStatus(service, tenantId, "processing"),
      countOutboxByStatus(service, tenantId, "sent"),
      countOutboxByStatus(service, tenantId, "stubbed"),
      countOutboxByStatus(service, tenantId, "failed"),
      countOutboxByStatus(service, tenantId, "skipped"),
    ]);

  const [outboxChannelsEmail, outboxChannelsPush] = await Promise.all([
    loadOutboxChannelBundle(service, tenantId, "email"),
    loadOutboxChannelBundle(service, tenantId, "push"),
  ]);

  const fetchSamples = async (status: string): Promise<FinanceSteeringOpsOutboxSample[]> => {
    const { data } = await service
      .from("finance_steering_external_delivery_outbox")
      .select("id, channel, status, last_error, created_at, is_terminal_failure, next_retry_at")
      .eq("tenant_id", tenantId)
      .eq("status", status)
      .order("created_at", { ascending: false })
      .limit(5);
    return (data ?? []) as FinanceSteeringOpsOutboxSample[];
  };

  const [pendingSamples, stubbedSamples, failedSamples] = await Promise.all([
    fetchSamples("pending"),
    fetchSamples("stubbed"),
    fetchSamples("failed"),
  ]);

  const { count: digestCount } = await service
    .from("finance_steering_external_digest_ledger")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId);

  const { data: digestLatest } = await service
    .from("finance_steering_external_digest_ledger")
    .select("updated_at")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { count: supDismiss } = await service
    .from("finance_steering_notification_suppression")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .not("dismiss_until", "is", null)
    .gt("dismiss_until", nowIso);

  const [outboxRetryableFailed, outboxTerminalFailed] = await Promise.all([
    countOutboxFailedSplit(service, tenantId, false),
    countOutboxFailedSplit(service, tenantId, true),
  ]);

  let digestBacklogRows = 0;
  const { data: backlogRpc, error: backlogErr } = await service.rpc("finance_steering_a12a_digest_backlog_count", {
    p_tenant_id: tenantId,
  });
  if (!backlogErr) {
    digestBacklogRows = typeof backlogRpc === "number" ? backlogRpc : Number(backlogRpc) || 0;
  }

  const { count: digestSentCount, error: digestSentErr } = await service
    .from("finance_steering_external_digest_send_log")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId);

  const recentJobHeartbeats = await financeSteeringA12aFetchRecentHeartbeats(service, 12);

  return {
    tenantExternalEmailAllowed,
    tenantExternalPushAllowed,
    mailFromConfigured: args.mailFromConfigured,
    resendConfigValid: args.resendConfigValid,
    pushEnvEnabled: process.env.ERP_FINANCE_STEERING_PUSH_ENABLED === "true",
    workflowCounts,
    outboxPending,
    outboxProcessing,
    outboxSent,
    outboxStubbed,
    outboxFailed,
    outboxSkipped,
    outboxChannels: {
      email: outboxChannelsEmail,
      push: outboxChannelsPush,
    },
    outboxSamples: {
      pending: pendingSamples,
      stubbed: stubbedSamples,
      failed: failedSamples,
    },
    digestLedgerRowCount: digestCount ?? 0,
    digestLatestUpdatedAt:
      (digestLatest as { updated_at?: string } | null)?.updated_at ?? null,
    suppressionRowsWithFutureDismiss: supDismiss ?? 0,
    outboxRetryableFailed,
    outboxTerminalFailed,
    digestBacklogRows,
    digestSentLogCount: digestSentErr ? 0 : (digestSentCount ?? 0),
    recentJobHeartbeats,
  };
}
