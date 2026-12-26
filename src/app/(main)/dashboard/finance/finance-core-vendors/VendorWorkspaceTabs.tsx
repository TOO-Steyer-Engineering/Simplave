"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { FinanceAccountsPayableCreateDialog } from "@/components/finance/create/FinanceAccountsPayableCreateDialog";
import { useAccountsPayableRowActions } from "@/components/finance/accounts-payable/useAccountsPayableRowActions";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { AppTableContextRow } from "@/components/ui/list-table-row-context-menu";
import { NewPurchaseOrderDialog } from "@/components/finance/purchase-orders/NewPurchaseOrderDialog";
import { PurchaseOrdersTable } from "@/components/finance/purchase-orders/PurchaseOrdersTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import {
  assignVendorProject,
  loadVendorWorkspace,
  unassignVendorProject,
  type VendorProjectRow,
  type VendorWorkspace,
} from "./_actions/vendor-workspace";

const AP_STATUS_KEY: Record<string, string> = {
  draft: "financeAccountsPayable.statusDraft",
  open: "financeAccountsPayable.statusOpen",
  partially_paid: "financeAccountsPayable.statusPartiallyPaid",
  paid: "financeAccountsPayable.statusPaid",
  void: "financeAccountsPayable.statusVoid",
};

/** Belege und Projekte des Lieferanten (einmal pro Lieferant geladen, für Kopf und Reiter). */
export function useVendorWorkspace(vendorId: string) {
  const [data, setData] = useState<VendorWorkspace | null>(null);
  const reload = useCallback(async () => {
    if (!vendorId) return;
    const result = await loadVendorWorkspace(vendorId);
    if (result.ok) setData(result.data);
  }, [vendorId]);
  useEffect(() => {
    setData(null);
    void reload();
  }, [reload]);
  return { data, reload };
}

/** Kopf der Lieferantenseite: „Bestellung schreiben“ und „Eingangsrechnung erfassen“. */
export function VendorCreateButtons({
  vendorId,
  vendorName,
  data,
}: {
  vendorId: string;
  vendorName: string;
  data: VendorWorkspace | null;
}) {
  const t = useT();
  const [poOpen, setPoOpen] = useState(false);
  const [apOpen, setApOpen] = useState(false);
  if (!data?.canWrite) return null;
  return (
    <>
      <Button type="button" size="sm" onClick={() => setPoOpen(true)} data-vendor-new-po>
        <Plus className="size-4" strokeWidth={1.5} aria-hidden />
        <span className="max-sm:sr-only">{t("purchaseOrders.new")}</span>
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => setApOpen(true)} data-vendor-new-ap>
        <Plus className="size-4" strokeWidth={1.5} aria-hidden />
        <span className="max-sm:sr-only">{t("purchaseOrders.vendorTab.newInvoice")}</span>
      </Button>
      <NewPurchaseOrderDialog
        open={poOpen}
        onOpenChange={setPoOpen}
        vendors={[{ id: vendorId, name: vendorName }]}
        projects={data.allProjects}
        fixedVendorId={vendorId}
      />
      <FinanceAccountsPayableCreateDialog
        open={apOpen}
        onOpenChange={setApOpen}
        vendors={[{ id: vendorId, name: vendorName, vendor_number: null }]}
        projects={data.allProjects.map((p) => ({ id: p.id, code: null, name: p.name }))}
        initialVendorId={vendorId}
      />
    </>
  );
}

function Loading() {
  const t = useT();
  return <p className="text-sm text-[var(--shell-text-muted)]">{t("purchaseOrders.vendorTab.loading")}</p>;
}

/** Reiter „Belege“: Aufträge an den Lieferanten (Bestellungen) und seine Rechnungen (Eingang). */
export function VendorDocumentsTab({
  vendorName,
  data,
  reload,
}: {
  vendorName: string;
  data: VendorWorkspace | null;
  reload?: () => Promise<void>;
}) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const apMenu = useAccountsPayableRowActions({ canWrite: Boolean(data?.canWrite), onChanged: () => void reload?.() });
  if (!data) return <Loading />;

  return (
    <div className="space-y-6" data-vendor-documents>
      <section className="space-y-2">
        <h3 className="m-0 text-sm font-semibold">{t("purchaseOrders.vendorTab.ordersTo", { name: vendorName })}</h3>
        <PurchaseOrdersTable rows={data.purchaseOrders} showVendor={false} canWrite={data.canWrite} />
      </section>

      <section className="space-y-2">
        <h3 className="m-0 text-sm font-semibold">{t("purchaseOrders.vendorTab.invoicesFrom", { name: vendorName })}</h3>
        {data.invoices.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("purchaseOrders.vendorTab.noInvoices")}</p>
        ) : (
          <Table data-vendor-invoices>
            <TableHeader>
              <TableRow>
                <TableHead>{t("purchaseOrders.vendorTab.invoiceNumber")}</TableHead>
                <TableHead>{t("purchaseOrders.vendorTab.issueDate")}</TableHead>
                <TableHead>{t("purchaseOrders.vendorTab.dueDate")}</TableHead>
                <TableHead>{t("purchaseOrders.project")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead className="text-right">{t("purchaseOrders.vendorTab.remaining")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.invoices.map((row) => (
                <AppTableContextRow
                  key={row.id}
                  className="cursor-pointer"
                  contextMenuActions={apMenu.actionsFor({ id: row.id, number: row.vendor_invoice_number, status: row.status })}
                  onClick={() => router.push(Routes.finance.accountsPayableDetail(row.id))}
                >
                  <TableCell>
                    <Link
                      href={Routes.finance.accountsPayableDetail(row.id)}
                      className="ui-link"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {row.vendor_invoice_number || "—"}
                    </Link>
                  </TableCell>
                  <TableCell>{fmt.date(row.issue_date)}</TableCell>
                  <TableCell>{fmt.date(row.due_date)}</TableCell>
                  <TableCell>
                    {row.project_id ? (
                      <Link
                        href={Routes.projects.project(row.project_id)}
                        className="ui-link"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {row.project_name ?? "—"}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={financeDocumentStatusBadgeVariant(row.status === "partially_paid" ? "partial" : row.status)}
                    >
                      {AP_STATUS_KEY[row.status] ? t(AP_STATUS_KEY[row.status]) : row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {fmt.currency(row.remaining_minor, row.currency_code)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={Routes.finance.accountsPayableDetail(row.id)}
                      className="ui-link text-sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {t("purchaseOrders.vendorTab.edit")}
                    </Link>
                  </TableCell>
                </AppTableContextRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
      {apMenu.dialog}
    </div>
  );
}

function sourceLabel(project: VendorProjectRow, t: ReturnType<typeof useT>): string {
  const parts = project.sources.map((s) =>
    s.kind === "ap"
      ? t("purchaseOrders.vendorTab.viaAp", { number: s.number || "—" })
      : t("purchaseOrders.vendorTab.viaPo", { number: s.number }),
  );
  if (project.assigned) parts.unshift(t("purchaseOrders.vendorTab.manual"));
  return parts.join(" · ");
}

/** Reiter „Projekte“: woher die Verbindung kommt, zuordnen und entziehen. */
export function VendorProjectsTab({
  vendorId,
  vendorName,
  data,
  reload,
}: {
  vendorId: string;
  vendorName: string;
  data: VendorWorkspace | null;
  reload: () => Promise<void>;
}) {
  const t = useT();
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<VendorProjectRow | null>(null);

  if (!data) return <Loading />;

  async function assign() {
    if (!pick) return;
    setBusy(true);
    const result = await assignVendorProject(vendorId, pick);
    setBusy(false);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("purchaseOrders.vendorTab.assigned"));
    setPick("");
    await reload();
  }

  async function remove(project: VendorProjectRow) {
    setBusy(true);
    const result = await unassignVendorProject(vendorId, project.id);
    setBusy(false);
    setRemoveTarget(null);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("purchaseOrders.vendorTab.removed"));
    await reload();
  }

  return (
    <div className="space-y-4" data-vendor-projects>
      {data.canWrite ? (
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            className="min-w-64 max-sm:min-w-0 max-sm:flex-1"
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            aria-label={t("purchaseOrders.vendorTab.assign")}
          >
            <option value="">{t("purchaseOrders.vendorTab.assignPlaceholder")}</option>
            {data.projectOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
          <Button type="button" onClick={() => void assign()} disabled={!pick || busy} data-vendor-assign-project>
            {t("purchaseOrders.vendorTab.assign")}
          </Button>
        </div>
      ) : null}
      {data.projects.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("purchaseOrders.vendorTab.noProjects")}</p>
      ) : (
        <Table data-vendor-project-list>
          <TableHeader>
            <TableRow>
              <TableHead>{t("purchaseOrders.project")}</TableHead>
              <TableHead>{t("purchaseOrders.vendorTab.source")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.projects.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <Link href={Routes.projects.project(p.id)} className="ui-link">
                    {p.name}
                  </Link>
                </TableCell>
                <TableCell className="text-xs text-[var(--shell-text-secondary)]">{sourceLabel(p, t)}</TableCell>
                <TableCell className="text-right">
                  {data.canWrite ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label={t("purchaseOrders.vendorTab.unassign")}
                      title={t("purchaseOrders.vendorTab.unassign")}
                      onClick={() => setRemoveTarget(p)}
                      data-vendor-remove-project
                    >
                      <X className="size-4" strokeWidth={1.5} aria-hidden />
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <FinanceStatusConfirmDialog
        open={removeTarget !== null}
        busy={busy}
        title={t("purchaseOrders.vendorTab.removeTitle", { project: removeTarget?.name ?? "", name: vendorName })}
        description={
          removeTarget && removeTarget.sources.length > 0
            ? t("purchaseOrders.vendorTab.removeDescription", {
                documents: removeTarget.sources.map((s) => s.number || "—").join(", "),
              })
            : t("purchaseOrders.vendorTab.removeDescriptionManual")
        }
        confirmLabel={t("purchaseOrders.vendorTab.removeConfirm")}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => {
          if (removeTarget) void remove(removeTarget);
        }}
      />
    </div>
  );
}
