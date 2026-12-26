import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { DocumentPageShell } from "@/components/finance/document-page/DocumentPageShell";
import { PurchaseOrderEditor } from "@/components/finance/purchase-orders/PurchaseOrderEditor";
import { PurchaseOrderHeaderActions } from "@/components/finance/purchase-orders/PurchaseOrderHeaderActions";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { purchaseOrderBadgeStatus } from "@/lib/finance/purchase-orders";
import { loadPurchaseOrderCreateOptions } from "@/lib/finance/purchase-orders.server";
import { purchaseOrdersHubHref } from "@/lib/nav/module-hub-tabs";
import { hasAnyPermission, hasPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";

type PurchaseOrderRow = {
  id: string;
  tenant_id: string;
  po_number: string;
  status: string;
  order_date: string;
  delivery_date: string | null;
  currency_code: string;
  subject: string | null;
  intro_text: string | null;
  closing_text: string | null;
  notes_internal: string | null;
  total_net_minor: number;
  total_tax_minor: number;
  total_gross_minor: number;
  sent_at: string | null;
  vendor_id: string;
  project_id: string | null;
};

export default async function PurchaseOrderDetailPage({ params }: { params: Promise<{ poId: string }> }) {
  const { poId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data, error } = await supabase
    .schema("finance")
    .from("purchase_orders")
    .select(
      "id, tenant_id, po_number, status, order_date, delivery_date, currency_code, subject, intro_text, closing_text, notes_internal, total_net_minor, total_tax_minor, total_gross_minor, sent_at, vendor_id, project_id",
    )
    .eq("id", poId)
    .maybeSingle();
  if (error || !data) notFound();
  const po = data as PurchaseOrderRow;

  const [canWrite, canManage, { t }, regionalSettings, { data: vendor }, { data: items }] = await Promise.all([
    hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
    hasPermission(supabase, "finance.manage"),
    getServerTranslator(),
    loadEffectiveRegionalSettings(supabase, po.tenant_id),
    supabase.schema("finance").from("vendors").select("id, name").eq("id", po.vendor_id).maybeSingle(),
    supabase
      .schema("finance")
      .from("purchase_order_items")
      .select("id, position, title, description, quantity, unit, unit_price_minor, tax_rate_bps, total_net_minor")
      .eq("purchase_order_id", po.id)
      .order("position"),
  ]);
  const options = await loadPurchaseOrderCreateOptions(supabase);
  const fmt = regionalFormatters(regionalSettings);
  const editable = canWrite && (po.status === "draft" || po.status === "sent" || po.status === "confirmed");
  const projectName = options.projects.find((p) => p.id === po.project_id)?.name ?? null;

  return (
    <DocumentPageShell
      dataAttr="purchase-order"
      backHref={purchaseOrdersHubHref()}
      backLabel={t("purchaseOrders.back")}
      number={po.po_number}
      status={purchaseOrderBadgeStatus(po.status)}
      statusLabel={t(`purchaseOrders.status.${po.status}`)}
      subline={
        <>
          {vendor ? (
            <Link href={Routes.finance.vendor(String(vendor.id))} className="ui-link">
              {String(vendor.name ?? "")}
            </Link>
          ) : (
            "—"
          )}
          {po.subject ? ` · ${po.subject}` : ""}
        </>
      }
      actions={
        <PurchaseOrderHeaderActions
          po={{ id: po.id, number: po.po_number, status: po.status }}
          canWrite={canWrite}
          canManage={canManage}
        />
      }
      facts={[
        { id: "date", label: t("purchaseOrders.orderDate"), value: fmt.date(po.order_date) },
        { id: "delivery", label: t("purchaseOrders.deliveryDate"), value: po.delivery_date ? fmt.date(po.delivery_date) : "—" },
        {
          id: "project",
          label: t("purchaseOrders.project"),
          value: po.project_id ? (
            <Link href={Routes.projects.project(po.project_id)} className="ui-link">
              {projectName ?? "—"}
            </Link>
          ) : (
            "—"
          ),
        },
        { id: "currency", label: t("financeDocumentPage.facts.currency"), value: po.currency_code },
        { id: "net", label: t("purchaseOrders.net"), value: fmt.currency(po.total_net_minor, po.currency_code), numeric: true },
        { id: "gross", label: t("purchaseOrders.gross"), value: fmt.currency(po.total_gross_minor, po.currency_code), numeric: true },
      ]}
    >
      <PurchaseOrderEditor
        key={`${po.id}:${po.status}`}
        editable={editable}
        projects={options.projects}
        header={{
          id: po.id,
          subject: po.subject,
          projectId: po.project_id,
          orderDate: po.order_date,
          deliveryDate: po.delivery_date,
          introText: po.intro_text,
          closingText: po.closing_text,
          notesInternal: po.notes_internal,
          currencyCode: po.currency_code,
          totalNetMinor: po.total_net_minor,
          totalTaxMinor: po.total_tax_minor,
          totalGrossMinor: po.total_gross_minor,
        }}
        items={((items ?? []) as Array<{
          id: string;
          title: string | null;
          description: string | null;
          quantity: number | string;
          unit: string | null;
          unit_price_minor: number;
          tax_rate_bps: number | null;
        }>).map((row) => ({
          key: String(row.id),
          title: row.title ?? "",
          description: row.description ?? "",
          quantity: Number(row.quantity),
          unit: row.unit ?? "",
          unitPriceMinor: Number(row.unit_price_minor),
          taxRateBps: Number(row.tax_rate_bps ?? 0),
        }))}
      />
    </DocumentPageShell>
  );
}
