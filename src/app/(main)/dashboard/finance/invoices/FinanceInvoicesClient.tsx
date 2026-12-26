"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useT } from "@/i18n/useT";
import { formatCurrencyRegional, type EffectiveRegionalSettings } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { NativeSelect } from "@/components/ui/native-select";
import {
  filterFinanceInvoiceRowsByPendingApprovalIds,
  filterFinanceInvoiceRowsByProjectId,
  FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY,
} from "@/lib/finance/finance-invoices-list-project-filter";
import { createDraftInvoice } from "./actions";
type InvoiceRow = {
 id: string;
 invoice_number: string | null;
 status: string;
 total: number;
 total_cents: number | null;
 currency_code: string;
 issue_date: string | null;
 due_date: string | null;
 project_id: string | null;
 finance_customers: { name: string } | { name: string }[] | null;
 projects: { name: string | null; code: string | null } | null;
};
type Props = {
  invoices: InvoiceRow[];
  customers: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; name: string | null; code: string | null }>;
  regionalSettings: EffectiveRegionalSettings;
  error?: string;
  /** FPBW2: server-validated project scope for this tenant; list is filtered client-side for clarity. */
  projectListFilter?: { id: string; label: string };
  /** True when `projectId` was present in the URL but not a tenant project / invalid shape. */
  projectFilterParamInvalid?: boolean;
  /** FPBW3: nur Rechnungen mit pending in finance_invoice_project_approvals (optional projektbegrenzt). */
  approvalPendingFilterActive?: boolean;
  /** `approvalPending` gesetzt, aber Query ungültig. */
  approvalPendingParamInvalid?: boolean;
  pendingApprovalInvoiceIds?: readonly string[];
};
function statusKey(s: string): string {
 const m: Record<string, string> = {
 draft: "finance.invoices.status.draft",
 sent: "finance.invoices.status.sent",
 paid: "finance.invoices.status.paid",
 void: "finance.invoices.status.void",
 overdue: "finance.invoices.status.overdue",
 };
 return m[s] ?? s;
}
function formatTotal(inv: InvoiceRow, rs: EffectiveRegionalSettings): string {
 const cents = inv.total_cents;
 const minor = cents != null ? cents : Math.round(inv.total * 100);
 return formatCurrencyRegional(rs, minor, inv.currency_code);
}
function projectLabel(inv: InvoiceRow): string {
 if (!inv.project_id || !inv.projects) return "—";
 const p = inv.projects;
 const name = p.name?.trim();
 const code = p.code?.trim();
 if (name && code) return `${name} (${code})`;
 return name || code || "—";
}
export default function FinanceInvoicesClient({
  invoices,
  customers,
  projects,
  regionalSettings,
  error,
  projectListFilter,
  projectFilterParamInvalid,
  approvalPendingFilterActive,
  approvalPendingParamInvalid,
  pendingApprovalInvoiceIds,
}: Props) {
  const t = useT();
  const [showForm, setShowForm] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const pendingIdSet = useMemo(
    () => new Set(pendingApprovalInvoiceIds ?? []),
    [pendingApprovalInvoiceIds]
  );

  const visibleInvoices = useMemo(() => {
    let rows = invoices;
    if (projectListFilter) {
      rows = filterFinanceInvoiceRowsByProjectId(rows, projectListFilter.id);
    }
    if (approvalPendingFilterActive) {
      rows = filterFinanceInvoiceRowsByPendingApprovalIds(rows, pendingIdSet);
    }
    return rows;
  }, [invoices, projectListFilter, approvalPendingFilterActive, pendingIdSet]);

  const projectOnlyHref =
    projectListFilter != null
      ? `${Routes.finance.invoices}?${new URLSearchParams({
          [FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY]: projectListFilter.id,
        }).toString()}`
      : Routes.finance.invoices;
 async function handleCreate(e: React.FormEvent) {
 e.preventDefault();
 if (!customerId) return;
 setSubmitting(true);
 try {
 await createDraftInvoice({
  customer_id: customerId,
  project_id: projectId.trim() ? projectId.trim() : null,
 });
 setCustomerId("");
 setProjectId("");
 setShowForm(false);
 window.location.reload();
 } catch (err) {
 console.error(err);
 } finally {
 setSubmitting(false);
 }
 }
 if (error) {
 return (
 <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4 text-sm text-[var(--status-bad-fg)]">
 {error}
 </div>
 );
 }
  return (
    <div className="space-y-4">
      {projectFilterParamInvalid ? (
        <div
          className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/90 px-3 py-2 text-sm text-[var(--status-warn-fg)]"
          role="status"
        >
          {t("finance.invoices.list.projectFilterInvalidParam")}
        </div>
      ) : null}
      {approvalPendingParamInvalid ? (
        <div
          className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/90 px-3 py-2 text-sm text-[var(--status-warn-fg)]"
          role="status"
        >
          {t("finance.invoices.list.approvalPendingRequiresProject")}
        </div>
      ) : null}
      {projectListFilter || approvalPendingFilterActive ? (
        <div
          className={`rounded-[5px] border px-3 py-2 text-sm ${
            approvalPendingFilterActive
              ? "ui-status ui-status--warn"
              : "border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/80 text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)]/50 dark:bg-[var(--theme-tint)]/25 dark:text-[var(--theme-ink)]/95"
          }`}
          role="status"
        >
          <p className="font-medium">
            {approvalPendingFilterActive
              ? t("finance.invoices.list.projectPendingApprovalFilterBanner", {
                  name: projectListFilter?.label ?? t("common.all"),
                })
              : t("finance.invoices.list.projectFilterBanner", { name: projectListFilter?.label ?? t("common.all") })}
          </p>
          <p className="mt-1 text-xs opacity-90">
            {approvalPendingFilterActive
              ? t("finance.invoices.list.projectPendingApprovalFilterNote")
              : t("finance.invoices.list.projectFilterExecutionNote")}
          </p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {approvalPendingFilterActive && projectListFilter ? (
              <Link href={projectOnlyHref} className="ui-link text-sm font-medium">
                {t("finance.invoices.list.projectPendingApprovalFilterClear")}
              </Link>
            ) : null}
            <Link href={Routes.finance.invoices} className="ui-link text-sm font-medium">
              {t("finance.invoices.list.projectFilterClear")}
            </Link>
          </p>
        </div>
      ) : null}
      <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/90 p-4">
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("finance.invoices.list.exportsTitle")}
        </h2>
        <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("finance.invoices.list.exportsIntro")}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <Link href={`${Routes.finance.invoices}/export.csv`} className="ui-link">
            {t("finance.invoices.list.linkExportCsv")}
          </Link>
          <Link href={`${Routes.finance.invoices}/export-excel.csv`} className="ui-link">
            {t("finance.invoices.list.linkExportExcelCsv")}
          </Link>
          <Link href={`${Routes.finance.invoices}/items-export.csv`} className="ui-link">
            {t("finance.invoices.list.linkItemsExportCsv")}
          </Link>
          <Link href={`${Routes.finance.invoices}/items-export-excel.csv`} className="ui-link">
            {t("finance.invoices.list.linkItemsExportExcelCsv")}
          </Link>
        </div>
      </div>
      <div className="flex gap-2">
 <Button variant="default" size="sm" type="button" onClick={() => setShowForm((v) => !v)}>
 Neue Rechnung (Entwurf)
 </Button>
 </div>
 {showForm && (
 <form onSubmit={handleCreate} className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-3">
 <div>
 <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">{t("finance.form.customerRequired")}</label>
 <NativeSelect
 value={customerId}
 onChange={(e) => setCustomerId(e.target.value)}
 className="mt-1 w-full rounded-[5px] border px-2 py-1.5 text-sm"
 required
 >
 <option value="">{t("common.selectPlaceholder")}</option>
 {customers.map((c) => (
 <option key={c.id} value={c.id}>
 {c.name}
 </option>
 ))}
 </NativeSelect>
 </div>
 {projects.length > 0 ? (
 <div>
 <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
 {t("finance.invoices.projectAxis.selectLabel")}
 </label>
 <NativeSelect
 value={projectId}
 onChange={(e) => setProjectId(e.target.value)}
 className="mt-1 w-full rounded-[5px] border px-2 py-1.5 text-sm"
 >
 <option value="">{t("finance.invoices.projectAxis.noneOption")}</option>
 {projects.map((p) => (
 <option key={p.id} value={p.id}>
 {p.name?.trim() || p.code?.trim() || p.id}
 </option>
 ))}
 </NativeSelect>
 </div>
 ) : null}
 <div className="flex gap-2">
 <Button variant="default" size="sm" type="submit" disabled={submitting}>
 {submitting ? "Erstelle…" : "Erstellen"}
 </Button>
 <button
 type="button"
 onClick={() => { setShowForm(false); setCustomerId(""); setProjectId(""); }}
 className="rounded-[5px] border px-3 py-1.5 text-sm"
 >
 {t("common.cancel")}
 </button>
 </div>
 </form>
 )}
 <div className="ui-section overflow-hidden">
 <table className="min-w-full text-sm">
 <thead className="bg-[var(--color-neutral-100)]">
 <tr className="text-left">
 <th className="px-4 py-2 font-medium">Nr.</th>
 <th className="px-4 py-2 font-medium">{t("finance.common.customer")}</th>
 <th className="px-4 py-2 font-medium">{t("finance.invoices.list.project")}</th>
 <th className="px-4 py-2 font-medium">{t("common.status")}</th>
 <th className="px-4 py-2 font-medium">{t("finance.common.amount")}</th>
 </tr>
 </thead>
 <tbody className="divide-y">
 {visibleInvoices.length === 0 ? (
 <tr>
 <td colSpan={5} className="px-4 py-8 text-center text-[var(--shell-text-muted)]">
 {approvalPendingFilterActive
   ? t("finance.invoices.list.projectPendingApprovalFilterNone")
   : projectListFilter
     ? t("finance.invoices.list.projectFilterNoneForProject")
     : t("finance.invoices.none")}
 </td>
 </tr>
 ) : (
 visibleInvoices.map((inv) => (
 <tr key={inv.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="px-4 py-2">
 <Link href={`/dashboard/finance/invoices/${inv.id}`} className="ui-link">
 {inv.invoice_number ?? "—"}
 </Link>
 </td>
 <td className="px-4 py-2">
 {Array.isArray(inv.finance_customers)
 ? inv.finance_customers[0]?.name ?? "—"
 : inv.finance_customers?.name ?? "—"}
 </td>
 <td className="px-4 py-2 text-[var(--shell-text-secondary)]">
 {projectLabel(inv)}
 </td>
 <td className="px-4 py-2">
 <span className={`rounded px-2 py-0.5 text-xs ${
 inv.status === "draft" ? "bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]" :
 inv.status === "paid" ? "ui-status ui-status--ok" :
 inv.status === "void" ? "ui-status ui-status--bad" :
 "ui-status ui-status--warn"
 }`}>
 {t(statusKey(inv.status))}
 </span>
 </td>
 <td className="px-4 py-2">
 {formatTotal(inv, regionalSettings)}
 </td>
 </tr>
 ))
 )}
 </tbody>
 </table>
    </div>
  </div>
  );
}
