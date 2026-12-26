"use server";

import { createClient } from "@/lib/database/server";
import {
  buildOperationPortfolioSnapshot,
  buildExecutiveOperationsReport,
  summarizePortfolioHealth,
  compareLiveVsScenarioPortfolioState,
} from "@/lib/documents/document-operations-executive-reporting";
import {
  buildExecutiveReasoningSummary,
  summarizePortfolioRiskDrivers,
  formatExecutiveDeltaNarrative,
} from "@/lib/documents/document-operations-executive-explain";
import {
  mapToHeatSummary,
  mapToScenarioVsLiveRow,
} from "@/lib/documents/document-operations-executive-view-model";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function generateOperationPortfolioSnapshot(input: {
  scope: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const metrics = { queueOpen: 0, breachedCount: 0, escalationCount: 0, approvalCount: 0 };
  const payload = buildOperationPortfolioSnapshot(input.scope, input.periodType, input.periodStart, input.periodEnd, metrics);
  const { data, error } = await supabase.schema("finance").from("operation_portfolio_snapshots").insert({
    tenant_id: tenantId,
    snapshot_scope: input.scope,
    period_type: input.periodType,
    period_start: input.periodStart,
    period_end: input.periodEnd,
    payload,
    generated_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadOperationPortfolioSnapshots(scope?: string, limit = 10) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  let q = supabase.schema("finance").from("operation_portfolio_snapshots").select("id, snapshot_scope, period_type, period_start, period_end, payload, generated_at").eq("tenant_id", tenantId).order("generated_at", { ascending: false }).limit(limit);
  if (scope) q = q.eq("snapshot_scope", scope);
  const { data } = await q;
  return (data ?? []).map((r) => ({ id: r.id, scope: r.snapshot_scope, periodType: r.period_type, periodStart: r.period_start, periodEnd: r.period_end, payload: r.payload, generatedAt: r.generated_at }));
}

export async function generateExecutiveOperationsReport(input: { reportScope: string; filters?: Record<string, unknown> }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const metrics = { queueOpen: 0, breachedCount: 0, escalationCount: 0, approvalCount: 0 };
  const result = buildExecutiveOperationsReport(input.filters as Record<string, unknown> ?? {}, metrics);
  const { data, error } = await supabase.schema("finance").from("operation_executive_report_runs").insert({
    tenant_id: tenantId,
    report_scope: input.reportScope,
    filters: input.filters ?? {},
    result_payload: result,
    generated_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadExecutiveOperationsReport(reportId: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return null;
  const { data } = await supabase.schema("finance").from("operation_executive_report_runs").select("*").eq("id", reportId).eq("tenant_id", tenantId).single();
  if (!data) return null;
  const payload = (data.result_payload as Record<string, unknown>) ?? {};
  const metrics = (payload.metrics as Record<string, number>) ?? {};
  const slices = summarizePortfolioHealth(metrics);
  const riskDrivers = summarizePortfolioRiskDrivers(slices);
  return { report: data, healthSlices: slices.map(mapToHeatSummary), riskDrivers };
}

export async function loadExecutivePortfolioComparison(liveMetrics: Record<string, number>, scenarioMetrics: Record<string, number>) {
  const deltas = compareLiveVsScenarioPortfolioState(liveMetrics, scenarioMetrics);
  const narrative = formatExecutiveDeltaNarrative(deltas);
  return { comparisonRows: deltas.map(mapToScenarioVsLiveRow), narrative };
}
