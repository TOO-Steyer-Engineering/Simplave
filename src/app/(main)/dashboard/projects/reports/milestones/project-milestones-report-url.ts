export type ProjectMilestonesReportUrlParams = {
  overdue?: string;
  sort?: string;
  order?: string;
  code?: string;
  milestone?: string;
};

export const PROJECT_MILESTONES_REPORT_PATH = "/dashboard/projects/reports/milestones";

export function projectMilestonesReportUrl(
  params: ProjectMilestonesReportUrlParams = {},
  basePath: string = PROJECT_MILESTONES_REPORT_PATH,
): string {
  const sp = new URLSearchParams();
  const sort = params.sort ?? "due";
  const order = params.order ?? "asc";
  if (sort !== "due") sp.set("sort", sort);
  if (order !== "asc") sp.set("order", order);
  if (params.overdue) sp.set("overdue", params.overdue);
  if (params.code) sp.set("code", params.code);
  if (params.milestone) sp.set("milestone", params.milestone);
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
