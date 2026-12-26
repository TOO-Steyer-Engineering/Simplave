/**
 * Serverseitige Aufbereitung der KI-Daten fuer Dashboard-Seiten (Server Components).
 * Liest ueber den RLS-Session-Client; gibt nur serialisierbare Sichten zurueck.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { listOpenItems } from "@/lib/finance/open-items-service";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "./ai-assist-policy";
import { listAiDrafts, type AiDraftRow, type AiDraftScope } from "./ai-drafts-service";
import type { AiDraftView } from "@/components/ai/ai-draft-view";
import type { DunningCustomerOption } from "@/components/ai/AiDunningPanel";
import { aggregateDunningQueueByCustomer } from "./dunning-queue-briefing";
import { loadSentDunningLevelsByCustomer } from "./dunning-queue-briefing.server";

/** True, wenn der Nutzer ai.assist hat UND der Tenant KI aktiviert hat. */
export async function isAiAssistantAvailable(
  supabase: SupabaseClient,
  tenantId: string
): Promise<boolean> {
  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) return false;
  const mode = await getTenantAiAssistMode(supabase, tenantId);
  return isAiDraftingEnabled(mode);
}

/** Finance-Zeilen-Erklärung: globaler KI-Schalter + Mandanten-KI-Assistent. */
export async function isFinanceAiExplainEnabled(
  supabase: SupabaseClient,
  tenantId: string,
  aiGloballyEnabled: boolean,
): Promise<boolean> {
  if (!aiGloballyEnabled) return false;
  return isAiAssistantAvailable(supabase, tenantId);
}

function snapshotCustomerLabel(snapshot: unknown): string | null {
  if (snapshot && typeof snapshot === "object" && "customerLabel" in snapshot) {
    const v = (snapshot as { customerLabel?: unknown }).customerLabel;
    return typeof v === "string" ? v : null;
  }
  return null;
}

function snapshotDunningLevel(snapshot: unknown): number | null {
  if (snapshot && typeof snapshot === "object" && "level" in snapshot) {
    const v = (snapshot as { level?: unknown }).level;
    return typeof v === "number" ? v : null;
  }
  return null;
}

export function mapDraftToView(row: AiDraftRow): AiDraftView {
  return {
    id: row.id,
    scope: row.scope,
    output: row.output,
    status: row.status,
    model: row.model,
    createdAt: row.created_at,
    entityLabel: row.scope === "dunning" ? snapshotCustomerLabel(row.input_snapshot) : null,
    entityId: row.entity_id,
    dunningLevel: row.scope === "dunning" ? snapshotDunningLevel(row.input_snapshot) : null,
  };
}

export async function getAiDraftViews(
  supabase: SupabaseClient,
  tenantId: string,
  scope: AiDraftScope,
  limit = 25
): Promise<AiDraftView[]> {
  const rows = await listAiDrafts(supabase, tenantId, { scope, limit });
  return rows.map(mapDraftToView);
}

/** Kunden mit mahnfähigen Posten inkl. vorgeschlagener Mahnstufe (für den Dunning-Panel-Selektor). */
export async function getDunningCustomerOptions(
  supabase: SupabaseClient,
  tenantId: string
): Promise<DunningCustomerOption[]> {
  const items = await listOpenItems(supabase, tenantId, { dunningEligibleOnly: true, limit: 1000 });
  if (items.length === 0) return [];

  const sentLevels = await loadSentDunningLevelsByCustomer(supabase, tenantId, items);
  return aggregateDunningQueueByCustomer(items, sentLevels).map((row) => ({
    customerId: row.customerId,
    customerName: row.customerName,
    openCount: row.invoiceCount,
    suggestedNextLevel: row.suggestedNextLevel,
    sentDunningCount: row.sentDunningCount,
    maxSentDunningLevel: row.maxSentDunningLevel,
  }));
}
