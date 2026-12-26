import type { SupabaseClient } from "@supabase/supabase-js";
import { encodeWindows1252 } from "./encode-cp1252";
import { documentExportKey, excludeAlreadyExported } from "./exclude-exported";
import { loadDatevDocuments } from "./load-documents.server";
import { mapDocumentsToDatevLines } from "./map-documents-to-lines";
import { datevMappingFromRows, type DatevAccountMapRow, type DatevBuMapRow } from "./mapping-from-rows";
import { prepareDatevExportFiles } from "./prepare-export";
import type { DatevBookingLine, DatevDocumentKind, DatevExportError, DatevExtfHeader, DatevMapping } from "./types";
import { validateDatevMapping } from "./validate-mapping";

export type DatevTargetRow = {
  id: string;
  name: string;
  skr: DatevMapping["skr"];
  advisor_no: string;
  client_no: string;
  fiscal_year_start: string;
  account_length: 4 | 8;
};

export async function loadDatevMappingForTarget(
  supabase: SupabaseClient,
  targetId: string,
): Promise<{ target: DatevTargetRow; mapping: DatevMapping } | { error: string }> {
  const { data: target, error } = await supabase
    .from("finance_datev_targets")
    .select("id, name, skr, advisor_no, client_no, fiscal_year_start, account_length")
    .eq("id", targetId)
    .eq("is_active", true)
    .maybeSingle();
  if (error || !target) return { error: error?.message ?? "DATEV target not found" };
  const [{ data: accountRows }, { data: buRows }] = await Promise.all([
    supabase.from("finance_datev_account_map").select("kind, tax_rate_bps, account").eq("target_id", targetId),
    supabase.from("finance_datev_bu_map").select("direction, tax_rate_bps, bu_key").eq("target_id", targetId),
  ]);
  const mapping = datevMappingFromRows({
    skr: target.skr,
    accountRows: (accountRows ?? []) as DatevAccountMapRow[],
    buRows: (buRows ?? []) as DatevBuMapRow[],
  });
  return { target: target as DatevTargetRow, mapping };
}

export async function runFinanceDatevExport(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    userId: string;
    targetId: string;
    dateFrom: string;
    dateTo: string;
    kinds: DatevDocumentKind[];
    includeExported: boolean;
    createdAt?: Date;
  },
): Promise<{ runId: string; status: "GENERATED" | "FAILED"; error?: string }> {
  const loaded = await loadDatevMappingForTarget(supabase, input.targetId);
  if ("error" in loaded) return { runId: "", status: "FAILED", error: loaded.error };

  const mappingIssues = validateDatevMapping(loaded.mapping);
  const { data: run, error: runErr } = await supabase
    .from("finance_datev_export_runs")
    .insert({
      tenant_id: input.tenantId,
      target_id: input.targetId,
      status: "CREATED",
      date_from: input.dateFrom,
      date_to: input.dateTo,
      include_exported: input.includeExported,
      kinds: input.kinds,
      created_by: input.userId,
    })
    .select("id")
    .single();
  if (runErr || !run) return { runId: "", status: "FAILED", error: runErr?.message ?? "run insert failed" };

  const header: DatevExtfHeader = {
    createdAt: input.createdAt ?? new Date(),
    advisorNo: loaded.target.advisor_no,
    clientNo: loaded.target.client_no,
    fiscalYearStart: String(loaded.target.fiscal_year_start).slice(0, 10),
    accountLength: loaded.target.account_length,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    label: loaded.target.name,
  };

  let lines: DatevBookingLine[] = [];
  let documentErrors: DatevExportError[] = [];
  let exportedKeys: string[] = [];

  if (mappingIssues.length === 0) {
    const docs = await loadDatevDocuments(supabase, {
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      kinds: input.kinds,
    });
    const { data: exportedRows } = await supabase
      .from("finance_datev_export_items")
      .select("document_kind, document_id")
      .eq("tenant_id", input.tenantId);
    const exported = new Set(
      (exportedRows ?? []).map((r: { document_kind: string; document_id: string }) =>
        documentExportKey(r.document_kind, r.document_id),
      ),
    );
    const filtered = excludeAlreadyExported(docs, exported, input.includeExported);
    const mapped = mapDocumentsToDatevLines({ mapping: loaded.mapping, ...filtered });
    lines = mapped.lines;
    documentErrors = mapped.errors;
    exportedKeys = mapped.exportedKeys;
  }

  const prepared = prepareDatevExportFiles({
    mappingIssues,
    lines,
    documentErrors,
    header,
    period: `${input.dateFrom}..${input.dateTo}`,
    skr: loaded.mapping.skr,
  });

  const periodStr = `${input.dateFrom}_${input.dateTo}`;
  const files = [
    {
      export_run_id: run.id,
      file_name: `control_report_${periodStr}.csv`,
      file_type: "CONTROL_REPORT",
      file_content: prepared.control,
      bytes: new TextEncoder().encode(prepared.control).length,
    },
  ];
  if (prepared.extf) {
    files.push({
      export_run_id: run.id,
      file_name: `EXTF_Buchungsstapel_${periodStr}.csv`,
      file_type: "DATEV_EXTF",
      file_content: prepared.extf,
      bytes: encodeWindows1252(prepared.extf).length,
    });
  }

  await supabase.from("finance_datev_export_files").insert(files);
  if (prepared.errors.length > 0) {
    await supabase.from("finance_datev_export_errors").insert(
      prepared.errors.map((e) => ({
        export_run_id: run.id,
        severity: e.severity,
        code: e.code,
        document_kind: e.documentKind,
        document_id: e.documentId || null,
        message: e.message,
      })),
    );
  }
  if (prepared.status === "GENERATED" && exportedKeys.length > 0) {
    await supabase.from("finance_datev_export_items").upsert(
      exportedKeys.map((key) => {
        const [document_kind, document_id] = key.split(":");
        return {
          tenant_id: input.tenantId,
          export_run_id: run.id,
          document_kind,
          document_id,
        };
      }),
      { onConflict: "tenant_id,document_kind,document_id", ignoreDuplicates: true },
    );
  }

  await supabase
    .from("finance_datev_export_runs")
    .update({
      status: prepared.status,
      lines_total: lines.length,
      errors_count: prepared.errors.filter((e) => e.severity === "ERROR").length,
      warnings_count: prepared.errors.filter((e) => e.severity === "WARNING").length,
      completed_at: new Date().toISOString(),
    })
    .eq("id", run.id);

  return { runId: run.id, status: prepared.status };
}
