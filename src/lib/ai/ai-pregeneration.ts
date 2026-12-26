/**
 * Optionaler Cron-Worker: Vorgenerierung von KI-Entwuerfen (Status 'pending').
 *
 * Laeuft mit dem Service-Role-Client (RLS-Bypass), filtert daher ALLE Abfragen
 * explizit nach tenant_id. Es findet weiterhin KEIN Aussenversand statt — es
 * werden ausschliesslich Entwuerfe zur spaeteren menschlichen Pruefung erzeugt.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listOpenItems } from "@/lib/finance/open-items-service";
import { getAiRuntimeConfig } from "./ai-config";
import { isAiDraftingEnabled, type AiAssistMode } from "./ai-assist-policy";
import { redactOpenItems, redactOverdueMilestone } from "./redaction";
import { normalizeDunningDraftBody } from "./parse-dunning-draft";
import { buildDunningDraftPrompt } from "./prompts/dunning";
import { buildProjectRiskPrompt } from "./prompts/project-risk";
import { generateLocalCompletion } from "./local-llm-client";

export type PregenerationStats = {
  tenantsConsidered: number;
  projectRiskCreated: number;
  dunningCreated: number;
  skipped: number;
  failed: number;
};

/** Schutz gegen Doppel-Generierung: existiert ein offener Entwurf der letzten ~20h? */
async function hasRecentPendingDraft(
  service: SupabaseClient,
  tenantId: string,
  scope: "dunning" | "project_risk",
  entityId: string | null
): Promise<boolean> {
  const since = new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString();
  let query = service
    .from("ai_drafts")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("scope", scope)
    .eq("status", "pending")
    .gte("created_at", since);
  query = entityId ? query.eq("entity_id", entityId) : query.is("entity_id", null);
  const { count } = await query;
  return (count ?? 0) > 0;
}

async function insertPendingDraft(
  service: SupabaseClient,
  input: {
    tenantId: string;
    scope: "dunning" | "project_risk";
    entityId: string | null;
    inputSnapshot: unknown;
    output: string;
    model: string | null;
  }
): Promise<boolean> {
  const { error } = await service.from("ai_drafts").insert({
    tenant_id: input.tenantId,
    scope: input.scope,
    entity_id: input.entityId,
    input_snapshot: input.inputSnapshot ?? {},
    output: input.output,
    model: input.model,
    status: "pending",
    created_by: null,
  });
  return !error;
}

type MilestoneRow = {
  title: string;
  due_date: string | null;
  projects: { name: string | null } | { name: string | null }[] | null;
};

function projectName(row: MilestoneRow): string | null {
  const p = row.projects;
  if (!p) return null;
  return Array.isArray(p) ? p[0]?.name ?? null : p.name ?? null;
}

function daysBetweenUtc(fromIso: string, toIso: string): number {
  return Math.floor((new Date(toIso).getTime() - new Date(fromIso).getTime()) / (24 * 60 * 60 * 1000));
}

async function pregenerateProjectRisk(
  service: SupabaseClient,
  tenantId: string,
  stats: PregenerationStats
): Promise<void> {
  if (await hasRecentPendingDraft(service, tenantId, "project_risk", null)) {
    stats.skipped += 1;
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await service
    .from("project_milestones")
    .select("title, due_date, projects(name)")
    .eq("tenant_id", tenantId)
    .is("completed_at", null)
    .not("due_date", "is", null)
    .lt("due_date", today)
    .order("due_date", { ascending: true })
    .limit(200);

  const rows = (data ?? []) as MilestoneRow[];
  if (rows.length === 0) {
    stats.skipped += 1;
    return;
  }

  const redacted = rows.map((r) =>
    redactOverdueMilestone(
      {
        projectName: projectName(r),
        milestoneTitle: r.title,
        dueDate: r.due_date,
        daysOverdue: r.due_date ? daysBetweenUtc(r.due_date, today) : 0,
      },
      { maskCustomerNames: false }
    )
  );
  const { system, prompt } = buildProjectRiskPrompt({ overdueMilestones: redacted, asOf: today });
  try {
    const result = await generateLocalCompletion({ system, prompt, temperature: 0.2, maxTokens: 1000 });
    const ok = await insertPendingDraft(service, {
      tenantId,
      scope: "project_risk",
      entityId: null,
      inputSnapshot: { asOf: today, overdueMilestones: redacted },
      output: result.text,
      model: result.model,
    });
    if (ok) stats.projectRiskCreated += 1;
    else stats.failed += 1;
  } catch {
    stats.failed += 1;
  }
}

async function pregenerateDunning(
  service: SupabaseClient,
  tenantId: string,
  maxCustomers: number,
  stats: PregenerationStats
): Promise<void> {
  const items = await listOpenItems(service, tenantId, { dunningEligibleOnly: true, limit: 1000 });
  const byCustomer = new Map<string, typeof items>();
  for (const it of items) {
    const list = byCustomer.get(it.customer_id) ?? [];
    list.push(it);
    byCustomer.set(it.customer_id, list);
  }
  let processed = 0;
  for (const [customerId, customerItems] of byCustomer) {
    if (processed >= maxCustomers) break;
    processed += 1;
    if (await hasRecentPendingDraft(service, tenantId, "dunning", customerId)) {
      stats.skipped += 1;
      continue;
    }
    const customerLabel = customerItems.find((i) => i.customer_name)?.customer_name ?? "Kunde";
    const redacted = redactOpenItems(customerItems, { maskCustomerNames: false });
    const { system, prompt } = buildDunningDraftPrompt({
      customerLabel,
      items: redacted,
      level: 1,
      locale: "de",
    });
    try {
      const result = await generateLocalCompletion({ system, prompt, temperature: 0.2, maxTokens: 900 });
      const ok = await insertPendingDraft(service, {
        tenantId,
        scope: "dunning",
        entityId: customerId,
        inputSnapshot: { level: 1, customerLabel, items: redacted },
        output: normalizeDunningDraftBody(result.text),
        model: result.model,
      });
      if (ok) stats.dunningCreated += 1;
      else stats.failed += 1;
    } catch {
      stats.failed += 1;
    }
  }
}

export async function pregenerateAiDrafts(options: {
  service: SupabaseClient;
  /** Max. Kunden je Tenant fuer Mahn-Vorgenerierung. */
  maxDunningCustomersPerTenant?: number;
}): Promise<PregenerationStats> {
  const stats: PregenerationStats = {
    tenantsConsidered: 0,
    projectRiskCreated: 0,
    dunningCreated: 0,
    skipped: 0,
    failed: 0,
  };

  const config = await getAiRuntimeConfig();
  if (!config.enabled) return stats;

  const { service } = options;
  const maxDunning = Math.min(Math.max(options.maxDunningCustomersPerTenant ?? 5, 0), 50);

  const { data: tenants } = await service
    .from("tenant_settings")
    .select("tenant_id, ai_assist_mode");

  for (const row of (tenants ?? []) as { tenant_id: string; ai_assist_mode: AiAssistMode }[]) {
    if (!isAiDraftingEnabled(row.ai_assist_mode)) continue;
    stats.tenantsConsidered += 1;
    await pregenerateProjectRisk(service, row.tenant_id, stats);
    if (maxDunning > 0) {
      await pregenerateDunning(service, row.tenant_id, maxDunning, stats);
    }
  }

  return stats;
}
