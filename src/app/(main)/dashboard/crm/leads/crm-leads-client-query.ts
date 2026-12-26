import type { CrmLeadRow, CrmLeadSource, CrmLeadStatus } from "@/lib/crm/types";
import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";

export const CRM_LEADS_DEFAULT_SORT = "company";
export const CRM_LEADS_DEFAULT_ORDER = "asc";

export type CrmLeadsQueryState = {
  sort: string;
  order: string;
  stage: string;
  source: string;
  status: string;
  filter_id: string;
  filter_company: string;
  filter_contact: string;
};

export const CRM_LEADS_DEFAULT_QUERY: CrmLeadsQueryState = {
  sort: CRM_LEADS_DEFAULT_SORT,
  order: CRM_LEADS_DEFAULT_ORDER,
  stage: "",
  source: "",
  status: "",
  filter_id: "",
  filter_company: "",
  filter_contact: "",
};

export const CRM_LEAD_SOURCE_VALUES: CrmLeadSource[] = [
  "phone",
  "email",
  "website",
  "fair",
  "referral",
  "linkedin",
  "existing_customer",
];

export const CRM_LEAD_STATUS_VALUES: CrmLeadStatus[] = ["open", "won", "lost"];

export function crmLeadsQueryActive(params: Partial<CrmLeadsQueryState>): boolean {
  const stage = params.stage ?? "";
  const source = params.source ?? "";
  const status = params.status ?? "";
  const sort = params.sort ?? CRM_LEADS_DEFAULT_SORT;
  const order = params.order ?? CRM_LEADS_DEFAULT_ORDER;
  const filterId = params.filter_id ?? "";
  const filterCompany = params.filter_company ?? "";
  const filterContact = params.filter_contact ?? "";
  return (
    stage !== "" ||
    source !== "" ||
    status !== "" ||
    filterId !== "" ||
    filterCompany !== "" ||
    filterContact !== "" ||
    sort !== CRM_LEADS_DEFAULT_SORT ||
    order !== CRM_LEADS_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function filterCrmLeadRows(
  rows: CrmLeadRow[],
  options: {
    query?: string;
    stage?: string;
    source?: string;
    status?: string;
    filter_id?: string;
    filter_company?: string;
    filter_contact?: string;
    sourceLabels?: Record<string, string>;
    statusLabels?: Record<string, string>;
  },
): CrmLeadRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const stageFilter = options.stage?.trim() ?? "";
  const sourceFilter = options.source?.trim() ?? "";
  const statusFilter = options.status?.trim() ?? "";

  return rows.filter((row) => {
    if (stageFilter && row.stage_id !== stageFilter) return false;
    if (sourceFilter && row.source !== sourceFilter) return false;
    if (statusFilter && row.status !== statusFilter) return false;
    if (!matchesTextColumnFilter(row.id, options.filter_id)) return false;
    if (!matchesTextColumnFilter(row.company, options.filter_company)) return false;
    if (!matchesTextColumnFilter(row.contact_name, options.filter_contact)) return false;

    if (!q) return true;

    const sourceLabel = options.sourceLabels?.[row.source] ?? row.source;
    const statusLabel = options.statusLabels?.[row.status] ?? row.status;

    return [
      row.id,
      row.company,
      row.contact_name,
      row.email,
      row.phone,
      row.stage_label,
      sourceLabel,
      statusLabel,
      String(row.score),
    ].some((field) => field?.toLowerCase().includes(q));
  });
}

export function sortCrmLeadRows(rows: CrmLeadRow[], sort: string, order: string): CrmLeadRow[] {
  const mul = order === "desc" ? -1 : 1;
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "id":
        cmp = compareStrings(a.id, b.id);
        break;
      case "contact":
        cmp = compareStrings(a.contact_name, b.contact_name);
        break;
      case "stage":
        cmp = compareStrings(a.stage_label, b.stage_label);
        break;
      case "source":
        cmp = compareStrings(a.source, b.source);
        break;
      case "score":
        cmp = a.score - b.score;
        break;
      case "status":
        cmp = compareStrings(a.status, b.status);
        break;
      case "company":
      default:
        cmp = compareStrings(a.company, b.company);
        break;
    }
    return cmp * mul;
  });

  return sorted;
}
