export type ProjectStatusReportUrlParams = {
  filter?: string;
  status?: string;
  sort?: string;
  order?: string;
  code?: string;
  filter_name?: string;
  date_to?: string;
  last_status?: string;
};

export const PROJECT_STATUS_REPORT_DEFAULT_SORT = "name";
export const PROJECT_STATUS_REPORT_DEFAULT_ORDER = "asc";

export const PROJECT_STATUS_REPORT_PATH = "/dashboard/projects/reports/status";

export function projectStatusReportUrl(
  params: ProjectStatusReportUrlParams = {},
  basePath: string = PROJECT_STATUS_REPORT_PATH,
): string {
  const sp = new URLSearchParams();
  const filter = params.filter ?? "active";
  if (filter !== "active") sp.set("filter", filter);
  const sort = params.sort ?? PROJECT_STATUS_REPORT_DEFAULT_SORT;
  const order = params.order ?? PROJECT_STATUS_REPORT_DEFAULT_ORDER;
  if (sort !== PROJECT_STATUS_REPORT_DEFAULT_SORT) sp.set("sort", sort);
  if (order !== PROJECT_STATUS_REPORT_DEFAULT_ORDER) sp.set("order", order);
  if (params.status) sp.set("status", params.status);
  if (params.code) sp.set("code", params.code);
  if (params.filter_name) sp.set("filter_name", params.filter_name);
  if (params.date_to) sp.set("date_to", params.date_to);
  if (params.last_status) sp.set("last_status", params.last_status);
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
