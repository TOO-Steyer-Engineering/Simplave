/**
 * VPSO-02 / VPSR: Export-Artefaktservice für Vendor Payment Runs.
 * revisionssicher: Artefakte in vendor_payment_run_exports, Checksummen, Payload-Metadata.
 * VPSR-01: Deterministic pain.001 XML, SHA256 checksum.
 */

import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  VendorPaymentRun,
  VendorPaymentRunItem,
  ExportArtifactType,
  VendorPaymentRunExport,
} from "./vendor-payment-run-types";
import {
  getVendorPaymentRunById,
  getVendorPaymentRunItems,
} from "./vendor-payment-run-service";
import type { ApprovalStage, GovernanceRoleCode } from "./vendor-payment-governance";
import {
  getVendorPaymentGovernancePolicy,
  requiresDualApproval,
  VENDOR_PAYMENT_GOVERNANCE_ERROR_KEYS,
} from "./vendor-payment-governance";
import {
  loadApprovalsForRun,
  persistApprovalDecision,
  isExportApprovalChainComplete,
} from "./vendor-payment-governance-service";
import { getCompanyBankAccountById } from "./company-banking";
import { buildPain001Xml } from "./sepa-pain-001-builder";
import { computeExportReadinessForSepaCt } from "./vendor-payment-run-export-readiness";
import { getCapabilitiesForBankAccount } from "./company-bank-capabilities";

type ExportRow = {
  id: string;
  tenant_id: string;
  run_id: string;
  bank_account_id: string;
  export_artifact_type: string;
  export_artifact_version: string;
  export_file_name: string;
  export_generated_at: string;
  export_generated_by: string | null;
  export_checksum_sha256: string | null;
  export_payload_metadata: unknown;
  created_at: string;
  approval_status: string;
  is_released: boolean;
  artifact_version: string;
};

function mapExportRow(row: ExportRow): VendorPaymentRunExport {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    runId: row.run_id,
    bankAccountId: row.bank_account_id,
    exportArtifactType: row.export_artifact_type as ExportArtifactType,
    exportArtifactVersion: row.export_artifact_version,
    exportFileName: row.export_file_name,
    exportGeneratedAt: row.export_generated_at,
    exportGeneratedBy: row.export_generated_by,
    exportChecksumSha256: row.export_checksum_sha256,
    exportPayloadMetadata: (row.export_payload_metadata as Record<string, unknown>) ?? {},
    createdAt: row.created_at,
    approvalStatus: (row.approval_status || "not_required") as VendorPaymentRunExport["approvalStatus"],
    isReleased: row.is_released ?? false,
    artifactVersion: row.artifact_version ?? "1",
  };
}

function computeSha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

/** Interne JSON-Payload wie in export.json Route. */
function buildInternalJsonPayload(
  run: VendorPaymentRun,
  items: VendorPaymentRunItem[],
  bankAccount: { id: string; accountLabel: string; iban: string; bic: string | null; currencyCode: string } | null
): Record<string, unknown> {
  const includedItems = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );
  const totalAmount = includedItems.reduce((sum, i) => sum + i.amountGross, 0);

  return {
    _meta: {
      disclaimer: "Interner systemischer Export – kein echter Bank-Upload.",
      generatedAt: new Date().toISOString(),
    },
    run: {
      id: run.id,
      runNumber: run.runNumber,
      status: run.status,
      executionPurpose: run.executionPurpose,
      currencyCode: run.currencyCode,
      exportProfileCode: run.exportProfileCode,
      createdAt: run.createdAt,
      updatedAt: run.updatedAt,
      exportedAt: run.exportedAt,
    },
    bankAccount: bankAccount
      ? {
          id: bankAccount.id,
          accountLabel: bankAccount.accountLabel,
          iban: bankAccount.iban,
          bic: bankAccount.bic,
          currencyCode: bankAccount.currencyCode,
        }
      : { id: run.bankAccountId },
    items: includedItems.map((i) => ({
      id: i.id,
      payeeVendorId: i.payeeVendorId,
      amountGross: i.amountGross,
      currencyCode: i.currencyCode,
      paymentReference: i.paymentReference,
      remittanceText: i.remittanceText,
      sourceType: i.sourceType,
      sourceId: i.sourceId,
    })),
    totals: {
      itemCount: includedItems.length,
      totalAmountGross: totalAmount,
      currencyCode: run.currencyCode,
    },
  };
}

export type GenerateExportArtifactResult =
  | { ok: true; export: VendorPaymentRunExport; content?: string }
  | { ok: false; error: string };

/**
 * Erzeugt ein Export-Artefakt und schreibt es in vendor_payment_run_exports.
 * Für internal_json_v1: JSON-Content, SHA256-Checksum, Payload in export_payload_metadata.
 */
export async function generateExportArtifact(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  artifactType: ExportArtifactType,
  generatedBy: string | null
): Promise<GenerateExportArtifactResult> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: "runNotFound" };
  if (run.status !== "validated" && run.status !== "exported") {
    return { ok: false, error: "Export only allowed for validated or exported runs" };
  }

  const [items, bankAccount] = await Promise.all([
    getVendorPaymentRunItems(supabase, tenantId, runId),
    getCompanyBankAccountById(supabase, tenantId, run.bankAccountId),
  ]);

  if (artifactType === "internal_json_v1") {
    const payload = buildInternalJsonPayload(run, items, bankAccount);
    const content = JSON.stringify(payload, null, 2);
    const checksum = computeSha256(content);
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `vendor-payment-run-${run.runNumber}-${dateStr}.json`;

    const { data, error } = await supabase
      .from("vendor_payment_run_exports")
      .insert({
        tenant_id: tenantId,
        run_id: runId,
        bank_account_id: run.bankAccountId,
        export_artifact_type: "internal_json_v1",
        export_artifact_version: "1",
        export_file_name: fileName,
        export_generated_by: generatedBy,
        export_checksum_sha256: checksum,
        export_payload_metadata: { internalPayload: payload },
      })
      .select()
      .single();

    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      export: mapExportRow(data as ExportRow),
      content,
    };
  }

  if (artifactType === "sepa_credit_transfer_pain_001_001_03_prepared") {
    const bankAccount = await getCompanyBankAccountById(supabase, tenantId, run.bankAccountId);
    const capabilities = bankAccount ? await getCapabilitiesForBankAccount(supabase, bankAccount.id) : null;
    const readiness = await computeExportReadinessForSepaCt(
      supabase,
      tenantId,
      run,
      items,
      bankAccount,
      capabilities
    );
    if (!readiness.ready) {
      return { ok: false, error: `SEPA readiness failed: ${readiness.blockers.join(", ")}` };
    }

    const includedItems = items.filter((i) => i.itemStatus === "included" || i.itemStatus === "exported");
    const vendorIds = [...new Set(includedItems.map((i) => i.payeeVendorId))];
    const { data: vendors } = await supabase
      .schema("finance")
      .from("vendors")
      .select("id, name, legal_name, bank_iban, bank_bic")
      .in("id", vendorIds);
    const vendorMap = new Map(
      (vendors ?? []).map((v) => [
        v.id,
        {
          name: v.name,
          legalName: v.legal_name,
          iban: v.bank_iban,
          bic: v.bank_bic,
        },
      ])
    );

    if (!bankAccount?.accountHolder?.trim() || !bankAccount?.iban?.trim() || !bankAccount?.bic?.trim()) {
      return { ok: false, error: "Debtor name, IBAN, BIC required for SEPA" };
    }
    if (!run.executionDate?.trim()) {
      return { ok: false, error: "Execution date required for SEPA" };
    }

    const messageId = `VPR-${run.runNumber}-${run.id.slice(0, 8)}`;
    const creationDateTime = new Date().toISOString();
    const executionDate = run.executionDate.trim();

    const paymentInstructions = includedItems.map((item, idx) => {
      const v = vendorMap.get(item.payeeVendorId);
      const creditorName = (v?.legalName ?? v?.name ?? "").trim() || (v?.name ?? "Unknown");
      return {
        id: `${messageId}-${idx + 1}`,
        amount: item.amountGross,
        currency: item.currencyCode,
        creditor: {
          name: creditorName,
          iban: (v?.iban ?? "").trim(),
          bic: (v?.bic ?? null)?.trim() || null,
        },
        remittanceInfo: item.remittanceText ?? item.paymentReference ?? null,
        endToEndId: item.paymentReference ?? `${item.id.slice(0, 8)}`,
      };
    });

    const xml = buildPain001Xml({
      messageId,
      creationDateTime,
      debtor: {
        name: bankAccount.accountHolder.trim(),
        iban: bankAccount.iban.trim(),
        bic: bankAccount.bic.trim(),
      },
      executionDate,
      paymentInstructions,
    });

    const checksum = computeSha256(xml);
    const dateStr = executionDate;
    const fileName = `vendor-payment-run-${run.runNumber}-${dateStr}-sepa-pain.xml`;

    /** VPSR: prepared_only must stay WARNING – no real Bank API, manual submission only. */
    /** VPSR: prepared_only must stay WARNING – no real Bank API, manual submission only. */
    const isPreparedOnly = true;
    const exportPayloadMetadata: Record<string, unknown> = {
      preparedOnly: isPreparedOnly,
      itemCount: includedItems.length,
      messageId,
      painXml: xml,
    };

    const insertRow: Record<string, unknown> = {
      tenant_id: tenantId,
      run_id: runId,
      bank_account_id: run.bankAccountId,
      export_artifact_type: "sepa_credit_transfer_pain_001_001_03_prepared",
      export_artifact_version: "1",
      export_file_name: fileName,
      export_generated_by: generatedBy,
      export_checksum_sha256: checksum,
      export_payload_metadata: exportPayloadMetadata,
      approval_status: "pending",
      is_released: false,
      artifact_version: "1",
    };

    await invalidateExportApprovalsForRun(supabase, tenantId, runId);

    const { data, error } = await supabase
      .from("vendor_payment_run_exports")
      .insert(insertRow)
      .select()
      .single();

    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      export: mapExportRow(data as ExportRow),
      content: xml,
    };
  }

  return { ok: false, error: "Unsupported export artifact type" };
}

/** Letztes Export-Artefakt für einen Run (nach export_generated_at sortiert). Optional nach artifactType filtern. */
export async function getLastExportForRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  artifactType?: ExportArtifactType
): Promise<VendorPaymentRunExport | null> {
  let q = supabase
    .from("vendor_payment_run_exports")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("run_id", runId);
  if (artifactType) {
    q = q.eq("export_artifact_type", artifactType);
  }
  const { data, error } = await q
    .order("export_generated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapExportRow(data as ExportRow) : null;
}

/** VPGH-04: Actor-Kontext für Governance-geprüfte Freigaben. */
export type ApproveExportActorContext = {
  actorUserId: string;
  actorRoleCodes: GovernanceRoleCode[];
};

/** VPSR-03 / VPGH-04: Approve SEPA export – Governance-Policy, persistente Approvals, Dual-Approval. */
export async function approveExport(
  supabase: SupabaseClient,
  tenantId: string,
  exportId: string,
  actorContext: ApproveExportActorContext
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: exp, error: fetchError } = await supabase
    .from("vendor_payment_run_exports")
    .select("id, run_id, tenant_id, approval_status, export_artifact_type")
    .eq("id", exportId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (fetchError) return { ok: false, error: fetchError.message };
  if (!exp) return { ok: false, error: "exportNotFound" };
  if (exp.approval_status !== "pending") {
    return { ok: false, error: "Export must be pending to approve" };
  }
  if (exp.export_artifact_type !== "sepa_credit_transfer_pain_001_001_03_prepared") {
    return { ok: false, error: "Only SEPA pain.001 exports can be approved" };
  }

  const [run, items, existingApprovals] = await Promise.all([
    getVendorPaymentRunById(supabase, tenantId, exp.run_id),
    getVendorPaymentRunItems(supabase, tenantId, exp.run_id),
    loadApprovalsForRun(supabase, tenantId, exp.run_id, exportId),
  ]);
  if (!run) return { ok: false, error: "runNotFound" };

  const includedItems = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );
  const totalAmount = includedItems.reduce((sum, i) => sum + i.amountGross, 0);

  const policy = getVendorPaymentGovernancePolicy({
    run: {
      id: run.id,
      tenantId: run.tenantId,
      status: run.status,
      bankAccountId: run.bankAccountId,
      exportProfileCode: run.exportProfileCode,
      approvalStatus: run.approvalStatus,
      bankSubmissionStatus: run.bankSubmissionStatus,
      finalizedAt: run.finalizedAt,
    },
    totalAmount,
    exportArtifactType: exp.export_artifact_type,
    exportApprovalStatus: exp.approval_status,
    exportIsReleased: false,
    tenantId,
    actor: { userId: actorContext.actorUserId, roleCodes: actorContext.actorRoleCodes },
    existingApprovals: existingApprovals.map((a) => ({
      approvalScope: a.approvalScope,
      approvalStage: a.approvalStage,
      actorUserId: a.actorUserId,
      decision: a.decision,
      exportId: a.exportId,
    })),
    exportId,
  });

  if (!policy.actorCanApprove) {
    return {
      ok: false,
      error: policy.blockReason ?? VENDOR_PAYMENT_GOVERNANCE_ERROR_KEYS.actorNotAllowedForGovernanceStage,
    };
  }

  const stage: ApprovalStage = policy.openApprovalStage ?? "first";
  const roleCode = actorContext.actorRoleCodes.find(
    (r) => r === "admin" || r === "gf" || r === "finance_manage"
  ) ?? actorContext.actorRoleCodes[0] ?? "finance_write";

  const persistResult = await persistApprovalDecision(supabase, {
    tenantId,
    runId: exp.run_id,
    exportId,
    approvalScope: "export_approval",
    approvalStage: stage,
    actorUserId: actorContext.actorUserId,
    actorRoleCode: roleCode,
    decision: "approved",
  });
  if (!persistResult.ok) return persistResult;

  const requiresDual = requiresDualApproval({
    run,
    totalAmount,
    exportArtifactType: exp.export_artifact_type,
    scope: "export_approval",
  });
  const hasFirst = policy.hasFirstApproval || (stage === "first");
  const hasSecond = policy.hasSecondApproval || (stage === "second");

  if (isExportApprovalChainComplete(requiresDual, hasFirst, hasSecond)) {
    const { error } = await supabase
      .from("vendor_payment_run_exports")
      .update({
        approval_status: "approved",
        is_released: true,
      })
      .eq("id", exportId)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
  }

  return { ok: true };
}

/** VPSR-03: Reject SEPA export. */
export async function rejectExport(
  supabase: SupabaseClient,
  tenantId: string,
  exportId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: exp, error: fetchError } = await supabase
    .from("vendor_payment_run_exports")
    .select("id, approval_status")
    .eq("id", exportId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (fetchError) return { ok: false, error: fetchError.message };
  if (!exp) return { ok: false, error: "exportNotFound" };
  if (exp.approval_status !== "pending") return { ok: false, error: "Export must be pending to reject" };
  const { error } = await supabase
    .from("vendor_payment_run_exports")
    .update({ approval_status: "rejected" })
    .eq("id", exportId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** VPSR-03: Invalidate approval when run changes – set exports back to pending. VPGH: Löscht Governance-Approvals. */
export async function invalidateExportApprovalsForRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<void> {
  const { data: exports } = await supabase
    .from("vendor_payment_run_exports")
    .select("id")
    .eq("run_id", runId)
    .eq("tenant_id", tenantId)
    .in("approval_status", ["approved"])
    .eq("export_artifact_type", "sepa_credit_transfer_pain_001_001_03_prepared");
  const exportIds = (exports ?? []).map((e) => e.id);
  if (exportIds.length > 0) {
    await supabase
      .from("vendor_payment_run_approvals")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("run_id", runId)
      .in("export_id", exportIds);
  }
  await supabase
    .from("vendor_payment_run_exports")
    .update({
      approval_status: "pending",
      is_released: false,
    })
    .eq("run_id", runId)
    .eq("tenant_id", tenantId)
    .in("approval_status", ["approved"])
    .eq("export_artifact_type", "sepa_credit_transfer_pain_001_001_03_prepared");
}

/** VPSR-06: Get approved final SEPA export with XML for download. */
export async function getApprovedSepaExportWithXml(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  exportId?: string
): Promise<{ export: VendorPaymentRunExport; xml: string } | null> {
  let q = supabase
    .from("vendor_payment_run_exports")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("run_id", runId)
    .eq("export_artifact_type", "sepa_credit_transfer_pain_001_001_03_prepared")
    .eq("approval_status", "approved")
    .eq("is_released", true);
  if (exportId) q = q.eq("id", exportId);
  const { data, error } = await q.order("export_generated_at", { ascending: false }).limit(1).maybeSingle();
  if (error || !data) return null;
  const exp = mapExportRow(data as ExportRow);
  const meta = exp.exportPayloadMetadata as { painXml?: string } | undefined;
  if (!meta?.painXml || typeof meta.painXml !== "string") return null;
  return { export: exp, xml: meta.painXml };
}

/** Anzahl Export-Artefakte für einen Run. */
export async function countExportsForRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<number> {
  const { count, error } = await supabase
    .from("vendor_payment_run_exports")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("run_id", runId);

  if (error) throw new Error(error.message);
  return count ?? 0;
}
