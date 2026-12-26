"use server";

import "server-only";

import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { listOpenItems } from "@/lib/finance/open-items-service";
import {
  fetchBridgePublicToFinanceMap,
  fetchDunningNoticesForFinanceInvoices,
} from "@/lib/finance/dunning-receivables-bridge-read";
import {
  aggregateDunningQueueByCustomer,
  formatDunningQueueBriefing,
  type DunningQueueCustomerRow,
} from "./dunning-queue-briefing";

export type DunningQueueBriefingResult =
  | { ok: true; briefing: string; topCustomer: DunningQueueCustomerRow | null }
  | { ok: false; error: string };

export async function loadSentDunningLevelsByCustomer(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  items: Awaited<ReturnType<typeof listOpenItems>>,
): Promise<Map<string, number[]>> {
  const bridge = await fetchBridgePublicToFinanceMap(
    supabase,
    tenantId,
    items.map((i) => i.id),
  );
  const financeIds = [...new Set([...bridge.values()])];
  const noticesByFinance = await fetchDunningNoticesForFinanceInvoices(
    supabase,
    tenantId,
    financeIds,
  );

  const financeToPublicCustomer = new Map<string, string>();
  for (const item of items) {
    const finId = bridge.get(item.id);
    if (finId) financeToPublicCustomer.set(finId, item.customer_id);
  }

  const out = new Map<string, number[]>();
  const customerIds = [...new Set(items.map((i) => i.customer_id))];
  for (const customerId of customerIds) {
    out.set(customerId, []);
  }

  for (const [financeInvoiceId, notices] of noticesByFinance) {
    const customerId = financeToPublicCustomer.get(financeInvoiceId);
    if (!customerId) continue;
    const sentLevels = notices
      .filter((n) => n.status === "sent")
      .map((n) => n.dunning_level)
      .filter((l): l is number => typeof l === "number" && l >= 1 && l <= 3);
    if (sentLevels.length === 0) continue;
    const existing = out.get(customerId) ?? [];
    out.set(customerId, [...existing, ...sentLevels]);
  }

  return out;
}

export async function getDunningQueueBriefing(): Promise<DunningQueueBriefingResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const items = await listOpenItems(supabase, tenantId, {
    dunningEligibleOnly: true,
    limit: 200,
  });

  const sentLevels = await loadSentDunningLevelsByCustomer(supabase, tenantId, items);
  const rows = aggregateDunningQueueByCustomer(items, sentLevels);
  const asOf = new Date().toISOString().slice(0, 10);

  return {
    ok: true,
    briefing: formatDunningQueueBriefing(rows, asOf),
    topCustomer: rows[0] ?? null,
  };
}

/** Für chat-context.ts (gleiche Datenbasis, kompakteres Format). */
export async function loadDunningQueueRowsForContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
): Promise<DunningQueueCustomerRow[]> {
  const items = await listOpenItems(supabase, tenantId, {
    dunningEligibleOnly: true,
    limit: 100,
  });
  if (items.length === 0) return [];
  const sentLevels = await loadSentDunningLevelsByCustomer(supabase, tenantId, items);
  return aggregateDunningQueueByCustomer(items, sentLevels);
}
