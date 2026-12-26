import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";

export const FINANCE_PARTY_LIST_DEFAULT_SORT = "name";
export const FINANCE_PARTY_LIST_DEFAULT_ORDER = "asc";

export const FINANCE_PARTY_STATUS_VALUES = ["active", "inactive", "blocked"] as const;

export type FinancePartyListQueryState = {
  sort: string;
  order: string;
  status: string;
  filter_name: string;
  filter_vatId: string;
  filter_primaryContact: string;
};

export const FINANCE_PARTY_LIST_DEFAULT_QUERY: FinancePartyListQueryState = {
  sort: FINANCE_PARTY_LIST_DEFAULT_SORT,
  order: FINANCE_PARTY_LIST_DEFAULT_ORDER,
  status: "",
  filter_name: "",
  filter_vatId: "",
  filter_primaryContact: "",
};

export type FinancePartyListRowBase = {
  id: string;
  name: string;
  vat_id: string | null;
  status: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  primary_contact_name: string | null;
  primary_contact_role: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
};

export function financePartyListQueryActive(params: Partial<FinancePartyListQueryState>): boolean {
  const status = params.status ?? "";
  const filterName = params.filter_name ?? "";
  const filterVatId = params.filter_vatId ?? "";
  const filterPrimaryContact = params.filter_primaryContact ?? "";
  const sort = params.sort ?? FINANCE_PARTY_LIST_DEFAULT_SORT;
  const order = params.order ?? FINANCE_PARTY_LIST_DEFAULT_ORDER;
  return (
    status !== "" ||
    filterName !== "" ||
    filterVatId !== "" ||
    filterPrimaryContact !== "" ||
    sort !== FINANCE_PARTY_LIST_DEFAULT_SORT ||
    order !== FINANCE_PARTY_LIST_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function filterFinancePartyListRows<T extends FinancePartyListRowBase>(
  rows: T[],
  partyNumber: (row: T) => string | null,
  options: {
    query?: string;
    status?: string;
    filter_name?: string;
    filter_vatId?: string;
    filter_primaryContact?: string;
    statusLabels?: Record<string, string>;
  },
): T[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const statusFilter = options.status?.trim() ?? "";

  return rows.filter((row) => {
    if (statusFilter && row.status !== statusFilter) return false;
    if (!matchesTextColumnFilter(row.name, options.filter_name)) return false;
    if (!matchesTextColumnFilter(row.vat_id, options.filter_vatId)) return false;
    if (!matchesTextColumnFilter(row.primary_contact_name, options.filter_primaryContact)) {
      return false;
    }

    if (!q) return true;

    const statusLabel = options.statusLabels?.[row.status] ?? row.status;

    return [
      partyNumber(row),
      row.id,
      row.name,
      row.vat_id,
      row.email,
      row.phone,
      row.website,
      row.primary_contact_name,
      row.primary_contact_role,
      row.primary_contact_email,
      row.primary_contact_phone,
      statusLabel,
    ].some((field) => field?.toLowerCase().includes(q));
  });
}

export function sortFinancePartyListRows<T extends FinancePartyListRowBase>(
  rows: T[],
  partyNumber: (row: T) => string | null,
  sort: string,
  order: string,
): T[] {
  const mul = order === "desc" ? -1 : 1;
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "id":
        cmp = compareStrings(partyNumber(a) ?? a.id, partyNumber(b) ?? b.id);
        break;
      case "vatId":
        cmp = compareStrings(a.vat_id, b.vat_id);
        break;
      case "primaryContact":
        cmp = compareStrings(a.primary_contact_name, b.primary_contact_name);
        break;
      case "status":
        cmp = compareStrings(a.status, b.status);
        break;
      case "name":
      default:
        cmp = compareStrings(a.name, b.name);
        break;
    }
    return cmp * mul;
  });

  return sorted;
}
