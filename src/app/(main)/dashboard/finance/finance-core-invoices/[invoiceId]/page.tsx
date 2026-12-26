import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { DocumentMetaSummary } from "@/components/company/DocumentMetaSummary";
import { DocumentPageShell } from "@/components/finance/document-page/DocumentPageShell";
import { DocumentPageSide } from "@/components/finance/document-page/DocumentPageSide";
import { InvoiceHeaderActions } from "@/components/finance/document-page/InvoiceHeaderActions";
import { InvoiceDateFact } from "@/components/finance/document-page/InvoiceDateFact";
import { InvoiceNumberField } from "@/components/finance/document-page/InvoiceNumberField";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { loadCoreInvoicePayments } from "@/lib/finance/core-invoice-payments.server";
import { loadDocumentLinks } from "@/lib/finance/document-links.server";
import { listDocumentTextTemplates } from "@/lib/finance/document-texts.server";
import { loadFilesCaseOpenHref } from "@/lib/files/files-case-link.server";
import { hasAnyPermission, hasPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";

import { InvoiceCoreDetailClient, type InvoiceCoreItem } from "./InvoiceCoreDetailClient";

type InvoiceRow = {
  id: string;
  tenant_id: string;
  invoice_number: string;
  status: string;
  invoice_date: string;
  due_date: string | null;
  currency_code: string;
  total_net_minor: number;
  total_tax_minor: number;
  total_gross_minor: number;
  subject: string | null;
  sent_at: string | null;
  order_id: string | null;
  notes_internal: string | null;
  intro_text: string | null;
  closing_text: string | null;
  issuer_snapshot: unknown;
  customers: { id: string; name: string } | null;
};

/** Rechnung (Finanzkern) als Vollseite, gleicher Aufbau wie Angebot und Auftragsbestätigung. */
export default async function InvoiceCoreDetailPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const canManage = await hasPermission(supabase, "finance.manage");

  const { data, error } = await supabase
    .schema("finance")
    .from("invoices")
    .select(
      "id, tenant_id, invoice_number, status, invoice_date, due_date, currency_code, total_net_minor, total_tax_minor, total_gross_minor, subject, sent_at, order_id, notes_internal, intro_text, closing_text, issuer_snapshot, customers(id, name)",
    )
    .eq("id", invoiceId)
    .maybeSingle();
  if (error || !data) notFound();
  const inv = data as unknown as InvoiceRow;

  const { t } = await getServerTranslator();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, inv.tenant_id);
  const fmt = regionalFormatters(regionalSettings);

  const [{ data: itemRows }, payments, links, filesHref, textTemplates, orderRef] = await Promise.all([
    supabase
      .schema("finance")
      .from("invoice_items")
      .select("id, title, description, details, line_type, quantity, unit, unit_price_minor, position, total_net_minor, tax_rate_id, tax_rate_bps")
      .eq("invoice_id", inv.id)
      .order("position"),
    loadCoreInvoicePayments(supabase, inv),
    loadDocumentLinks(supabase, "invoice", inv.id),
    loadFilesCaseOpenHref("invoice", inv.id),
    listDocumentTextTemplates(supabase, "invoice"),
    inv.order_id
      ? supabase.schema("finance").from("orders").select("customer_order_number").eq("id", inv.order_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const items: InvoiceCoreItem[] = ((itemRows ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    position: Number(r.position ?? 0),
    description: String(r.title || r.description || "").trim(),
    details: (r.details as string | null) ?? null,
    line_type: (r.line_type as string | null) ?? "item",
    quantity: Number(r.quantity ?? 0),
    unit: (r.unit as string | null) ?? null,
    unit_price_minor: Number(r.unit_price_minor ?? 0),
    total_net_minor: Number(r.total_net_minor ?? 0),
    tax_rate_id: (r.tax_rate_id as string | null) ?? null,
    tax_rate_bps: Number(r.tax_rate_bps ?? 0),
  }));

  const dash = "—";
  const draftEditable = canWrite && inv.status === "draft";
  const money = (minor: number) => fmt.currency(minor, inv.currency_code);
  const isOpen = inv.status === "sent" || inv.status === "partial";
  const overdue = isOpen && !!inv.due_date && inv.due_date < new Date().toISOString().slice(0, 10);
  const customerOrder = (orderRef?.data as { customer_order_number?: string | null } | null)?.customer_order_number ?? null;
  const statusKey = `financeInvoices.status.${inv.status}`;
  const statusLabel = t(statusKey) === statusKey ? inv.status : t(statusKey);

  return (
    <DocumentPageShell
      dataAttr="invoice"
      backHref={Routes.finance.invoicesCore}
      backLabel={t("financeDocumentPage.back.invoices")}
      number={draftEditable ? <InvoiceNumberField invoiceId={inv.id} initial={inv.invoice_number} /> : inv.invoice_number}
      status={inv.status}
      statusLabel={statusLabel}
      subline={
        <>
          {inv.customers ? (
            <Link href={Routes.finance.customer(inv.customers.id)} className="ui-link">
              {inv.customers.name}
            </Link>
          ) : (
            dash
          )}
          {inv.subject ? ` · ${inv.subject}` : ""}
        </>
      }
      actions={
        <InvoiceHeaderActions
          invoice={{ id: inv.id, status: inv.status, number: inv.invoice_number }}
          openMinor={payments.openMinor}
          reminderSummary={[
            inv.customers?.name,
            t("financeDunning.reminderWay.open", { amount: money(payments.openMinor) }),
            inv.due_date ? t("financeDunning.reminderWay.dueSince", { date: fmt.date(inv.due_date) }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          canWrite={canWrite}
          canManage={canManage}
        />
      }
      facts={[
        {
          id: "date",
          label: t("financeDocumentPage.facts.invoiceDate"),
          value: draftEditable ? <InvoiceDateFact invoiceId={inv.id} field="invoiceDate" value={inv.invoice_date} /> : fmt.date(inv.invoice_date),
        },
        {
          id: "due",
          label: t("financeDocumentPage.facts.due"),
          value: draftEditable ? (
            <InvoiceDateFact invoiceId={inv.id} field="dueDate" value={inv.due_date ?? inv.invoice_date} />
          ) : inv.due_date ? (
            fmt.date(inv.due_date)
          ) : (
            dash
          ),
          tone: overdue ? "bad" : "default",
        },
        { id: "po", label: t("financeDocumentPage.facts.customerOrder"), value: customerOrder || dash },
        { id: "gross", label: t("financeDocumentPage.facts.gross"), value: money(inv.total_gross_minor), numeric: true },
        { id: "paid", label: t("financeDocumentPage.facts.paid"), value: money(payments.paidMinor), numeric: true },
        {
          id: "open",
          label: t("financeDocumentPage.facts.open"),
          value: money(inv.status === "draft" ? inv.total_gross_minor : payments.openMinor),
          numeric: true,
          tone: inv.status === "paid" ? "ok" : overdue ? "bad" : "default",
        },
      ]}
      side={<DocumentPageSide links={links} filesHref={filesHref} notesEntity={{ type: "invoice", id: inv.id }} />}
      detailsLabel={t("financeDocumentPage.details")}
      details={
        <DocumentMetaSummary
          documentType="invoice"
          status={inv.status}
          legalEntityName={null}
          legalEntitySource="none"
          snapshotPresent={!!inv.issuer_snapshot}
        />
      }
    >
      {inv.notes_internal ? (
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-3 text-sm text-[var(--shell-text-secondary)]">
          {inv.notes_internal}
        </div>
      ) : null}
      <InvoiceCoreDetailClient
        invoice={{
          id: inv.id,
          status: inv.status,
          subject: inv.subject,
          currency_code: inv.currency_code,
          total_net_minor: inv.total_net_minor,
        }}
        items={items}
        texts={{ intro: inv.intro_text, closing: inv.closing_text }}
        textTemplates={textTemplates}
        payments={payments}
        canWrite={canWrite}
        regionalSettings={regionalSettings}
      />
    </DocumentPageShell>
  );
}
