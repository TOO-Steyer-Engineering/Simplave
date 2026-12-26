"use server";

import { createClient } from "@/lib/database/server";
import {
  validateOperationalBaselinePayload,
  summarizeBaselineCompatibility,
  detectBaselineDivergence,
} from "@/lib/documents/document-operations-baselines-engine";
import {
  mapToBaselineLibraryRow,
  mapToImportCard,
  mapToDivergenceBanner,
} from "@/lib/documents/document-operations-baselines-view-model";
import type {
  OperationStandardsBaseline,
  OperationBaselineImport,
} from "@/lib/documents/document-operations-baselines-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function createOperationalBaseline(input: {
  baselineCode: string;
  title: string;
  baselineDomain: string;
  payload?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };

  const validation = validateOperationalBaselinePayload(input.baselineDomain, input.payload ?? {});
  if (!validation.valid) return { success: false, error: validation.errors[0] ?? "VALIDATION_FAILED" };

  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_standards_baselines")
    .insert({
      tenant_id: tenantId,
      baseline_code: input.baselineCode,
      title: input.title,
      baseline_domain: input.baselineDomain,
      status: "draft",
      version_label: "1.0.0",
      payload: input.payload ?? {},
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationalBaseline(
  id: string,
  input: Partial<{ title: string; payload: Record<string, unknown> }>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_standards_baselines")
    .update({
      ...(input.title != null && { title: input.title }),
      ...(input.payload != null && { payload: input.payload }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .or(`tenant_id.eq.${tenantId},tenant_id.is.null`);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationalBaseline(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_standards_baselines")
    .update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("id", id)
    .or(`tenant_id.eq.${tenantId},tenant_id.is.null`);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function publishOperationalBaseline(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_standards_baselines")
    .update({ status: "published", updated_at: new Date().toISOString() })
    .eq("id", id)
    .or(`tenant_id.eq.${tenantId},tenant_id.is.null`);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function importOperationalBaseline(
  baselineId: string,
  importDomain: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };

  const { data: baselineRow } = await supabase
    .schema("finance")
    .from("operation_standards_baselines")
    .select("*")
    .eq("id", baselineId)
    .single();
  if (!baselineRow) return { success: false, error: "BASELINE_NOT_FOUND" };

  const baseline: OperationStandardsBaseline = {
    id: baselineRow.id,
    tenantId: baselineRow.tenant_id,
    baselineCode: baselineRow.baseline_code,
    title: baselineRow.title,
    baselineDomain: baselineRow.baseline_domain,
    status: baselineRow.status,
    versionLabel: baselineRow.version_label,
    payload: (baselineRow.payload as Record<string, unknown>) ?? {},
    createdBy: baselineRow.created_by,
    createdAt: baselineRow.created_at,
    updatedAt: baselineRow.updated_at,
  };

  const compat = summarizeBaselineCompatibility(baseline, importDomain);
  if (!compat.compatible) return { success: false, error: compat.findings[0] ?? "INCOMPATIBLE" };

  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_baseline_imports")
    .insert({
      tenant_id: tenantId,
      baseline_id: baselineId,
      import_domain: importDomain,
      import_status: "draft",
      source_version_label: baseline.versionLabel,
      compatibility_summary: { compatible: true, findings: [], warnings: compat.warnings },
      imported_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadOperationalBaselineLibrary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { baselines: [], libraryRows: [] };

  const { data } = await supabase
    .schema("finance")
    .from("operation_standards_baselines")
    .select("*")
    .or(`tenant_id.eq.${tenantId},tenant_id.is.null`)
    .neq("status", "archived");

  const baselines = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    baselineCode: r.baseline_code,
    title: r.title,
    baselineDomain: r.baseline_domain,
    status: r.status,
    versionLabel: r.version_label,
    payload: (r.payload as Record<string, unknown>) ?? {},
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationStandardsBaseline[];

  const libraryRows = baselines.map(mapToBaselineLibraryRow);
  return { baselines, libraryRows };
}

export async function loadOperationalBaselineImports() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { imports: [], importCards: [], divergenceBanner: { hasDivergence: false, importCount: 0, message: "No imports" } };

  const { data: importsData } = await supabase
    .schema("finance")
    .from("operation_baseline_imports")
    .select("*")
    .eq("tenant_id", tenantId)
    .neq("import_status", "archived");

  const imports = (importsData ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    baselineId: r.baseline_id,
    importDomain: r.import_domain,
    importStatus: r.import_status,
    sourceVersionLabel: r.source_version_label,
    localVersionLabel: r.local_version_label,
    compatibilitySummary: (r.compatibility_summary as Record<string, unknown>) ?? {},
    importedBy: r.imported_by,
    importedAt: r.imported_at,
    updatedAt: r.updated_at,
  })) as OperationBaselineImport[];

  const baselineIds = [...new Set(imports.map((i) => i.baselineId))];
  const baselinesMap = new Map<string, OperationStandardsBaseline>();
  for (const bid of baselineIds) {
    const { data: bl } = await supabase
      .schema("finance")
      .from("operation_standards_baselines")
      .select("*")
      .eq("id", bid)
      .single();
    if (bl) {
      baselinesMap.set(bid, {
        id: bl.id,
        tenantId: bl.tenant_id,
        baselineCode: bl.baseline_code,
        title: bl.title,
        baselineDomain: bl.baseline_domain,
        status: bl.status,
        versionLabel: bl.version_label,
        payload: (bl.payload as Record<string, unknown>) ?? {},
        createdBy: bl.created_by,
        createdAt: bl.created_at,
        updatedAt: bl.updated_at,
      });
    }
  }

  const importCards = imports.map((imp) => {
    const bl = baselinesMap.get(imp.baselineId) ?? {
      id: imp.baselineId,
      baselineCode: "?",
      title: "?",
      baselineDomain: "",
      status: "draft" as const,
      versionLabel: "",
      tenantId: null,
      payload: {},
      createdBy: null,
      createdAt: "",
      updatedAt: "",
    };
    return mapToImportCard(imp, bl);
  });

  const divergenceBanner = mapToDivergenceBanner(imports);
  return { imports, importCards, divergenceBanner };
}

export async function loadOperationalBaselineDivergenceSummary() {
  const { imports, divergenceBanner } = await loadOperationalBaselineImports();
  const diverged = imports.filter((i) => i.importStatus === "diverged");
  const summaries = diverged.map((imp) => detectBaselineDivergence(imp));
  return {
    divergedCount: diverged.length,
    banner: divergenceBanner,
    summaries,
  };
}
