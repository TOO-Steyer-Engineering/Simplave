import { Routes } from "@/lib/routes";

export const PROJECT_MEMBERS_HUB_BROWSE_KEYS = [
  "project",
  "role",
  "filter_employee",
  "filter_note",
  "sort",
  "order",
] as const;

export function projectMembersHubRedirectHref(
  sp: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  params.set("tab", "members");
  for (const key of PROJECT_MEMBERS_HUB_BROWSE_KEYS) {
    const value = sp[key];
    if (value) params.set(key, value);
  }
  return `${Routes.finance.partners}?${params.toString()}`;
}
