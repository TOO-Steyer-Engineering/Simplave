import Link from "next/link";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

type Row = {
  key: string;
  direction: "out" | "in";
  href: string;
  number: string;
  partner: string;
  date: string;
  due: string | null;
  status: string;
  statusLabel: string;
  amountMinor: number;
  currency: string;
};

const AP_STATUS_KEY: Record<string, string> = {
  draft: "financeAccountsPayable.statusDraft",
  open: "financeAccountsPayable.statusOpen",
  partially_paid: "financeAccountsPayable.statusPartiallyPaid",
  paid: "financeAccountsPayable.statusPaid",
  void: "financeAccountsPayable.statusVoid",
};

/** Vertrieb → Rechnungen → „Alle“: Ausgangs- und Eingangsrechnungen gemischt, neueste zuerst. */
export async function InvoicesAllPanel() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;

  const [{ t }, regional, { data: outRows }, { data: inRows }] = await Promise.all([
    getServerTranslator(),
    loadEffectiveRegionalSettings(supabase, tenantId),
    supabase
      .schema("finance")
      .from("invoices")
      .select("id, invoice_number, status, invoice_date, due_date, currency_code, total_gross_minor, customers(name)")
      .order("invoice_date", { ascending: false })
      .limit(300),
    supabase
      .from("finance_accounts_payable")
      .select("id, vendor_id, vendor_invoice_number, status, issue_date, due_date, currency_code, total_minor")
      .order("issue_date", { ascending: false })
      .limit(300),
  ]);
  const fmt = regionalFormatters(regional);

  const vendorIds = [...new Set((inRows ?? []).map((r) => String(r.vendor_id)))];
  const vendorNames = new Map<string, string>();
  if (vendorIds.length > 0) {
    const { data: vendors } = await supabase.schema("finance").from("vendors").select("id, name").in("id", vendorIds);
    for (const v of vendors ?? []) vendorNames.set(String(v.id), String(v.name ?? ""));
  }

  const rows: Row[] = [
    ...((outRows ?? []) as unknown as Array<{
      id: string;
      invoice_number: string | null;
      status: string;
      invoice_date: string;
      due_date: string | null;
      currency_code: string;
      total_gross_minor: number;
      customers: { name: string } | null;
    }>).map((r) => ({
      key: `out:${r.id}`,
      direction: "out" as const,
      href: `${Routes.finance.invoicesCore}/${r.id}`,
      number: r.invoice_number || "—",
      partner: r.customers?.name ?? "—",
      date: r.invoice_date,
      due: r.due_date,
      status: r.status,
      statusLabel: t(`financeInvoices.status.${r.status}`),
      amountMinor: Number(r.total_gross_minor),
      currency: r.currency_code,
    })),
    ...((inRows ?? []) as Array<{
      id: string;
      vendor_id: string;
      vendor_invoice_number: string;
      status: string;
      issue_date: string;
      due_date: string | null;
      currency_code: string;
      total_minor: number;
    }>).map((r) => ({
      key: `in:${r.id}`,
      direction: "in" as const,
      href: Routes.finance.accountsPayableDetail(r.id),
      number: r.vendor_invoice_number || "—",
      partner: vendorNames.get(r.vendor_id) ?? "—",
      date: r.issue_date,
      due: r.due_date,
      status: r.status === "partially_paid" ? "partial" : r.status,
      statusLabel: AP_STATUS_KEY[r.status] ? t(AP_STATUS_KEY[r.status]) : r.status,
      amountMinor: Number(r.total_minor),
      currency: r.currency_code,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  if (rows.length === 0) {
    return <p className="px-1 py-6 text-sm text-[var(--shell-text-secondary)]">{t("purchaseOrders.direction.empty")}</p>;
  }

  return (
    <Table data-invoices-all>
      <TableHeader>
        <TableRow>
          <TableHead className="w-14" />
          <TableHead>{t("purchaseOrders.number")}</TableHead>
          <TableHead>{t("purchaseOrders.direction.partner")}</TableHead>
          <TableHead>{t("purchaseOrders.direction.date")}</TableHead>
          <TableHead>{t("purchaseOrders.direction.due")}</TableHead>
          <TableHead>{t("common.status")}</TableHead>
          <TableHead className="text-right">{t("purchaseOrders.direction.amount")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key} data-direction={r.direction}>
            <TableCell
              className={
                r.direction === "out"
                  ? "text-xs font-semibold text-[var(--status-ok-fg)]"
                  : "text-xs font-semibold text-[var(--status-warn-fg,#8a3b12)]"
              }
            >
              {r.direction === "out" ? `↗ ${t("purchaseOrders.direction.outShort")}` : `↘ ${t("purchaseOrders.direction.inShort")}`}
            </TableCell>
            <TableCell className="font-mono">
              <Link href={r.href} className="ui-link">
                {r.number}
              </Link>
            </TableCell>
            <TableCell>{r.partner}</TableCell>
            <TableCell>{fmt.date(r.date)}</TableCell>
            <TableCell>{r.due ? fmt.date(r.due) : "—"}</TableCell>
            <TableCell>
              <Badge variant={financeDocumentStatusBadgeVariant(r.status)}>{r.statusLabel}</Badge>
            </TableCell>
            <TableCell className="text-right tabular-nums">{fmt.currency(r.amountMinor, r.currency)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
