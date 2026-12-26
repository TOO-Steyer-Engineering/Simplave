import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AccountsPayableEditForm } from "@/components/finance/accounts-payable/AccountsPayableEditForm";
import { AccountsPayableHeaderActions } from "@/components/finance/accounts-payable/AccountsPayableHeaderActions";
import { DocumentAttachmentsSection } from "@/components/finance/document-page/DocumentAttachmentsSection";
import { DocumentPageShell } from "@/components/finance/document-page/DocumentPageShell";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { getAccountsPayableById } from "@/lib/finance/accounts-payable-service";
import type { AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";
import { incomingInvoicesHubHref } from "@/lib/nav/module-hub-tabs";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";

const STATUS_LABEL_KEY: Record<AccountsPayableStatus, string> = {
  draft: "financeAccountsPayable.statusDraft",
  open: "financeAccountsPayable.statusOpen",
  partially_paid: "financeAccountsPayable.statusPartiallyPaid",
  paid: "financeAccountsPayable.statusPaid",
  void: "financeAccountsPayable.statusVoid",
};

/** Eingangsrechnung: Eckdaten, bearbeiten (solange nichts bezahlt ist), Rechnungs-PDF. */
export default async function AccountsPayableDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const [row, regionalSettings, { t }, canWrite, { data: extra }] = await Promise.all([
    getAccountsPayableById(supabase, tenantId, id),
    loadEffectiveRegionalSettings(supabase, tenantId),
    getServerTranslator(),
    hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
    supabase
      .from("finance_accounts_payable")
      .select("purchase_order_id, created_at")
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (!row) notFound();

  const [{ data: projects }, { data: purchaseOrders }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, code, name, is_active")
      .eq("tenant_id", tenantId)
      .or(row.projectId ? `is_active.eq.true,id.eq.${row.projectId}` : "is_active.eq.true")
      .order("name", { ascending: true })
      .limit(500),
    supabase
      .schema("finance")
      .from("purchase_orders")
      .select("id, po_number, subject")
      .eq("vendor_id", row.vendorId)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const fmt = regionalFormatters(regionalSettings);
  const purchaseOrderId = (extra?.purchase_order_id as string | null) ?? null;
  const createdAt = (extra?.created_at as string | null) ?? null;
  const locked = row.paidMinor > 0 || row.status === "paid" || row.status === "void";
  const badgeStatus = row.status === "partially_paid" ? "partial" : row.status;
  const projectOptions = ((projects ?? []) as Array<{ id: string; code: string | null; name: string | null }>).map((p) => ({
    id: p.id,
    label: [p.code?.trim(), p.name?.trim()].filter(Boolean).join(" — ") || p.id,
  }));
  const poOptions = ((purchaseOrders ?? []) as Array<{ id: string; po_number: string; subject: string | null }>).map((p) => ({
    id: p.id,
    label: p.subject ? `${p.po_number} · ${p.subject}` : p.po_number,
  }));
  const linkedPo = poOptions.find((p) => p.id === purchaseOrderId) ?? null;

  return (
    <DocumentPageShell
      dataAttr="accounts-payable"
      backHref={incomingInvoicesHubHref()}
      backLabel={t("purchaseOrders.ap.back")}
      number={row.vendorInvoiceNumber}
      status={badgeStatus}
      statusLabel={t(STATUS_LABEL_KEY[row.status])}
      subline={
        <>
          <Link href={Routes.finance.vendor(row.vendorId)} className="ui-link">
            {row.vendorName ?? row.vendorNumber ?? "—"}
          </Link>
          {createdAt ? ` · ${t("purchaseOrders.ap.recordedAt", { date: fmt.date(createdAt) })}` : ""}
        </>
      }
      actions={
        <AccountsPayableHeaderActions
          id={row.id}
          number={row.vendorInvoiceNumber}
          canMarkPaid={canWrite && row.status !== "paid" && row.status !== "void"}
        />
      }
      facts={[
        { id: "issue", label: t("purchaseOrders.ap.issueDate"), value: fmt.date(row.issueDate) },
        { id: "due", label: t("purchaseOrders.ap.dueDate"), value: fmt.date(row.dueDate) },
        {
          id: "po",
          label: t("purchaseOrders.ap.purchaseOrder"),
          value: linkedPo ? (
            <Link href={Routes.finance.purchaseOrder(linkedPo.id)} className="ui-link">
              {linkedPo.label}
            </Link>
          ) : (
            "—"
          ),
        },
        { id: "total", label: t("purchaseOrders.ap.amount"), value: fmt.currency(row.totalMinor, row.currencyCode), numeric: true },
        { id: "paid", label: t("purchaseOrders.ap.paid"), value: fmt.currency(row.paidMinor, row.currencyCode), numeric: true },
        {
          id: "remaining",
          label: t("purchaseOrders.ap.remaining"),
          value: fmt.currency(row.remainingMinor, row.currencyCode),
          numeric: true,
        },
      ]}
    >
      <AccountsPayableEditForm
        key={`${row.id}:${row.status}:${row.paidMinor}`}
        locked={locked}
        canWrite={canWrite}
        projects={projectOptions}
        purchaseOrders={poOptions}
        entry={{
          id: row.id,
          vendorName: row.vendorName ?? row.vendorNumber ?? "—",
          vendorInvoiceNumber: row.vendorInvoiceNumber,
          issueDate: row.issueDate,
          dueDate: row.dueDate,
          amount: (row.totalMinor / 100).toFixed(2).replace(".", ","),
          currencyCode: row.currencyCode,
          status: row.status,
          projectId: row.projectId,
          purchaseOrderId,
          notes: row.notes,
        }}
      />
      <DocumentAttachmentsSection
        documentType="accounts_payable"
        documentId={row.id}
        status={row.status === "void" ? "void" : "open"}
        tenantId={tenantId}
        canWrite={canWrite}
      />
    </DocumentPageShell>
  );
}
