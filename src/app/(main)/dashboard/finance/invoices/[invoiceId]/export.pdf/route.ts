import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { getSnapshotOrEffectiveContext, type CompanySnapshot } from "@/lib/company/snapshot";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import {
  mapFinanceInvoiceToPdfcnMinimal,
  type InvoicePdfcnMinimalCustomerInput,
  type InvoicePdfcnMinimalItemInput,
} from "@/lib/finance/invoice-pdfcn-minimal";
import { renderInvoicePdfcnMinimal } from "@/lib/finance/render-invoice-pdfcn";
import { loadLineTaxOptionsAction } from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";

export const dynamic = "force-dynamic";

function getCompanyData(result: Awaited<ReturnType<typeof getSnapshotOrEffectiveContext>>) {
  if (result.source === "snapshot" && result.snapshot) {
    const s = result.snapshot;
    return { identity: s.identity, hq: s.hq };
  }
  if (result.effectiveContext) {
    return { identity: result.effectiveContext.identity, hq: result.effectiveContext.hq };
  }
  return {
    identity: { companyName: null, displayName: null, email: null, phone: null, website: null, defaultLocale: null },
    hq: { countryCode: null, postalCode: null, city: null, street: null, houseNo: null, locationCode: null },
  };
}

export async function GET(_req: Request, ctx: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await ctx.params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return new NextResponse("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
  if (forbidden) return forbidden;
  const { data: inv, error: invErr } = await supabase
    .from("finance_invoices")
    .select(
      "id, tenant_id, invoice_number, subject, created_at, issue_date, due_date, total, total_cents, subtotal_cents, tax_cents, currency_code, customer_id, legal_entity_id, location_id, bank_account_id, company_snapshot",
    )
    .eq("id", invoiceId)
    .single();
  if (invErr) return new NextResponse(invErr.message, { status: 500 });
  if (!inv) return new NextResponse("Not found", { status: 404 });

  const tenantId = inv.tenant_id as string;
  const regional = await loadEffectiveRegionalSettings(supabase, tenantId);
  const totalCents =
    inv.total_cents != null
      ? Number(inv.total_cents as number)
      : Math.round(Number((inv.total as number) ?? 0) * 100);
  const subtotalCents = inv.subtotal_cents != null ? Number(inv.subtotal_cents as number) : totalCents;
  const taxCents = inv.tax_cents != null ? Number(inv.tax_cents as number) : 0;
  const issueOrCreated = (inv.issue_date as string | null) ?? (inv.created_at as string);

  const result = await getSnapshotOrEffectiveContext({
    tenantId,
    consumer: "invoice_pdf",
    legalEntityId: (inv.legal_entity_id as string | null) ?? undefined,
    locationId: (inv.location_id as string | null) ?? undefined,
    bankAccountId: (inv.bank_account_id as string | null) ?? undefined,
    persistedSnapshot: inv.company_snapshot as CompanySnapshot | null,
  });
  const { identity, hq } = getCompanyData(result);

  let customer: InvoicePdfcnMinimalCustomerInput | null = null;
  if (inv.customer_id) {
    const { data: cust } = await supabase
      .from("finance_customers")
      .select("name, email, address_line1, postal_code, city, country_code, vat_id")
      .eq("id", inv.customer_id)
      .maybeSingle();
    if (cust) customer = cust as InvoicePdfcnMinimalCustomerInput;
  }

  const { data: itemRows } = await supabase
    .from("finance_invoice_items")
    .select("title, description, quantity, unit_price, unit_price_cents, tax_rate_bps, line_subtotal_cents, line_tax_cents")
    .eq("invoice_id", invoiceId)
    .order("position", { ascending: true });

  // Steuer je Satz und Kleinunternehmer-Hinweis aus dem Steuerprofil.
  const taxGroupMap = new Map<number, { rateBps: number; netCents: number; taxCents: number }>();
  for (const row of (itemRows ?? []) as Record<string, unknown>[]) {
    const rateBps = Number(row.tax_rate_bps ?? 0);
    const net = Number(row.line_subtotal_cents ?? Math.round(Number(row.quantity ?? 1) * Number(row.unit_price_cents ?? 0)));
    const tax = row.line_tax_cents != null ? Number(row.line_tax_cents) : Math.round((net * rateBps) / 10_000);
    const group = taxGroupMap.get(rateBps) ?? { rateBps, netCents: 0, taxCents: 0 };
    taxGroupMap.set(rateBps, { rateBps, netCents: group.netCents + net, taxCents: group.taxCents + tax });
  }
  const taxCtx = await loadLineTaxOptionsAction({ kind: "legacy_invoice", id: invoiceId });

  const view = mapFinanceInvoiceToPdfcnMinimal({
    regional,
    currencyCode: inv.currency_code as string | null,
    invoiceNumber: inv.invoice_number as string | null,
    issueDate: issueOrCreated,
    dueDate: inv.due_date as string | null,
    subject: (inv as { subject?: string | null }).subject,
    identity,
    hq,
    customer,
    items: (itemRows as InvoicePdfcnMinimalItemInput[] | null) ?? [],
    subtotalCents,
    taxCents,
    totalCents,
    taxGroups: [...taxGroupMap.values()],
    taxNote: taxCtx.smallBusiness ? taxCtx.smallBusinessNote : null,
  });

  const pdfBytes = await renderInvoicePdfcnMinimal(view);
  const filename = `${inv.invoice_number ?? "invoice"}-${inv.id}.pdf`;
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
