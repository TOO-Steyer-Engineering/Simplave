/**
 * VPER-06 / VPSO: Interner JSON-Export für validierte Vendor Payment Runs.
 * Serve aus letztem Artefakt (revisionssicher), Fallback: on-the-fly.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import {
  getVendorPaymentRunById,
  getVendorPaymentRunItems,
} from "@/lib/company/vendor-payment-run-service";
import { getCompanyBankAccountById } from "@/lib/company/company-banking";
import { getLastExportForRun } from "@/lib/company/vendor-payment-run-export";
import type { ExportArtifactType } from "@/lib/company/vendor-payment-run-types";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ runId: string }> }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
  if (forbidden) return forbidden;

  const { runId } = await params;
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return NextResponse.json({ error: "No tenant" }, { status: 403 });

  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });
  if (run.status !== "validated" && run.status !== "exported") {
    return NextResponse.json(
      { error: "Export only allowed for validated or exported runs" },
      { status: 400 }
    );
  }

  const artifactType: ExportArtifactType = "internal_json_v1";
  const lastExport = await getLastExportForRun(supabase, tenantId, runId, artifactType);
  const payload = lastExport?.exportPayloadMetadata as { internalPayload?: unknown } | undefined;
  if (lastExport && payload?.internalPayload != null) {
    const content = JSON.stringify(payload.internalPayload, null, 2);
    return new NextResponse(content, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="${lastExport.exportFileName}"`,
      },
    });
  }

  const [items, bankAccount] = await Promise.all([
    getVendorPaymentRunItems(supabase, tenantId, runId),
    getCompanyBankAccountById(supabase, tenantId, run.bankAccountId),
  ]);

  const includedItems = items.filter((i) => i.itemStatus === "included" || i.itemStatus === "exported");
  const totalAmount = includedItems.reduce((sum, i) => sum + i.amountGross, 0);

  const exportPayload = {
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

  const filename = `vendor-payment-run-${run.runNumber}-${new Date().toISOString().slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}
