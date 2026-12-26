import type { CrmLeadStatus, CrmOpportunityRow } from "@/lib/crm/types";
import { matchesTextColumnFilter } from "@/lib/ui/text-column-filter-options";

export const CRM_OPPORTUNITIES_DEFAULT_SORT = "name";
export const CRM_OPPORTUNITIES_DEFAULT_ORDER = "asc";

export type CrmOpportunitiesQueryState = {
  sort: string;
  order: string;
  stage: string;
  status: string;
  filter_name: string;
  filter_lead: string;
};

export const CRM_OPPORTUNITIES_DEFAULT_QUERY: CrmOpportunitiesQueryState = {
  sort: CRM_OPPORTUNITIES_DEFAULT_SORT,
  order: CRM_OPPORTUNITIES_DEFAULT_ORDER,
  stage: "",
  status: "",
  filter_name: "",
  filter_lead: "",
};

export const CRM_OPPORTUNITY_STATUS_VALUES: CrmLeadStatus[] = ["open", "won", "lost"];

export function crmOpportunitiesQueryActive(params: Partial<CrmOpportunitiesQueryState>): boolean {
  const stage = params.stage ?? "";
  const status = params.status ?? "";
  const sort = params.sort ?? CRM_OPPORTUNITIES_DEFAULT_SORT;
  const order = params.order ?? CRM_OPPORTUNITIES_DEFAULT_ORDER;
  const filterName = params.filter_name ?? "";
  const filterLead = params.filter_lead ?? "";
  return (
    stage !== "" ||
    status !== "" ||
    filterName !== "" ||
    filterLead !== "" ||
    sort !== CRM_OPPORTUNITIES_DEFAULT_SORT ||
    order !== CRM_OPPORTUNITIES_DEFAULT_ORDER
  );
}

function compareStrings(a: string | null | undefined, b: string | null | undefined): number {
  const left = (a ?? "").toLowerCase();
  const right = (b ?? "").toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function compareNumbers(a: number, b: number): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function filterCrmOpportunityRows(
  rows: CrmOpportunityRow[],
  options: {
    query?: string;
    stage?: string;
    status?: string;
    filter_name?: string;
    filter_lead?: string;
    statusLabels?: Record<string, string>;
  },
): CrmOpportunityRow[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const stageFilter = options.stage?.trim() ?? "";
  const statusFilter = options.status?.trim() ?? "";

  return rows.filter((row) => {
    if (stageFilter && row.stage_id !== stageFilter) return false;
    if (statusFilter && row.status !== statusFilter) return false;
    if (!matchesTextColumnFilter(row.name, options.filter_name)) return false;
    if (!matchesTextColumnFilter(row.lead_company, options.filter_lead)) return false;

    if (!q) return true;

    const statusLabel = options.statusLabels?.[row.status] ?? row.status;

    return [
      row.name,
      row.lead_company,
      row.customer_name,
      row.stage_label,
      statusLabel,
      String(row.probability),
      String(row.value_minor / 100),
    ].some((field) => field?.toLowerCase().includes(q));
  });
}

export function sortCrmOpportunityRows(
  rows: CrmOpportunityRow[],
  sort: string,
  order: string,
): CrmOpportunityRow[] {
  const mul = order === "desc" ? -1 : 1;
  const sorted = [...rows];

  sorted.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case "lead":
        cmp = compareStrings(a.lead_company, b.lead_company);
        break;
      case "stage":
        cmp = compareStrings(a.stage_label, b.stage_label);
        break;
      case "value":
        cmp = compareNumbers(a.value_minor, b.value_minor);
        break;
      case "probability":
        cmp = compareNumbers(a.probability, b.probability);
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
