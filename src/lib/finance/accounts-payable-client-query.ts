import type { AccountsPayableRow } from "@/lib/finance/accounts-payable-types";
import type { AccountsPayablePageQuery } from "@/lib/finance/accounts-payable-page-query";

export type ApColumnFilterOption = { value: string; label: string };

export function buildApColumnFilterOptions(
  rows: AccountsPayableRow[],
  projectLabels: Record<string, string>,
  notAllocatedLabel: string,
): {
  vendors: ApColumnFilterOption[];
  projects: ApColumnFilterOption[];
  invoices: ApColumnFilterOption[];
} {
  const vendorMap = new Map<string, string>();
  const projectMap = new Map<string, string>();
  const invoiceSet = new Set<string>();
  let hasUnallocated = false;

  for (const row of rows) {
    vendorMap.set(
      row.vendorId,
      row.vendorName ?? row.vendorNumber ?? row.vendorId.slice(0, 8),
    );
    if (row.projectId) {
      projectMap.set(row.projectId, projectLabels[row.projectId] ?? row.projectId);
    } else {
      hasUnallocated = true;
    }
    if (row.vendorInvoiceNumber.trim()) {
      invoiceSet.add(row.vendorInvoiceNumber);
    }
  }

  const vendors = [...vendorMap.entries()]
    .sort((a, b) => a[1].localeCompare(b[1], undefined, { sensitivity: "base" }))
    .map(([value, label]) => ({ value, label }));

  const projects = [...projectMap.entries()]
    .sort((a, b) => a[1].localeCompare(b[1], undefined, { sensitivity: "base" }))
    .map(([value, label]) => ({ value, label }));

  if (hasUnallocated) {
    projects.unshift({ value: "__none__", label: notAllocatedLabel });
  }

  const invoices = [...invoiceSet]
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
    .slice(0, 80)
    .map((value) => ({ value, label: value }));

  return { vendors, projects, invoices };
}

export function sortAccountsPayableRows(
  rows: AccountsPayableRow[],
  query: AccountsPayablePageQuery,
): AccountsPayableRow[] {
  const sort = query.sort;
  const order = query.order ?? "asc";
  if (!sort) return rows;

  const desc = order === "desc";
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "remaining":
        cmp = a.remainingMinor - b.remainingMinor;
        break;
      case "vendor":
        cmp = (a.vendorName ?? a.vendorNumber ?? "").localeCompare(
          b.vendorName ?? b.vendorNumber ?? "",
          undefined,
          { sensitivity: "base" },
        );
        break;
      case "dueDate":
        cmp = (a.dueDate || "").localeCompare(b.dueDate || "");
        break;
      case "invoiceNumber":
        cmp = a.vendorInvoiceNumber.localeCompare(b.vendorInvoiceNumber, undefined, {
          sensitivity: "base",
        });
        break;
      default:
        return 0;
    }
    return desc ? -cmp : cmp;
  });

  return sorted;
}
