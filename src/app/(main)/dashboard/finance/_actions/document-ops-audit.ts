"use server";

import { createClient } from "@/lib/database/server";
import {
  buildOperationalAuditExport,
  buildOperationalManagementReport,
} from "@/lib/documents/document-ops-audit-builder";
import {
  runOperationalIntegrityChecks,
  type IntegrityCheckInput,
} from "@/lib/documents/document-ops-integrity";
import {
  mapManagementReportToPanelViewModel,
  mapIntegrityResultToStatusCardViewModel,
  mapAuditExportToHistoryItemViewModel,
} from "@/lib/documents/document-ops-reporting-view-model";
import type {
  OperationalAuditRow,
  OperationalManagementReport,
  IntegrityCheckResult,
  IntegrityFindingKind,
} from "@/lib/documents/document-ops-audit-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function generateOperationalAuditExport(params: {
  exportScope: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  filters?: Record<string, unknown>;
}): Promise<{ success: boolean; exportId?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };

  const { data: user } = await supabase.auth.getUser();
  const rawRows = await collectAuditRows(supabase, tenantId, params.periodStart ?? null, params.periodEnd ?? null);

  const exportId = crypto.randomUUID();
  const payload = buildOperationalAuditExport({
    exportId,
    tenantId,
    exportScope: params.exportScope,
    generatedBy: user.user?.id ?? null,
    periodStart: params.periodStart ?? null,
    periodEnd: params.periodEnd ?? null,
    filters: params.filters ?? {},
    rawRows,
  });

  const { error } = await supabase.schema("finance").from("operation_audit_exports").insert({
    tenant_id: tenantId,
    export_scope: params.exportScope,
    generated_by: user.user?.id ?? null,
    period_start: params.periodStart ?? null,
    period_end: params.periodEnd ?? null,
    filters: params.filters ?? {},
    payload: payload as unknown as Record<string, unknown>,
    status: "completed",
  });

  if (error) return { success: false, error: error.message };
  return { success: true, exportId };
}

async function collectAuditRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  periodStart: string | null,
  periodEnd: string | null
): Promise<OperationalAuditRow[]> {
  const rows: OperationalAuditRow[] = [];
  let q = supabase
    .schema("finance")
    .from("operation_orchestration_runs")
    .select("id, document_type, document_id, work_item_key, run_status, created_at")
    .eq("tenant_id", tenantId);
  if (periodStart) q = q.gte("created_at", periodStart);
  if (periodEnd) q = q.lte("created_at", periodEnd);
  const { data: runs } = await q;
  for (const r of runs ?? []) {
    rows.push({
      id: r.id,
      subsystem: "orchestration",
      documentType: r.document_type,
      documentId: r.document_id,
      workItemKey: r.work_item_key,
      eventType: `orchestration_${r.run_status}`,
      eventAt: r.created_at,
      actorId: null,
      actorLabel: null,
      payload: { runStatus: r.run_status },
      severity: r.run_status === "error" ? "high" : "info",
    });
  }

  let eq = supabase
    .schema("finance")
    .from("operation_escalations")
    .select("id, document_type, document_id, escalation_status, escalation_level, created_at")
    .eq("tenant_id", tenantId);
  if (periodStart) eq = eq.gte("created_at", periodStart);
  if (periodEnd) eq = eq.lte("created_at", periodEnd);
  const { data: escalations } = await eq;
  for (const e of escalations ?? []) {
    rows.push({
      id: e.id,
      subsystem: "escalation",
      documentType: e.document_type,
      documentId: e.document_id,
      workItemKey: null,
      eventType: `escalation_${e.escalation_status}`,
      eventAt: e.created_at,
      actorId: null,
      actorLabel: null,
      payload: { status: e.escalation_status, level: e.escalation_level },
      severity: e.escalation_level >= 3 ? "critical" : "medium",
    });
  }

  let aq = supabase
    .schema("finance")
    .from("operation_approval_requests")
    .select("id, document_type, document_id, request_status, created_at")
    .eq("tenant_id", tenantId);
  if (periodStart) aq = aq.gte("created_at", periodStart);
  if (periodEnd) aq = aq.lte("created_at", periodEnd);
  const { data: approvals } = await aq;
  for (const a of approvals ?? []) {
    rows.push({
      id: a.id,
      subsystem: "governance",
      documentType: a.document_type,
      documentId: a.document_id,
      workItemKey: null,
      eventType: `approval_${a.request_status}`,
      eventAt: a.created_at,
      actorId: null,
      actorLabel: null,
      payload: { status: a.request_status },
      severity: a.request_status === "open" ? "medium" : "info",
    });
  }

  return rows;
}

export async function loadOperationalAuditExports(params: {
  limit?: number;
}): Promise<ReturnType<typeof mapAuditExportToHistoryItemViewModel>[]> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];

  const { data } = await supabase
    .schema("finance")
    .from("operation_audit_exports")
    .select("id, export_scope, generated_at, generated_by, period_start, period_end, filters, payload, file_reference, status")
    .eq("tenant_id", tenantId)
    .order("generated_at", { ascending: false })
    .limit(params.limit ?? 20);

  return (data ?? []).map((row) => {
    const p = row.payload as { summary?: { totalRows?: number } } | null;
    const totalRows = p?.summary?.totalRows ?? 0;
    return mapAuditExportToHistoryItemViewModel({
      id: row.id,
      exportScope: row.export_scope,
      generatedAt: row.generated_at,
      generatedBy: row.generated_by,
      periodStart: row.period_start,
      periodEnd: row.period_end,
      summary: { totalRows },
      fileReference: row.file_reference,
    });
  });
}

export async function loadOperationalManagementReport(params?: {
  periodStart?: string | null;
  periodEnd?: string | null;
}): Promise<{ report: OperationalManagementReport; viewModel: ReturnType<typeof mapManagementReportToPanelViewModel> }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) {
    const empty = buildOperationalManagementReport({
      kpis: [],
      openEscalations: 0,
      openMajorIncidents: 0,
      approvalBacklog: 0,
      overdueReviewActions: 0,
      bottlenecks: [],
      integrityWarnings: [],
    });
    return { report: empty, viewModel: mapManagementReportToPanelViewModel(empty) };
  }

  const [escRes, appRes, intRes] = await Promise.all([
    supabase.schema("finance").from("operation_escalations").select("id").eq("tenant_id", tenantId).eq("escalation_status", "open"),
    supabase.schema("finance").from("operation_approval_requests").select("id").eq("tenant_id", tenantId).eq("request_status", "open"),
    runOperationalIntegrityValidation({ scope: "full", tenantId }),
  ]);

  const openEscalations = escRes.data?.length ?? 0;
  const approvalBacklog = appRes.data?.length ?? 0;
  const byKind = new Map<string, { count: number; severity: "critical" | "warning" | "info" }>();
  for (const f of intRes.findings ?? []) {
    const cur = byKind.get(f.kind);
    const sev = f.severity as "critical" | "warning" | "info";
    if (!cur) byKind.set(f.kind, { count: f.count, severity: sev });
    else byKind.set(f.kind, { count: cur.count + f.count, severity: sev === "critical" || cur.severity === "critical" ? "critical" : sev === "warning" || cur.severity === "warning" ? "warning" : "info" });
  }
  const integrityWarnings = Array.from(byKind.entries()).map(([kind, v]) => ({
    kind: kind as IntegrityFindingKind,
    titleKey: `operationReporting.integrity.${kind}`,
    count: v.count,
    severity: v.severity,
  }));

  const report = buildOperationalManagementReport({
    kpis: [
      { code: "open_escalations", titleKey: "operationReporting.kpis.openEscalations", value: openEscalations, severity: openEscalations > 0 ? "critical" : "success", linkHref: "/dashboard/finance/documents/operations?tab=escalations" },
      { code: "approval_backlog", titleKey: "operationReporting.kpis.approvalBacklog", value: approvalBacklog, severity: approvalBacklog > 5 ? "warning" : "info", linkHref: "/dashboard/finance/documents/operations?tab=approvals" },
    ],
    openEscalations,
    openMajorIncidents: 0,
    approvalBacklog,
    overdueReviewActions: 0,
    bottlenecks: [],
    integrityWarnings,
  });

  return { report, viewModel: mapManagementReportToPanelViewModel(report) };
}

export async function runOperationalIntegrityValidation(params: {
  scope: string;
  tenantId?: string;
}): Promise<IntegrityCheckResult & { findings?: IntegrityCheckResult["findings"] }> {
  const supabase = await createClient();
  const tenantId = params.tenantId ?? (await getTenantId(supabase));
  if (!tenantId) {
    return runOperationalIntegrityChecks(params.scope as "full", {});
  }

  const [runsRes, escRes, appRes] = await Promise.all([
    supabase.schema("finance").from("operation_orchestration_runs").select("id, document_type, document_id, run_status").eq("tenant_id", tenantId),
    supabase.schema("finance").from("operation_escalations").select("id, document_type, document_id, escalation_status, escalation_level").eq("tenant_id", tenantId),
    supabase.schema("finance").from("operation_approval_requests").select("id, request_status, due_at").eq("tenant_id", tenantId),
  ]);

  const input: IntegrityCheckInput = {
    orchestrationRuns: (runsRes.data ?? []).map((r) => ({
      id: r.id,
      documentType: r.document_type,
      documentId: r.document_id,
      runStatus: r.run_status,
    })),
    escalations: (escRes.data ?? []).map((e) => ({
      id: e.id,
      documentType: e.document_type,
      documentId: e.document_id,
      escalationStatus: e.escalation_status,
      escalationLevel: e.escalation_level ?? 0,
    })),
    approvalRequests: (appRes.data ?? []).map((a) => ({
      id: a.id,
      requestStatus: a.request_status,
      dueAt: a.due_at,
    })),
  };

  const result = runOperationalIntegrityChecks(params.scope as "full", input);

  const { error } = await supabase.schema("finance").from("operation_integrity_checks").insert({
    tenant_id: tenantId,
    check_scope: params.scope,
    summary: result.summary,
    issue_count: result.issueCount,
    status: result.status,
  });

  if (error) console.warn("Integrity check persist failed:", error.message);

  return { ...result, findings: result.findings };
}

export async function loadOperationalIntegritySummary(tenantId?: string): Promise<ReturnType<typeof mapIntegrityResultToStatusCardViewModel>> {
  const result = await runOperationalIntegrityValidation({ scope: "full", tenantId });
  return mapIntegrityResultToStatusCardViewModel(result);
}
