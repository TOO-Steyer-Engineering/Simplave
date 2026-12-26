export type SiteLogsOverviewUrlParams = {
  filter?: string;
  sort?: string;
  order?: string;
  quality?: string;
  plan?: string;
  last_to?: string;
  entries_min?: string;
  filter_project_name?: string;
};

export const SITE_LOGS_OVERVIEW_PATH = "/dashboard/projects/site-logs";

export const SITE_LOGS_OVERVIEW_DEFAULT_PARAMS: Required<
  Pick<SiteLogsOverviewUrlParams, "filter" | "sort" | "order">
> = {
  filter: "active",
  sort: "name",
  order: "asc",
};

export function siteLogsOverviewFiltersActive(params: {
  filter: string;
  sort: string;
  order: string;
  quality: string;
  plan: string;
  last_to: string;
  entries_min: string;
  filter_project_name: string;
}): boolean {
  return (
    params.filter !== SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.filter ||
    params.sort !== SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort ||
    params.order !== SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order ||
    params.quality !== "" ||
    params.plan !== "" ||
    params.last_to !== "" ||
    params.entries_min.trim() !== "" ||
    params.filter_project_name !== ""
  );
}

export function siteLogsOverviewUrl(
  params: SiteLogsOverviewUrlParams = {},
  basePath: string = SITE_LOGS_OVERVIEW_PATH,
): string {
  const sp = new URLSearchParams();
  const filter = params.filter ?? SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.filter;
  if (filter !== SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.filter) sp.set("filter", filter);
  const sort = params.sort ?? SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort;
  if (sort !== SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort) sp.set("sort", sort);
  const order = params.order ?? SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order;
  if (order !== SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order) sp.set("order", order);
  if (params.quality) sp.set("quality", params.quality);
  if (params.plan) sp.set("plan", params.plan);
  if (params.last_to) sp.set("last_to", params.last_to);
  if (params.entries_min) sp.set("entries_min", params.entries_min);
  if (params.filter_project_name) sp.set("filter_project_name", params.filter_project_name);
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
