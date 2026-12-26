import { Routes } from "@/lib/routes";
import {
  DEFAULT_EMPLOYEE_DETAIL_TAB,
  isEmployeeDetailTab,
  type EmployeeDetailTab,
} from "@/lib/hr/employee-detail-tabs";

export type EmployeesHubUrlParams = {
  dept?: string;
  mgr?: string;
  job?: string;
  loc?: string;
  status?: string;
  employee?: string;
  /** Detail-Tab im Mitarbeiter-Panel (core, org, …). */
  tab?: EmployeeDetailTab | string;
  ok?: string;
  error?: string;
};

export const EMPLOYEES_HUB_PATH = Routes.hr.employees;

export const PERSONAL_EMPLOYEES_HUB_PATH = Routes.hr.root;

export type EmployeesHubParsedParams = {
  dept: string;
  mgr: string;
  job: string;
  loc: string;
  status: string;
  employee: string;
  tab: EmployeeDetailTab;
  ok: string;
  error: string;
};

export const EMPLOYEES_HUB_DEFAULT_PARAMS: EmployeesHubParsedParams = {
  dept: "",
  mgr: "",
  job: "",
  loc: "",
  status: "",
  employee: "",
  tab: DEFAULT_EMPLOYEE_DETAIL_TAB,
  ok: "",
  error: "",
};

function readParam(
  input: URLSearchParams | Record<string, string | undefined>,
  key: string,
): string {
  if (input instanceof URLSearchParams) return input.get(key) ?? "";
  return input[key] ?? "";
}

/** Personal-Hub `/dashboard/hr?tab=employees` — L3-Tabs bleiben im Shell-Subheader. */
export function isPersonalEmployeesHubPath(pathname: string): boolean {
  return pathname === PERSONAL_EMPLOYEES_HUB_PATH;
}

function resolveEmployeeDetailTab(
  input: URLSearchParams | Record<string, string | undefined>,
  personalHub: boolean,
): EmployeeDetailTab {
  const detailTabRaw = readParam(input, "detailTab");
  const tabRaw = readParam(input, "tab");
  if (personalHub || detailTabRaw) {
    return isEmployeeDetailTab(detailTabRaw) ? detailTabRaw : DEFAULT_EMPLOYEE_DETAIL_TAB;
  }
  return isEmployeeDetailTab(tabRaw) ? tabRaw : DEFAULT_EMPLOYEE_DETAIL_TAB;
}

export function parseEmployeesHubParams(
  input: URLSearchParams | Record<string, string | undefined>,
  pathname?: string,
): EmployeesHubParsedParams {
  const personalHub = pathname ? isPersonalEmployeesHubPath(pathname) : Boolean(readParam(input, "detailTab"));
  return {
    dept: readParam(input, "dept"),
    mgr: readParam(input, "mgr"),
    job: readParam(input, "job"),
    loc: readParam(input, "loc"),
    status: readParam(input, "status"),
    employee: readParam(input, "employee"),
    tab: resolveEmployeeDetailTab(input, personalHub),
    ok: readParam(input, "ok"),
    error: readParam(input, "error"),
  };
}

export function employeesHubFiltersActive(params: {
  dept: string;
  mgr: string;
  job: string;
  loc: string;
  status: string;
}): boolean {
  return (
    params.dept !== "" ||
    params.mgr !== "" ||
    params.job !== "" ||
    params.loc !== "" ||
    params.status !== ""
  );
}

export function mergeEmployeesHubParams(
  current: EmployeesHubParsedParams,
  patch: Partial<EmployeesHubUrlParams>,
): EmployeesHubParsedParams {
  const nextTab = patch.tab;
  return {
    ...current,
    ...patch,
    tab:
      nextTab === undefined
        ? current.tab
        : isEmployeeDetailTab(nextTab)
          ? nextTab
          : DEFAULT_EMPLOYEE_DETAIL_TAB,
  };
}

export function employeesHubUrl(
  params: Partial<EmployeesHubUrlParams> = {},
  pathname?: string,
): string {
  const personalHub = pathname ? isPersonalEmployeesHubPath(pathname) : false;
  const base = personalHub ? PERSONAL_EMPLOYEES_HUB_PATH : EMPLOYEES_HUB_PATH;
  const value = mergeEmployeesHubParams(EMPLOYEES_HUB_DEFAULT_PARAMS, params);
  const sp = new URLSearchParams();
  if (personalHub) sp.set("tab", "employees");
  if (value.dept) sp.set("dept", value.dept);
  if (value.mgr) sp.set("mgr", value.mgr);
  if (value.job) sp.set("job", value.job);
  if (value.loc) sp.set("loc", value.loc);
  if (value.status) sp.set("status", value.status);
  if (value.employee) sp.set("employee", value.employee);
  if (personalHub) {
    if (value.tab !== DEFAULT_EMPLOYEE_DETAIL_TAB) sp.set("detailTab", value.tab);
  } else if (value.tab !== DEFAULT_EMPLOYEE_DETAIL_TAB) {
    sp.set("tab", value.tab);
  }
  if (value.ok) sp.set("ok", value.ok);
  if (value.error) sp.set("error", value.error);
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

/** @deprecated Alias — nutze employeesHubUrl */
export const employeesListUrl = employeesHubUrl;

/** @deprecated Alias */
export const EMPLOYEES_LIST_PATH = EMPLOYEES_HUB_PATH;

/** @deprecated Alias */
export const employeesListFiltersActive = employeesHubFiltersActive;

export type EmployeesListUrlParams = EmployeesHubUrlParams;
