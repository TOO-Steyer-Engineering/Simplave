export type ProjectsListUrlParams = {
  filter?: string;
  status?: string;
  sort?: string;
  order?: string;
  date_from?: string;
  date_to?: string;
  filter_code?: string;
  filter_name?: string;
};

export const PROJECTS_LIST_PATH = "/dashboard/projects/list";

export const PROJECT_STATUS_REPORT_PATH = "/dashboard/projects/reports/status";

export const PROJECTS_LIST_DEFAULT_PARAMS: ProjectsListUrlParams = {
  filter: "active",
  sort: "name",
  order: "asc",
  status: "",
  date_from: "",
  date_to: "",
  filter_code: "",
  filter_name: "",
};

export function projectsListFiltersActive(params: ProjectsListUrlParams): boolean {
  const status = params.status ?? "";
  const dateFrom = params.date_from ?? "";
  const dateTo = params.date_to ?? "";
  const sort = params.sort ?? "name";
  const order = params.order ?? "asc";
  const filterCode = params.filter_code ?? "";
  const filterName = params.filter_name ?? "";
  return (
    status !== "" ||
    dateFrom !== "" ||
    dateTo !== "" ||
    filterCode !== "" ||
    filterName !== "" ||
    sort !== "name" ||
    order !== "asc"
  );
}

export function parseProjectsListParams(
  searchParams: URLSearchParams | Record<string, string | undefined>,
): ProjectsListUrlParams {
  const get = (key: string): string | undefined => {
    if (searchParams instanceof URLSearchParams) {
      return searchParams.get(key) ?? undefined;
    }
    return searchParams[key];
  };

  return {
    filter: get("filter") ?? "active",
    sort: get("sort") ?? "name",
    order: get("order") ?? "asc",
    status: get("status") ?? "",
    date_from: get("date_from") ?? "",
    date_to: get("date_to") ?? "",
    filter_code: get("filter_code") ?? "",
    filter_name: get("filter_name") ?? "",
  };
}

export function mergeProjectsListParams(
  current: ProjectsListUrlParams,
  patch: Partial<ProjectsListUrlParams>,
): ProjectsListUrlParams {
  return {
    filter: patch.filter !== undefined ? patch.filter : current.filter ?? "active",
    sort: patch.sort !== undefined ? patch.sort : current.sort ?? "name",
    order: patch.order !== undefined ? patch.order : current.order ?? "asc",
    status: patch.status !== undefined ? patch.status : current.status ?? "",
    date_from: patch.date_from !== undefined ? patch.date_from : current.date_from ?? "",
    date_to: patch.date_to !== undefined ? patch.date_to : current.date_to ?? "",
    filter_code: patch.filter_code !== undefined ? patch.filter_code : current.filter_code ?? "",
    filter_name: patch.filter_name !== undefined ? patch.filter_name : current.filter_name ?? "",
  };
}

export function projectsListUrl(
  params: ProjectsListUrlParams = {},
  basePath: string = PROJECTS_LIST_PATH,
): string {
  const sp = new URLSearchParams();
  const filter = params.filter ?? "active";
  if (filter !== "active") sp.set("filter", filter);
  const sort = params.sort ?? "name";
  if (sort !== "name") sp.set("sort", sort);
  const order = params.order ?? "asc";
  if (order !== "asc") sp.set("order", order);
  if (params.status) sp.set("status", params.status);
  if (params.date_from) sp.set("date_from", params.date_from);
  if (params.date_to) sp.set("date_to", params.date_to);
  if (params.filter_code) sp.set("filter_code", params.filter_code);
  if (params.filter_name) sp.set("filter_name", params.filter_name);
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
