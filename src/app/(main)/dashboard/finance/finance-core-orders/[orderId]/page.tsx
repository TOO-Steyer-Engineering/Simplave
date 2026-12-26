import Link from "next/link";
import { orderDisplayStatus } from "@/lib/finance/order-status";
import { DocumentPageShell } from "@/components/finance/document-page/DocumentPageShell";
import { DocumentPageSide } from "@/components/finance/document-page/DocumentPageSide";
import { OrderHeaderActions } from "@/components/finance/document-page/OrderHeaderActions";
import { OrderNumberField } from "@/components/finance/document-page/OrderNumberField";
import { DocumentAttachmentsSection } from "@/components/finance/document-page/DocumentAttachmentsSection";
import { loadDocumentLinks } from "@/lib/finance/document-links.server";
import { regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadFilesCaseOpenHref } from "@/lib/files/files-case-link.server";
import { listDocumentTextTemplates } from "@/lib/finance/document-texts.server";
import { OrderDetailClient, OrderDetailHistory } from "./OrderDetailClient";
import { loadEffectiveRegionalSettings } from "@/lib/regional";

type OrderRow = {
  id: string;
  tenant_id: string;
  order_number: string;
  status: string;
  order_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  offer_id: string | null;
  notes_internal: string | null;
  legal_entity_id: string | null;
  company_snapshot: unknown;
  created_at: string;
  customers: { id: string; name: string } | null;
  subject: string | null;
  customer_order_number?: string | null;
  sent_at?: string | null;
  customer_order_date?: string | null;
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const canManage = await hasPermission(supabase, "finance.manage");
  const canManageProjects = await hasPermission(supabase, "projects.manage");

  const { data: order, error } = await supabase
    .schema("finance")
    .from("orders")
    .select("id, tenant_id, order_number, subject, status, sent_at, order_date, currency_code, total_net_minor, total_gross_minor, offer_id, notes_internal, created_at, legal_entity_id, company_snapshot, customers(id, name), intro_text, closing_text, customer_order_number, customer_order_date")
    .eq("id", orderId)
    .single();

  if (error || !order) notFound();

  const { t } = await getServerTranslator();
  const ord = order as unknown as OrderRow;
  const filesHref = await loadFilesCaseOpenHref("order", ord.id);
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, ord.tenant_id);
  const { data: items } = await supabase
    .schema("finance")
    .from("order_items")
    .select("id, title, description, details, line_type, quantity, unit, unit_price_minor, position, total_net_minor, tax_rate_id, tax_rate_bps")
    .eq("order_id", orderId)
    .order("position");

  const links = await loadDocumentLinks(supabase, "order", ord.id);
  const fmt = regionalFormatters(regionalSettings);
  const dash = "—";

  return (
    <DocumentPageShell
      dataAttr="order"
      backHref={Routes.finance.orders}
      backLabel={t("financeDocumentPage.back.orders")}
      number={canManage && ord.status === "open" ? <OrderNumberField orderId={ord.id} initial={ord.order_number} /> : ord.order_number}
      status={orderDisplayStatus(ord.status, ord.sent_at)}
      statusLabel={t(`financeOrders.status.${orderDisplayStatus(ord.status, ord.sent_at)}`)}
      subline={
        <>
          {ord.customers ? (
            <Link href={Routes.finance.customer(ord.customers.id)} className="ui-link">
              {ord.customers.name}
            </Link>
          ) : (
            dash
          )}
          {ord.subject ? ` · ${ord.subject}` : ""}
        </>
      }
      actions={
        <OrderHeaderActions
          order={{
            id: ord.id,
            number: ord.order_number,
            status: ord.status,
            customerId: ord.customers?.id ?? null,
            customerName: ord.customers?.name ?? null,
            subject: ord.subject,
            orderDate: ord.order_date,
            grossMinor: ord.total_gross_minor,
            currencyCode: ord.currency_code,
          }}
          canWrite={canWrite}
          canManage={canManage}
          canManageProjects={canManageProjects}
        />
      }
      facts={[
        { id: "date", label: t("financeDocumentPage.facts.date"), value: fmt.date(ord.order_date) },
        { id: "po", label: t("financeDocumentPage.facts.customerOrder"), value: ord.customer_order_number || dash },
        {
          id: "poDate",
          label: t("financeDocumentPage.facts.customerOrderDate"),
          value: ord.customer_order_date ? fmt.date(ord.customer_order_date) : dash,
        },
        { id: "currency", label: t("financeDocumentPage.facts.currency"), value: ord.currency_code },
        { id: "net", label: t("financeDocumentPage.facts.net"), value: fmt.currency(ord.total_net_minor, ord.currency_code), numeric: true },
        { id: "gross", label: t("financeDocumentPage.facts.gross"), value: fmt.currency(ord.total_gross_minor, ord.currency_code), numeric: true },
      ]}
      side={
        <DocumentPageSide
          links={links}
          filesHref={filesHref}
          notesEntity={{ type: "order", id: ord.id }}
        />
      }
      detailsLabel={t("financeDocumentPage.details")}
      details={<OrderDetailHistory order={ord} />}
    >
      <OrderDetailClient
        order={ord}
        canWrite={canWrite}
        canManage={canManage}
        regionalSettings={regionalSettings}
        items={(items ?? []).map((raw) => {
          const row = raw as {
            id: string;
            title: string | null;
            description: string | null;
            quantity: number;
            unit: string | null;
            unit_price_minor: number;
            position: number;
            total_net_minor: number;
            tax_rate_id?: string | null;
            tax_rate_bps?: number | null;
            details?: string | null;
            line_type?: string | null;
          };
          return {
            id: row.id,
            description: (row.title || row.description || "").trim(),
            quantity: Number(row.quantity),
            unit: row.unit,
            unit_price_minor: row.unit_price_minor,
            position: row.position,
            total_net_minor: row.total_net_minor,
            tax_rate_id: row.tax_rate_id ?? null,
            tax_rate_bps: row.tax_rate_bps ?? 0,
            details: row.details ?? null,
            line_type: row.line_type ?? "item",
          };
        })}
        texts={{
          intro: (order as { intro_text?: string | null }).intro_text ?? null,
          closing: (order as { closing_text?: string | null }).closing_text ?? null,
        }}
        textTemplates={await listDocumentTextTemplates(supabase, "order")}
      />
      <DocumentAttachmentsSection
        documentType="order"
        documentId={ord.id}
        status={ord.status}
        tenantId={ord.tenant_id}
        canWrite={canWrite}
      />
    </DocumentPageShell>
  );
}
