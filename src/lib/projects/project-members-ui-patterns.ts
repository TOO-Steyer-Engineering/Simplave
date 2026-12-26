export const PROJECT_MEMBER_ROLE_VALUES = [
  "worker",
  "project_lead",
  "site_manager",
  "tpl",
  "pl",
  "bl",
  "external",
  "Admin",
  "Office",
] as const;

export type ProjectMemberRole = (typeof PROJECT_MEMBER_ROLE_VALUES)[number];

export const PROJECT_MEMBERS_BROWSE_COL_WIDTHS = {
  project: 220,
  employee: 200,
  employeeNumber: 120,
  role: 200,
  vendor: 200,
  note: 240,
  updatedAt: 140,
  actions: 100,
} as const;

export const PROJECT_MEMBERS_BROWSE_COL_MIN_WIDTHS = {
  project: 140,
  employee: 120,
  employeeNumber: 80,
  role: 140,
  vendor: 120,
  note: 120,
  updatedAt: 100,
  actions: 80,
} as const;

export type ProjectMembersBrowseColumnId = keyof typeof PROJECT_MEMBERS_BROWSE_COL_WIDTHS;

export function memberRoleI18nKey(role: string): string {
  if (role === "Admin") return "admin";
  if (role === "Office") return "office";
  if (role === "external") return "external_personnel";
  return role;
}
