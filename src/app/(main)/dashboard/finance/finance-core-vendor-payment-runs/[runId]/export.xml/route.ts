/**
 * VPSR-06: SEPA pain.001 XML download route.
 * Only approved/final artifacts. No fake "send to bank" – manual submission only.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { getVendorPaymentRunById } from "@/lib/company/vendor-payment-run-service";
import { getApprovedSepaExportWithXml } from "@/lib/company/vendor-payment-run-export";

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

  const result = await getApprovedSepaExportWithXml(supabase, tenantId, runId);
  if (!result) {
    return NextResponse.json(
      { error: "No approved final SEPA pain.001 export – approve an export first" },
      { status: 404 }
    );
  }

  return new NextResponse(result.xml, {
    status: 200,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "content-disposition": `attachment; filename="${result.export.exportFileName}"`,
    },
  });
}
