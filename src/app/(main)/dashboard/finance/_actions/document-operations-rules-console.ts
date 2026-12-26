"use server";

import { createClient } from "@/lib/database/server";
import {
  normalizeOperationalRules,
  detectRuleConflicts,
  detectShadowedRules,
  detectInactiveDependencies,
  buildRulesConsoleSummary,
} from "@/lib/documents/document-operations-rules-console";
import {
  mapRuleToListRow,
  mapToDomainSummary,
  buildIntegrityBadge,
  mapFindingsToConflictPanel,
} from "@/lib/documents/document-operations-rules-console-view-model";
import type { RuleDomain } from "@/lib/documents/document-operations-rules-console-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

async function collectRulesFromSubsystems(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string) {
  const raw: Array<{ id: string; domain: RuleDomain; code: string; name: string; status: string; triggerSource?: string; scope?: string; priority?: number; updatedAt: string }> = [];

  const [orch, gov, comm, pred, assist, scenarios] = await Promise.all([
    supabase.schema("finance").from("operation_orchestration_policies").select("id, code, name, status, priority, updated_at").eq("tenant_id", tenantId),
    supabase.schema("finance").from("operation_governance_policies").select("id, code, name, status, updated_at").eq("tenant_id", tenantId),
    supabase.schema("finance").from("operation_communication_rules").select("id, code, name, status, trigger_source, target_scope, updated_at").eq("tenant_id", tenantId),
    supabase.schema("finance").from("operation_predictive_policies").select("id, code, name, status, updated_at").eq("tenant_id", tenantId),
    supabase.schema("finance").from("operation_assist_flow_templates").select("id, code, name, status, updated_at").eq("tenant_id", tenantId),
    supabase.schema("finance").from("operation_scenario_profiles").select("id, code, name, status, updated_at").eq("tenant_id", tenantId),
  ]);

  for (const r of orch.data ?? []) raw.push({ id: r.id, domain: "orchestration", code: r.code, name: r.name, status: r.status, priority: r.priority ?? null, updatedAt: r.updated_at });
  for (const r of gov.data ?? []) raw.push({ id: r.id, domain: "governance", code: r.code, name: r.name, status: r.status, updatedAt: r.updated_at });
  for (const r of comm.data ?? []) raw.push({ id: r.id, domain: "communication", code: r.code, name: r.name, status: r.status, triggerSource: r.trigger_source, scope: r.target_scope, updatedAt: r.updated_at });
  for (const r of pred.data ?? []) raw.push({ id: r.id, domain: "predictive", code: r.code, name: r.name, status: r.status, updatedAt: r.updated_at });
  for (const r of assist.data ?? []) raw.push({ id: r.id, domain: "assist", code: r.code, name: r.name, status: r.status, updatedAt: r.updated_at });
  for (const r of scenarios.data ?? []) raw.push({ id: r.id, domain: "scenarios", code: r.code, name: r.name, status: r.status, updatedAt: r.updated_at });

  return raw;
}

export async function loadOperationsRulesConsole() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { rules: [], summary: { totalRules: 0, byDomain: {} as Record<RuleDomain, number>, activeCount: 0, archivedCount: 0, issueCount: 0 }, findings: { findings: [] }, domainSummaries: [] };

  const raw = await collectRulesFromSubsystems(supabase, tenantId);
  const rules = normalizeOperationalRules(raw);
  const conflicts = detectRuleConflicts(rules);
  const shadowed = detectShadowedRules(rules);
  const inactive = detectInactiveDependencies(rules);
  const findings = [...conflicts, ...shadowed, ...inactive];
  const summary = buildRulesConsoleSummary(rules, findings);

  return {
    rules: rules.map(mapRuleToListRow),
    summary,
    findings: mapFindingsToConflictPanel(findings),
    domainSummaries: mapToDomainSummary(summary),
  };
}

export async function loadOperationsRulesDomainSummary(domain: RuleDomain) {
  const { rules, summary } = await loadOperationsRulesConsole();
  const domainRules = rules.filter((r) => r.domain === domain);
  return { rules: domainRules, summary: buildIntegrityBadge(summary) };
}

export async function runOperationsRuleIntegrityCheck(): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();

  const raw = await collectRulesFromSubsystems(supabase, tenantId);
  const rules = normalizeOperationalRules(raw);
  const conflicts = detectRuleConflicts(rules);
  const shadowed = detectShadowedRules(rules);
  const inactive = detectInactiveDependencies(rules);
  const findings = [...conflicts, ...shadowed, ...inactive];
  const summary = buildRulesConsoleSummary(rules, findings);

  const { data, error } = await supabase.schema("finance").from("operation_rule_integrity_checks").insert({
    tenant_id: tenantId,
    check_scope: "full",
    summary: { issueCount: findings.length, byDomain: summary.byDomain },
    issue_count: findings.length,
    status: "completed",
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadOperationsRuleIntegrityHistory(limit = 10) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data } = await supabase.schema("finance").from("operation_rule_integrity_checks").select("id, executed_at, issue_count, status").eq("tenant_id", tenantId).order("executed_at", { ascending: false }).limit(limit);
  return (data ?? []).map((r) => ({ id: r.id, executedAt: r.executed_at, issueCount: r.issue_count, status: r.status }));
}

export async function loadOperationsRuleChangeLog(domain?: RuleDomain, limit = 50) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  let q = supabase.schema("finance").from("operation_rule_change_log").select("id, rule_domain, rule_reference_id, change_type, change_summary, changed_at").eq("tenant_id", tenantId).order("changed_at", { ascending: false }).limit(limit);
  if (domain) q = q.eq("rule_domain", domain);
  const { data } = await q;
  return (data ?? []).map((r) => ({ id: r.id, ruleDomain: r.rule_domain, ruleReferenceId: r.rule_reference_id, changeType: r.change_type, changedAt: r.changed_at }));
}
