import type { ReceiptScanListItem } from "@/lib/finance/receipt-scan/scan-list.server";

export const BELEGSCAN_DEFAULT_SORT = "createdAt";
export const BELEGSCAN_DEFAULT_ORDER = "desc";

export type BelegscanQueryState = {
  sort: string;
  order: string;
  status: string;
};

export const BELEGSCAN_DEFAULT_QUERY: BelegscanQueryState = {
  sort: BELEGSCAN_DEFAULT_SORT,
  order: BELEGSCAN_DEFAULT_ORDER,
  status: "",
};

export function belegscanQueryActive(params: Partial<BelegscanQueryState>): boolean {
  const status = params.status ?? "";
  const sort = params.sort ?? BELEGSCAN_DEFAULT_SORT;
  const order = params.order ?? BELEGSCAN_DEFAULT_ORDER;
  return status !== "" || sort !== BELEGSCAN_DEFAULT_SORT || order !== BELEGSCAN_DEFAULT_ORDER;
}

export function receiptScanVendorLabel(scan: ReceiptScanListItem): string {
  return (
    scan.resolved?.vendorName ??
    scan.extracted?.vendorName.value ??
    scan.fileName ??
    scan.id.slice(0, 8)
  );
}

export function receiptScanDocumentDate(scan: ReceiptScanListItem): string | null {
  return scan.resolved?.documentDate ?? scan.extracted?.documentDate.value ?? null;
}

export function receiptScanAmountMinor(scan: ReceiptScanListItem): number | null {
  const gross = scan.resolved?.totalGross ?? scan.extracted?.totalGross.value ?? null;
  return gross === null ? null : Math.round(gross * 100);
}

export function receiptScanCurrency(scan: ReceiptScanListItem): string {
  return scan.resolved?.currencyCode ?? scan.extracted?.currencyCode.value ?? "EUR";
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function filterBelegscanRows(
  rows: ReceiptScanListItem[],
  options: {
    query?: string;
    status?: string;
    statusLabels?: Record<string, string>;
    scope?: "mine" | "all";
    currentUserId?: string;
  },
): ReceiptScanListItem[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const statusFilter = options.status?.trim() ?? "";

  return rows.filter((row) => {
    if (options.scope === "mine" && options.currentUserId && row.createdBy !== options.currentUserId) {
      return false;
    }
    if (statusFilter && row.status !== statusFilter) return false;
    if (!q) return true;

    const vendor = receiptScanVendorLabel(row).toLowerCase();
    const statusLabel = (options.statusLabels?.[row.status] ?? row.status).toLowerCase();
    const date = receiptScanDocumentDate(row) ?? "";
    return (
      vendor.includes(q) ||
      statusLabel.includes(q) ||
      date.includes(q) ||
      (row.fileName ?? "").toLowerCase().includes(q)
    );
  });
}

export function sortBelegscanRows(
  rows: ReceiptScanListItem[],
  sort: string,
  order: string,
): ReceiptScanListItem[] {
  const desc = order === "desc";
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "vendor":
        cmp = compareStrings(receiptScanVendorLabel(a), receiptScanVendorLabel(b));
        break;
      case "date":
        cmp = compareStrings(receiptScanDocumentDate(a), receiptScanDocumentDate(b));
        break;
      case "amount": {
        const left = receiptScanAmountMinor(a) ?? -1;
        const right = receiptScanAmountMinor(b) ?? -1;
        cmp = left - right;
        break;
      }
      case "status":
        cmp = compareStrings(a.status, b.status);
        break;
      case "createdAt":
      default:
        cmp = compareStrings(a.createdAt, b.createdAt);
        break;
    }
    return desc ? -cmp : cmp;
  });

  return sorted;
}
