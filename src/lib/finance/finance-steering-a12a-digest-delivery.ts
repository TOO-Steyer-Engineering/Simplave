import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { MailServiceMailProvider } from "@/lib/mail/mailservice-provider";
import { ResendMailProvider } from "@/lib/mail/resend-provider";
import {
  financeSteeringA12aDigestFrequencyMatchesPeriodKey,
  financeSteeringFormatDigestPlainText,
  type FinanceSteeringDigestItemV1,
} from "./finance-steering-a11a-digest";
import { financeSteeringFetchExternalDeliveryPreferences } from "./finance-steering-a11a-preferences";
import { resolveFinanceSteeringSendFrom } from "./finance-steering-mail-from";
import { financeSteeringTenantExternalEmailAllowedAdmin } from "./finance-steering-a11a-external-delivery";

const DIGEST_SEND_CAP = 50;

type DigestLedgerRow = {
  tenant_id: string;
  user_id: string;
  period_key: string;
  items: unknown;
};

function parseDigestItems(raw: unknown): FinanceSteeringDigestItemV1[] {
  if (!Array.isArray(raw)) return [];
  const out: FinanceSteeringDigestItemV1[] = [];
  for (const it of raw) {
    if (!it || typeof it !== "object") continue;
    const o = it as Record<string, unknown>;
    if (o.v !== 1) continue;
    const ruleId = typeof o.ruleId === "string" ? o.ruleId : "";
    const contextKey = typeof o.contextKey === "string" ? o.contextKey : "";
    const titleLine = typeof o.titleLine === "string" ? o.titleLine : "";
    const bodyLine = typeof o.bodyLine === "string" ? o.bodyLine : "";
    const link = o.link === null || typeof o.link === "string" ? o.link : null;
    if (!ruleId || !contextKey) continue;
    out.push({ v: 1, ruleId, contextKey, titleLine, bodyLine, link });
    if (out.length >= DIGEST_SEND_CAP) break;
  }
  return out;
}

async function fetchProfileEmailForUser(service: SupabaseClient, userId: string): Promise<string> {
  const { data: byId } = await service.from("profiles").select("email").eq("id", userId).maybeSingle();
  const e1 = (byId as { email?: string | null } | null)?.email?.trim() ?? "";
  if (e1) return e1;
  const { data: byUserId, error } = await service.from("profiles").select("email").eq("user_id", userId).maybeSingle();
  if (error) return "";
  return (byUserId as { email?: string | null } | null)?.email?.trim() ?? "";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * A12a — Sends digest emails from the A11a ledger with claim + send_log dedupe (no second in-app truth).
 */
export async function processFinanceSteeringA12aDigestDelivery(args: {
  service: SupabaseClient;
  limit?: number;
  tenantId?: string | null;
  recoverClaims?: boolean;
}): Promise<{ sent: number; skipped: number; failed: number; released: number; claimsRecovered: number }> {
  const limit = args.limit ?? 25;
  let sent = 0;
  let skipped = 0;
  let failed = 0;
  let released = 0;
  let claimsRecovered = 0;

  if (args.recoverClaims !== false) {
    const { data: cr } = await args.service.rpc("finance_steering_a12a_recover_digest_claims");
    claimsRecovered = typeof cr === "number" ? cr : Number(cr) || 0;
  }

  const { data: rows, error: claimErr } = await args.service.rpc("finance_steering_a12a_claim_digest_ledger_batch", {
    p_limit: limit,
    p_tenant_id: args.tenantId ?? null,
  });

  if (claimErr) {
    return { sent: 0, skipped: 0, failed: 0, released: 0, claimsRecovered };
  }
  if (!rows?.length) {
    return { sent: 0, skipped: 0, failed: 0, released: 0, claimsRecovered };
  }

  for (const raw of rows as DigestLedgerRow[]) {
    const tenantId = raw.tenant_id;
    const userId = raw.user_id;
    const periodKey = raw.period_key;
    const items = parseDigestItems(raw.items);
    if (items.length === 0) {
      await args.service.rpc("finance_steering_a12a_release_digest_claim", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      released += 1;
      continue;
    }

    const tenantOk = await financeSteeringTenantExternalEmailAllowedAdmin(args.service, tenantId);
    if (!tenantOk) {
      await args.service.rpc("finance_steering_a12a_release_digest_claim", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      released += 1;
      skipped += 1;
      continue;
    }

    const prefs = await financeSteeringFetchExternalDeliveryPreferences(args.service, tenantId, userId);
    if (!prefs.email_enabled || prefs.email_frequency === "off") {
      await args.service.rpc("finance_steering_a12a_release_digest_claim", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      released += 1;
      skipped += 1;
      continue;
    }

    const freqOk = financeSteeringA12aDigestFrequencyMatchesPeriodKey(periodKey, prefs.email_frequency);
    const weekly = periodKey.includes("-W");
    if (!freqOk) {
      await args.service.rpc("finance_steering_a12a_release_digest_claim", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      released += 1;
      skipped += 1;
      continue;
    }

    const resolvedFrom = await resolveFinanceSteeringSendFrom({
      service: args.service,
      tenantId,
      userId,
    });
    const provider = resolvedFrom?.viaMailbox
      ? new MailServiceMailProvider(tenantId)
      : new ResendMailProvider();
    const cfg = provider.validateConfig();
    if (!resolvedFrom || !cfg.valid) {
      await args.service.rpc("finance_steering_a12a_release_digest_claim", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      released += 1;
      skipped += 1;
      continue;
    }
    const mailFrom = resolvedFrom.from;

    const email = await fetchProfileEmailForUser(args.service, userId);
    if (!email) {
      await args.service.rpc("finance_steering_a12a_release_digest_claim", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      released += 1;
      skipped += 1;
      continue;
    }

    const plain = financeSteeringFormatDigestPlainText(items);
    const subject = weekly
      ? `Finance steering weekly digest (${periodKey})`
      : `Finance steering daily digest (${periodKey})`;
    const bodyHtml = `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(plain)}</pre>`;

    const res = await provider.send({
      to: email,
      from: mailFrom,
      replyTo: null,
      bcc: null,
      subject,
      bodyHtml,
      bodyText: plain,
      attachments: [],
      metadata: {
        documentType: "FINANCE_STEERING_A11A_DIGEST",
        documentId: periodKey,
        executionId: `${tenantId}:${userId}`,
      },
    });

    if (res.success) {
      await args.service.rpc("finance_steering_a12a_finalize_digest_send", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      sent += 1;
    } else {
      await args.service.rpc("finance_steering_a12a_release_digest_claim", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_period_key: periodKey,
      });
      released += 1;
      failed += 1;
    }
  }

  return { sent, skipped, failed, released, claimsRecovered };
}
