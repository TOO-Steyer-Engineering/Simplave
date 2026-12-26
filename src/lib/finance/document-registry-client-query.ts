import type { DocumentRegistryRow } from "@/lib/finance/document-registry-types";

export const DOCUMENT_REGISTRY_DEFAULT_SORT = "date";
export const DOCUMENT_REGISTRY_DEFAULT_ORDER = "desc";

export type DocumentRegistryQueryState = {
  sort: string;
  order: string;
  type: string;
  status: string;
};

export const DOCUMENT_REGISTRY_DEFAULT_QUERY: DocumentRegistryQueryState = {
  sort: DOCUMENT_REGISTRY_DEFAULT_SORT,
  order: DOCUMENT_REGISTRY_DEFAULT_ORDER,
  type: "",
  status: "",
};

export function documentRegistryQueryActive(params: Partial<DocumentRegistryQueryState>): boolean {
  const type = params.type ?? "";
  const status = params.status ?? "";
  const sort = params.sort ?? DOCUMENT_REGISTRY_DEFAULT_SORT;
  const order = params.order ?? DOCUMENT_REGISTRY_DEFAULT_ORDER;
  return (
    type !== "" ||
    status !== "" ||
    sort !== DOCUMENT_REGISTRY_DEFAULT_SORT ||
    order !== DOCUMENT_REGISTRY_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function filterDocumentRegistryRows(
  rows: DocumentRegistryRow[],
  options: {
    query?: string;
    type?: string;
    status?: string;
    statusLabels?: Record<string, string>;
  },
): DocumentRegistryRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const typeFilter = options.type?.trim() ?? "";
  const statusFilter = options.status?.trim() ?? "";

  return rows.filter((row) => {
    if (typeFilter && row.type !== typeFilter) return false;
    if (statusFilter && row.status !== statusFilter) return false;

    if (!q) return true;

    const statusLabel = options.statusLabels?.[row.status] ?? row.status;
    return (
      row.number.toLowerCase().includes(q) ||
      row.typeLabel.toLowerCase().includes(q) ||
      row.status.toLowerCase().includes(q) ||
      statusLabel.toLowerCase().includes(q)
    );
  });
}

export function sortDocumentRegistryRows(
  rows: DocumentRegistryRow[],
  sort: string,
  order: string,
): DocumentRegistryRow[] {
  const desc = order === "desc";
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "number":
        cmp = compareStrings(a.number, b.number);
        break;
      case "type":
        cmp = compareStrings(a.typeLabel, b.typeLabel);
        break;
      case "status":
        cmp = compareStrings(a.status, b.status);
        break;
      case "date":
      default:
        cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
        break;
    }
    return desc ? -cmp : cmp;
  });

  return sorted;
}
