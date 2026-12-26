import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";

export type ContactBookRow = {
  id: string;
  contactNumber: string | null;
  partyType: "customer" | "vendor" | "free";
  partyId: string | null;
  partyName: string | null;
  organization: string | null;
  notes: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  role: string | null;
  isPrimary: boolean;
};

export const FINANCE_CONTACTS_DEFAULT_SORT = "name";
export const FINANCE_CONTACTS_DEFAULT_ORDER = "asc";

export type FinanceContactsQueryState = {
  sort: string;
  order: string;
  partyType: string;
  filter_name: string;
  filter_linkedCompany: string;
};

export const FINANCE_CONTACTS_DEFAULT_QUERY: FinanceContactsQueryState = {
  sort: FINANCE_CONTACTS_DEFAULT_SORT,
  order: FINANCE_CONTACTS_DEFAULT_ORDER,
  partyType: "",
  filter_name: "",
  filter_linkedCompany: "",
};

export const FINANCE_CONTACT_PARTY_TYPE_VALUES = ["customer", "vendor", "free"] as const;

export function financeContactsQueryActive(params: Partial<FinanceContactsQueryState>): boolean {
  const partyType = params.partyType ?? "";
  const filterName = params.filter_name ?? "";
  const filterLinkedCompany = params.filter_linkedCompany ?? "";
  const sort = params.sort ?? FINANCE_CONTACTS_DEFAULT_SORT;
  const order = params.order ?? FINANCE_CONTACTS_DEFAULT_ORDER;
  return (
    partyType !== "" ||
    filterName !== "" ||
    filterLinkedCompany !== "" ||
    sort !== FINANCE_CONTACTS_DEFAULT_SORT ||
    order !== FINANCE_CONTACTS_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function companyCellLabel(row: ContactBookRow): string {
  if (row.partyType === "free") return row.organization?.trim() || "—";
  return row.partyName ?? "—";
}

export function filterFinanceContactRows(
  rows: ContactBookRow[],
  options: {
    query?: string;
    partyType?: string;
    filter_name?: string;
    filter_linkedCompany?: string;
    partyTypeLabels?: Record<string, string>;
  },
): ContactBookRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const partyTypeFilter = options.partyType?.trim() ?? "";

  return rows.filter((row) => {
    if (partyTypeFilter && row.partyType !== partyTypeFilter) return false;
    if (!matchesTextColumnFilter(row.name, options.filter_name)) return false;
    if (!matchesTextColumnFilter(companyCellLabel(row), options.filter_linkedCompany)) {
      return false;
    }

    if (!q) return true;

    const company = companyCellLabel(row).toLowerCase();
    const partyLabel = options.partyTypeLabels?.[row.partyType] ?? row.partyType;

    return (
      row.name.toLowerCase().includes(q) ||
      (row.contactNumber?.toLowerCase().includes(q) ?? false) ||
      (row.email?.toLowerCase().includes(q) ?? false) ||
      (row.phone?.toLowerCase().includes(q) ?? false) ||
      (row.website?.toLowerCase().includes(q) ?? false) ||
      company.includes(q) ||
      (row.role?.toLowerCase().includes(q) ?? false) ||
      (row.notes?.toLowerCase().includes(q) ?? false) ||
      partyLabel.toLowerCase().includes(q)
    );
  });
}

export function sortFinanceContactRows(
  rows: ContactBookRow[],
  sort: string,
  order: string,
): ContactBookRow[] {
  const mul = order === "desc" ? -1 : 1;
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "id":
        cmp = compareStrings(a.contactNumber ?? a.id, b.contactNumber ?? b.id);
        break;
      case "partyType":
        cmp = compareStrings(a.partyType, b.partyType);
        break;
      case "role":
        cmp = compareStrings(a.role, b.role);
        break;
      case "linkedCompany":
        cmp = compareStrings(companyCellLabel(a), companyCellLabel(b));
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
