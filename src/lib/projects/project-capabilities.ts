/**
 * Project-level capabilities derived from membership role.
 * Server enforcement uses RPC project_capabilities; this mirrors the mapping for UI hints.
 */

export const PROJECT_CAPABILITY_KEYS = [
  "view_project",
  "sitelog.read",
  "sitelog.write",
  "plan.manage",
  "config.manage",
] as const;

export type ProjectCapability = (typeof PROJECT_CAPABILITY_KEYS)[number];

const LEAD_ROLES = new Set([
  "project_lead",
  "site_manager",
  "pl",
  "bl",
  "tpl",
  "Admin",
  "Office",
]);

const PLAN_MANAGER_ROLES = new Set([
  "project_lead",
  "site_manager",
  "pl",
  "bl",
  "tpl",
  "Admin",
]);

const CONFIG_MANAGER_ROLES = new Set(["project_lead", "pl", "bl", "tpl", "Admin"]);

export function capabilitiesFromMemberRole(memberRole: string | null | undefined): ProjectCapability[] {
  if (!memberRole) return [];
  const caps = new Set<ProjectCapability>(["view_project", "sitelog.read"]);
  if (LEAD_ROLES.has(memberRole)) {
    caps.add("sitelog.write");
  }
  if (PLAN_MANAGER_ROLES.has(memberRole)) {
    caps.add("plan.manage");
  }
  if (CONFIG_MANAGER_ROLES.has(memberRole)) {
    caps.add("config.manage");
  }
  if (memberRole === "worker" || memberRole === "external") {
    return ["view_project", "sitelog.read"];
  }
  return Array.from(caps);
}

export function hasProjectCapability(
  capabilities: readonly string[],
  capability: ProjectCapability
): boolean {
  return capabilities.includes(capability);
}
