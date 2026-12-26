import { Routes } from "@/lib/routes";
import { DEFAULT_ADMIN_ZUGRIFF_SECTION } from "@/lib/nav/module-hub-tabs";

export const ACCESS_SETTINGS_PATH = "/settings/access";
export const ACCESS_SETTINGS_ROLES_PATH = "/settings/access/roles";
export const ACCESS_SETTINGS_ASSIGNMENT_PATH = "/settings/access/task-assignment";
export const COMPANY_ACCESS_HUB_PATH = Routes.company.overview;

export type AccessSettingsPanel = "roles" | "assignment";

export function parseAccessSettingsPanel(pathname: string): AccessSettingsPanel | null {
  if (pathname === ACCESS_SETTINGS_ROLES_PATH) return "roles";
  if (pathname === ACCESS_SETTINGS_ASSIGNMENT_PATH) return "assignment";
  return null;
}

export const ACCESS_SETTINGS_TABS = ["account", "access", "tenants", "security", "audit"] as const;
export type AccessSettingsTab = (typeof ACCESS_SETTINGS_TABS)[number];

export type AccessSettingsUrlParams = {
  userId: string;
  tab: AccessSettingsTab;
  q: string;
  status: "" | "active" | "suspended";
  role: string;
};

export const ACCESS_SETTINGS_DEFAULT_PARAMS: AccessSettingsUrlParams = {
  userId: "",
  tab: "account",
  q: "",
  status: "",
  role: "",
};

export function isCompanyAccessHubPath(pathname: string): boolean {
  return pathname === COMPANY_ACCESS_HUB_PATH;
}

function readParam(
  input: URLSearchParams | Record<string, string | undefined>,
  key: string,
): string {
  if (input instanceof URLSearchParams) return input.get(key) ?? "";
  return input[key] ?? "";
}

function resolveAccessDetailTab(
  input: URLSearchParams | Record<string, string | undefined>,
  pathname?: string,
): AccessSettingsTab {
  const detailTab = readParam(input, "detailTab");
  const tabRaw = readParam(input, "tab");
  const fromHub =
    (pathname && isCompanyAccessHubPath(pathname)) || detailTab.length > 0;
  const candidate = fromHub ? detailTab : tabRaw;
  return ACCESS_SETTINGS_TABS.includes(candidate as AccessSettingsTab)
    ? (candidate as AccessSettingsTab)
    : "account";
}

export function parseAccessSettingsParams(
  input: URLSearchParams | Record<string, string | undefined>,
  pathname?: string,
): AccessSettingsUrlParams {
  const status = readParam(input, "status");
  return {
    userId: readParam(input, "userId"),
    tab: resolveAccessDetailTab(input, pathname),
    q: readParam(input, "q"),
    status: status === "active" || status === "suspended" ? status : "",
    role: readParam(input, "role"),
  };
}

export function mergeAccessSettingsParams(
  current: AccessSettingsUrlParams,
  patch: Partial<AccessSettingsUrlParams>,
): AccessSettingsUrlParams {
  return { ...current, ...patch };
}

export function accessSettingsUrl(params: Partial<AccessSettingsUrlParams> = {}): string {
  const value = { ...ACCESS_SETTINGS_DEFAULT_PARAMS, ...params };
  const sp = new URLSearchParams();
  if (value.userId) sp.set("userId", value.userId);
  if (value.tab !== "account") sp.set("tab", value.tab);
  if (value.q) sp.set("q", value.q);
  if (value.status) sp.set("status", value.status);
  if (value.role) sp.set("role", value.role);
  const query = sp.toString();
  return query ? `${ACCESS_SETTINGS_PATH}?${query}` : ACCESS_SETTINGS_PATH;
}

/** Behält Admin-L3 (`tab=zugriff`) auf `/company/overview`; sonst Legacy-Pfad. */
export function accessHubUrl(
  params: Partial<AccessSettingsUrlParams> = {},
  pathname?: string,
  hubSection: string = DEFAULT_ADMIN_ZUGRIFF_SECTION,
): string {
  if (pathname && isCompanyAccessHubPath(pathname)) {
    const value = { ...ACCESS_SETTINGS_DEFAULT_PARAMS, ...params };
    const sp = new URLSearchParams();
    sp.set("tab", "zugriff");
    if (hubSection !== DEFAULT_ADMIN_ZUGRIFF_SECTION) {
      sp.set("section", hubSection);
    } else {
      sp.set("section", "users");
    }
    if (value.userId) sp.set("userId", value.userId);
    if (value.tab !== "account") sp.set("detailTab", value.tab);
    if (value.q) sp.set("q", value.q);
    if (value.status) sp.set("status", value.status);
    if (value.role) sp.set("role", value.role);
    return `${COMPANY_ACCESS_HUB_PATH}?${sp.toString()}`;
  }
  return accessSettingsUrl(params);
}
