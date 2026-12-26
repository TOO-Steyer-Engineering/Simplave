import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { MailServiceMailProvider } from "@/lib/mail/mailservice-provider";
import { ResendMailProvider } from "@/lib/mail/resend-provider";
import {
  financeSteeringDigestPeriodKeyDaily,
  financeSteeringDigestPeriodKeyWeekly,
  financeSteeringMergeDigestItemsDeduped,
  type FinanceSteeringDigestItemV1,
} from "./finance-steering-a11a-digest";
import { financeSteeringExternalEmailEligibleForFrequency } from "./finance-steering-a11a-channel-contract";
import { resolveFinanceSteeringSendFrom } from "./finance-steering-mail-from";
import type { FinanceSteeringExternalDeliveryPreferencesRow } from "./finance-steering-a11a-preferences";
import { normalizeFinanceSteeringExternalPreferencesRow } from "./finance-steering-a11a-preferences";
import { financeSteeringExternalResolveImmediateMirrorChannel } from "./finance-steering-a12c-external-mirror-routing";
import type { FinanceSteeringNotificationContext, FinanceSteeringNotificationKind } from "./finance-steering-notification-model";
import {
  FINANCE_STEERING_OUTBOX_MAX_ATTEMPTS,
  financeSteeringOutboxIsTerminalProviderError,
  financeSteeringOutboxNextRetryIsoUtc,
} from "./finance-steering-a12a-outbox-retry";

export type FinanceSteeringExternalOutboxPayloadV1 = {
  readonly v: 1;
  readonly ruleId: string;
  readonly contextKey: string;
  readonly context: FinanceSteeringNotificationContext;
  readonly kind: FinanceSteeringNotificationKind;
  readonly resolvedTitle: string;
  readonly resolvedBody: string;
  readonly link: string | null;
};

const DIGEST_MAX_ITEMS = 50;

async function financeSteeringAppendDigestLedgerItem(
  service: SupabaseClient,
  tenantId: string,
  userId: string,
  periodKey: string,
  item: FinanceSteeringDigestItemV1
): Promise<void> {
  const { data } = await service
    .from("finance_steering_external_digest_ledger")
    .select("items")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .eq("period_key", periodKey)
    .maybeSingle();
  const existingRaw = (data as { items?: unknown } | null)?.items;
  const existing: FinanceSteeringDigestItemV1[] = Array.isArray(existingRaw)
    ? (existingRaw as FinanceSteeringDigestItemV1[])
    : [];
  const merged = financeSteeringMergeDigestItemsDeduped(existing, [item], DIGEST_MAX_ITEMS);
  await service.from("finance_steering_external_digest_ledger").upsert(
    {
      tenant_id: tenantId,
      user_id: userId,
      period_key: periodKey,
      items: merged,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,user_id,period_key" }
  );
}

/**
 * After successful in-app delivery, optionally enqueue external email/push or digest ledger row.
 * Uses same traceable payload keys as A10; respects opt-in and channel/frequency contract (A12c push).
 */
export async function financeSteeringMaybeEnqueueExternalEmailAfterInApp(args: {
  service: SupabaseClient;
  tenantId: string;
  userId: string;
  kind: FinanceSteeringNotificationKind;
  context: FinanceSteeringNotificationContext;
  contextKey: string;
  ruleId: string;
  signalTitleResolved: string;
  signalBodyResolved: string;
  link: string | null;
  tenantEmailAllowed: boolean;
  tenantPushAllowed: boolean;
  prefs: FinanceSteeringExternalDeliveryPreferencesRow;
  deliveredAtIso: string;
}): Promise<void> {
  const freq = args.prefs.email_frequency;

  if (freq === "digest_daily" || freq === "digest_weekly") {
    if (!args.tenantEmailAllowed) return;
    if (!args.prefs.email_enabled) return;
    if (!financeSteeringExternalEmailEligibleForFrequency(args.kind, freq)) return;

    const nowMs = Date.parse(args.deliveredAtIso);
    if (Number.isNaN(nowMs)) return;
    const periodKey =
      freq === "digest_daily"
        ? financeSteeringDigestPeriodKeyDaily(nowMs)
        : financeSteeringDigestPeriodKeyWeekly(nowMs);
    const item: FinanceSteeringDigestItemV1 = {
      v: 1,
      ruleId: args.ruleId,
      contextKey: args.contextKey,
      titleLine: args.signalTitleResolved,
      bodyLine: args.signalBodyResolved,
      link: args.link,
    };
    await financeSteeringAppendDigestLedgerItem(args.service, args.tenantId, args.userId, periodKey, item);
    return;
  }

  const mirror = financeSteeringExternalResolveImmediateMirrorChannel({
    kind: args.kind,
    tenantEmailAllowed: args.tenantEmailAllowed,
    tenantPushAllowed: args.tenantPushAllowed,
    prefs: args.prefs,
  });
  if (mirror === null) return;

  const payload: FinanceSteeringExternalOutboxPayloadV1 = {
    v: 1,
    ruleId: args.ruleId,
    contextKey: args.contextKey,
    context: args.context,
    kind: args.kind,
    resolvedTitle: args.signalTitleResolved,
    resolvedBody: args.signalBodyResolved,
    link: args.link,
  };

  if (mirror === "push") {
    const idem = `${args.tenantId}:${args.userId}:push:immediate:${args.ruleId}:${args.contextKey}:${args.deliveredAtIso}`;
    const { error } = await args.service.from("finance_steering_external_delivery_outbox").insert({
      tenant_id: args.tenantId,
      user_id: args.userId,
      channel: "push",
      status: "pending",
      idempotency_key: idem,
      payload: payload as unknown as Record<string, unknown>,
    });
    if (error?.code === "23505") return;
    return;
  }

  const idem = `${args.tenantId}:${args.userId}:email:immediate:${args.ruleId}:${args.contextKey}:${args.deliveredAtIso}`;
  const { error } = await args.service.from("finance_steering_external_delivery_outbox").insert({
    tenant_id: args.tenantId,
    user_id: args.userId,
    channel: "email",
    status: "pending",
    idempotency_key: idem,
    payload: payload as unknown as Record<string, unknown>,
  });
  if (error?.code === "23505") return;
}

export async function financeSteeringPrefetchExternalPrefsForDelivery(
  service: SupabaseClient,
  tenantId: string,
  userIds: readonly string[]
): Promise<Map<string, FinanceSteeringExternalDeliveryPreferencesRow>> {
  const map = new Map<string, FinanceSteeringExternalDeliveryPreferencesRow>();
  if (userIds.length === 0) return map;
  const unique = [...new Set(userIds)];
  for (const id of unique) {
    map.set(id, normalizeFinanceSteeringExternalPreferencesRow(null, tenantId, id));
  }
  const { data } = await service
    .from("finance_steering_external_delivery_preferences")
    .select("tenant_id, user_id, email_enabled, email_frequency, push_enabled, push_frequency, from_email_account_id, updated_at")
    .eq("tenant_id", tenantId)
    .in("user_id", unique);
  for (const row of data ?? []) {
    const r = row as FinanceSteeringExternalDeliveryPreferencesRow;
    map.set(r.user_id, normalizeFinanceSteeringExternalPreferencesRow(r, tenantId, r.user_id));
  }
  return map;
}

export async function financeSteeringTenantExternalEmailAllowedAdmin(
  service: SupabaseClient,
  tenantId: string
): Promise<boolean> {
  const { data } = await service
    .from("tenant_settings")
    .select("finance_steering_external_email_allowed")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const row = data as { finance_steering_external_email_allowed?: boolean | null } | null;
  if (row?.finance_steering_external_email_allowed === false) return false;
  return true;
}

export async function financeSteeringTenantExternalPushAllowedAdmin(
  service: SupabaseClient,
  tenantId: string
): Promise<boolean> {
  const { data } = await service
    .from("tenant_settings")
    .select("finance_steering_external_push_allowed")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const row = data as { finance_steering_external_push_allowed?: boolean | null } | null;
  if (row?.finance_steering_external_push_allowed === false) return false;
  return true;
}

type FinanceSteeringOutboxWorkerRow = {
  id: string;
  tenant_id: string;
  user_id: string;
  channel: string;
  payload: unknown;
  attempt_count: number;
};

function isFinanceSteeringExternalOutboxPayloadV1(
  x: unknown
): x is FinanceSteeringExternalOutboxPayloadV1 {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    o.v === 1 &&
    typeof o.ruleId === "string" &&
    typeof o.contextKey === "string" &&
    typeof o.resolvedTitle === "string" &&
    typeof o.resolvedBody === "string"
  );
}

/**
 * Worker hook: claims pending/retryable failed rows (SKIP LOCKED), processes with idempotent state transitions.
 * Stubbed/sent/failed terminal paths are preserved; mail missing → stubbed; profile email missing → terminal failed.
 */
export async function processFinanceSteeringExternalDeliveryOutbox(args: {
  service: SupabaseClient;
  limit?: number;
  recoverStuckProcessing?: boolean;
}): Promise<{
  recovered: number;
  sent: number;
  stubbed: number;
  failed: number;
  tallies: { email: { sent: number; stubbed: number; failed: number }; push: { sent: number; stubbed: number; failed: number } };
}> {
  const limit = args.limit ?? 25;
  let sent = 0;
  let stubbed = 0;
  let failed = 0;
  let recovered = 0;
  const tallies = {
    email: { sent: 0, stubbed: 0, failed: 0 },
    push: { sent: 0, stubbed: 0, failed: 0 },
  };

  if (args.recoverStuckProcessing !== false) {
    const { data: rec } = await args.service.rpc("finance_steering_a12a_recover_outbox_processing", {
      p_stale_after: "15 minutes",
    });
    recovered = typeof rec === "number" ? rec : Number(rec) || 0;
  }

  const { data: rows, error: qErr } = await args.service.rpc("finance_steering_a12a_claim_outbox_batch", {
    p_limit: limit,
  });

  if (qErr) {
    return { recovered, sent: 0, stubbed: 0, failed: 0, tallies };
  }
  if (!rows?.length) {
    return { recovered, sent: 0, stubbed: 0, failed: 0, tallies };
  }

  const nowIso = new Date().toISOString();
  const nowMs = Date.now();

  for (const row of rows as FinanceSteeringOutboxWorkerRow[]) {
    const id = row.id;

    if (row.channel !== "email" && row.channel !== "push") {
      await args.service
        .from("finance_steering_external_delivery_outbox")
        .update({
          status: "failed",
          processed_at: nowIso,
          processing_started_at: null,
          last_error: "unknown_outbox_channel",
          attempt_count: row.attempt_count + 1,
          is_terminal_failure: true,
          next_retry_at: null,
        })
        .eq("id", id);
      failed += 1;
      continue;
    }

    const channelKey = row.channel === "push" ? "push" : "email";

    if (!isFinanceSteeringExternalOutboxPayloadV1(row.payload)) {
      await args.service
        .from("finance_steering_external_delivery_outbox")
        .update({
          status: "failed",
          processed_at: nowIso,
          processing_started_at: null,
          last_error: "invalid_outbox_payload",
          attempt_count: row.attempt_count + 1,
          is_terminal_failure: true,
          next_retry_at: null,
        })
        .eq("id", id);
      failed += 1;
      tallies[channelKey].failed += 1;
      continue;
    }

    if (row.channel === "push") {
      const pushEnabled = process.env.ERP_FINANCE_STEERING_PUSH_ENABLED === "true";
      if (!pushEnabled) {
        await args.service
          .from("finance_steering_external_delivery_outbox")
          .update({
            status: "stubbed",
            processed_at: nowIso,
            processing_started_at: null,
            last_error: "push_provider_not_configured",
            is_terminal_failure: false,
            next_retry_at: null,
          })
          .eq("id", id);
        stubbed += 1;
        tallies.push.stubbed += 1;
        continue;
      }
      await args.service
        .from("finance_steering_external_delivery_outbox")
        .update({
          status: "stubbed",
          processed_at: nowIso,
          processing_started_at: null,
          last_error: "push_delivery_stub_a12c",
          is_terminal_failure: false,
          next_retry_at: null,
        })
        .eq("id", id);
      stubbed += 1;
      tallies.push.stubbed += 1;
      continue;
    }

    const resolvedFrom = await resolveFinanceSteeringSendFrom({
      service: args.service,
      tenantId: row.tenant_id,
      userId: row.user_id,
    });
    const provider = resolvedFrom?.viaMailbox
      ? new MailServiceMailProvider(row.tenant_id)
      : new ResendMailProvider();
    const cfg = provider.validateConfig();
    if (!resolvedFrom || !cfg.valid) {
      await args.service
        .from("finance_steering_external_delivery_outbox")
        .update({
          status: "stubbed",
          processed_at: nowIso,
          processing_started_at: null,
          last_error: !cfg.valid ? "mail_provider_not_configured" : "missing_ERP_FINANCE_STEERING_MAIL_FROM",
          is_terminal_failure: false,
          next_retry_at: null,
        })
        .eq("id", id);
      stubbed += 1;
      tallies.email.stubbed += 1;
      continue;
    }
    const mailFrom = resolvedFrom.from;

    const email = await fetchProfileEmailForUser(args.service, row.user_id);
    if (!email) {
      await args.service
        .from("finance_steering_external_delivery_outbox")
        .update({
          status: "failed",
          processed_at: nowIso,
          processing_started_at: null,
          last_error: "missing_profile_email",
          attempt_count: row.attempt_count + 1,
          is_terminal_failure: true,
          next_retry_at: null,
        })
        .eq("id", id);
      failed += 1;
      tallies.email.failed += 1;
      continue;
    }

    const p = row.payload;
    const subject = `Finance steering: ${p.resolvedTitle}`;
    const bodyHtml = `<p>${escapeHtml(p.resolvedBody).replace(/\n/g, "<br/>")}</p>${
      p.link ? `<p><a href="${escapeHtml(p.link)}">${escapeHtml(p.link)}</a></p>` : ""
    }`;
    const res = await provider.send({
      to: email,
      from: mailFrom,
      replyTo: null,
      bcc: null,
      subject,
      bodyHtml,
      bodyText: p.resolvedBody + (p.link ? `\n\n${p.link}` : ""),
      attachments: [],
      metadata: {
        documentType: "FINANCE_STEERING_A11A",
        documentId: p.ruleId,
        executionId: p.contextKey,
      },
    });

    if (res.success) {
      await args.service
        .from("finance_steering_external_delivery_outbox")
        .update({
          status: "sent",
          processed_at: nowIso,
          processing_started_at: null,
          last_error: null,
          next_retry_at: null,
          is_terminal_failure: false,
        })
        .eq("id", id);
      sent += 1;
      tallies.email.sent += 1;
    } else {
      const code = res.providerErrorCode ?? "send_failed";
      const nextAttempt = row.attempt_count + 1;
      const terminal =
        nextAttempt >= FINANCE_STEERING_OUTBOX_MAX_ATTEMPTS || financeSteeringOutboxIsTerminalProviderError(code);
      await args.service
        .from("finance_steering_external_delivery_outbox")
        .update({
          status: "failed",
          processed_at: nowIso,
          processing_started_at: null,
          last_error: code,
          attempt_count: nextAttempt,
          is_terminal_failure: terminal,
          next_retry_at: terminal
            ? null
            : financeSteeringOutboxNextRetryIsoUtc({
                attemptCountAfterIncrement: nextAttempt,
                nowMs,
              }),
        })
        .eq("id", id);
      failed += 1;
      tallies.email.failed += 1;
    }
  }

  return { recovered, sent, stubbed, failed, tallies };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function fetchProfileEmailForUser(service: SupabaseClient, userId: string): Promise<string> {
  const { data: byId } = await service.from("profiles").select("email").eq("id", userId).maybeSingle();
  const e1 = (byId as { email?: string | null } | null)?.email?.trim() ?? "";
  if (e1) return e1;
  const { data: byUserId, error } = await service.from("profiles").select("email").eq("user_id", userId).maybeSingle();
  if (error) return "";
  return (byUserId as { email?: string | null } | null)?.email?.trim() ?? "";
}
