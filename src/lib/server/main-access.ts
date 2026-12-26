/**
 * Gebündelter Access-/Capability-Resolver für (main)/layout.
 * Ersetzt parallele hasAnyPermission/hasAddonAccess-Aufrufe durch einen Resolver.
 *
 * Sidebar-Module (HR / Projekte / Finanzen): Zuerst `has_permission` (role_permissions).
 * Fallback über **Tenant-Rollennamen** (wie `has_plus_admin`), falls Migrationen/Backfills
 * für einen Tenant noch nicht alle Keys verknüpft haben oder RPC false liefert.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { hasAddonAccess } from "@/lib/plus/requireAddonAccess";

export type MainAccessContext = {
  canHr: boolean;
  canProjects: boolean;
  canFinance: boolean;
  canInventory: boolean;
  canCrm: boolean;
  canMail: boolean;
  canSiteLog: boolean;
  canCalendar: boolean;
  /** Tenant-Admin (RPC has_plus_admin) – für Layout/Planung wenn Rollenliste unzuverlässig ist */
  isPlusAdmin: boolean;
  hrPlusEnabled: boolean;
  financePlusEnabled: boolean;
  selfHostedEnabled: boolean;
};

/** Normalisiert Rollennamen aus public.roles (z. B. "Admin", "IT/Admin"). */
export function normalizeTenantRoleName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Prüft, ob eine der Tenant-Rollen (Groß/Kleinschreibung egal) in der erlaubten Liste vorkommt.
 * Berücksichtigt Varianten wie `it_admin` vs. `IT/Admin` → `it/admin`.
 */
export function hasAnyNormalizedRole(
  roleNames: string[],
  allowedLower: readonly string[]
): boolean {
  const normalized = roleNames.map(normalizeTenantRoleName).filter(Boolean);
  const set = new Set(normalized);
  for (const a of allowedLower) {
    const key = normalizeTenantRoleName(a);
    if (set.has(key)) return true;
  }
  const flatKey = (s: string) =>
    s.replace(/\s/g, "").replaceAll("/", "").replaceAll("_", "");
  const flatRoles = normalized.map(flatKey);
  const flatAllowed = allowedLower.map((s) => flatKey(normalizeTenantRoleName(s)));
  for (const f of flatRoles) {
    if (flatAllowed.includes(f)) return true;
  }
  return false;
}

/** Rollen, die die HR-Sidebar sehen dürfen (analog häufigen RLS-Fallbacks). */
const ROLES_HR_NAV = [
  "admin",
  "gf",
  "it_admin",
  "it/admin",
  "office",
  "hr",
] as const;

/** Rollen, die die Projekte-Sidebar sehen dürfen. */
const ROLES_PROJECTS_NAV = [
  "admin",
  "gf",
  "it_admin",
  "it/admin",
  "office",
  "hr",
  "project_lead",
  "site_manager",
  "finance",
] as const;

/** Rollen, die die CRM-&-Sales-Sidebar sehen dürfen. */
export const ROLES_CRM_NAV = [
  "admin",
  "gf",
  "it_admin",
  "it/admin",
  "office",
  "finance",
  "project_lead",
  "site_manager",
  "sales",
  "vertrieb",
] as const;

/** Rollen, die die Lager-/Inventar-Sidebar sehen dürfen. */
export const ROLES_INVENTORY_NAV = [
  "admin",
  "gf",
  "it_admin",
  "it/admin",
  "office",
] as const;

/** Rollen, die die Finanzen-Sidebar sehen dürfen. */
const ROLES_FINANCE_NAV = [
  "admin",
  "gf",
  "it_admin",
  "it/admin",
  "office",
  "finance",
] as const;

/** Rollen, die Daten-&-Hosting-Einstellungen (Docker, DB, LLM, Systemstatus) sehen dürfen. */
export const ROLES_DATA_HOSTING_NAV = [
  "admin",
  "gf",
  "it_admin",
  "it/admin",
] as const;

export type DatabaseProviderKind = "self_hosted" | "postgres" | "supabase";

/**
 * Sichtbarkeit der Navigation „Daten & Hosting“.
 * In Self-Hosted-Testumgebungen ohne Plus-Addon trotzdem anzeigen, wenn runtime-config
 * provider=self_hosted ist (lokaler Docker-Stack).
 */
export function canSeeDataHostingNav(
  access: Pick<MainAccessContext, "isPlusAdmin" | "selfHostedEnabled">,
  tenantRoleNames: string[],
  databaseProvider: DatabaseProviderKind,
): boolean {
  const roleOk =
    access.isPlusAdmin || hasAnyNormalizedRole(tenantRoleNames, ROLES_DATA_HOSTING_NAV);
  return roleOk && (access.selfHostedEnabled || databaseProvider === "self_hosted");
}

async function rpcHasPlusAdmin(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("has_plus_admin");
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

async function rpcHasModulePermissionDeny(
  supabase: SupabaseClient,
  moduleKey: string
): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("has_module_permission_deny", {
      p_module: moduleKey,
    });
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

/** Permission OR role fallback, unless an explicit deny override exists for the module. */
function moduleVisible(
  permGranted: boolean,
  roleGranted: boolean,
  isPlusAdmin: boolean,
  hasDenyOverride: boolean
): boolean {
  if (isPlusAdmin) return true;
  if (permGranted) return true;
  if (hasDenyOverride) return false;
  return roleGranted;
}

export async function getMainAccessContext(
  supabase: SupabaseClient,
  tenantRoleNames: string[] = []
): Promise<MainAccessContext> {
  const [
    permHr,
    permProjects,
    permFinance,
    permInventory,
    permCrm,
    permMail,
    permSiteLog,
    permCalendar,
    denyHr,
    denyProjects,
    denyFinance,
    denyInventory,
    denyCrm,
    denyMail,
    financePlusEnabled,
    selfHostedEnabled,
    plusAdminRpc,
  ] = await Promise.all([
    hasAnyPermission(supabase, ["hr.read", "hr.write", "hr.manage"]).catch(() => false),
    hasAnyPermission(supabase, ["projects.read", "projects.write", "projects.manage"]).catch(
      () => false
    ),
    hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]).catch(
      () => false
    ),
    hasAnyPermission(supabase, ["inventory.read", "inventory.write", "inventory.manage"]).catch(
      () => false
    ),
    hasAnyPermission(supabase, ["crm.read", "crm.write", "crm.manage"]).catch(() => false),
    hasAnyPermission(supabase, ["mail.read", "mail.write", "mail.manage"]).catch(() => false),
    hasAnyPermission(supabase, [
      "projects.read",
      "projects.write",
      "projects.manage",
      "projects.sitelog.read",
      "projects.sitelog.write",
      "projects.sitelog.manage",
    ]).catch(() => false),
    hasAnyPermission(supabase, ["calendar.read", "calendar.write", "mail.manage"]).catch(
      () => false
    ),
    rpcHasModulePermissionDeny(supabase, "hr"),
    rpcHasModulePermissionDeny(supabase, "projects"),
    rpcHasModulePermissionDeny(supabase, "finance"),
    rpcHasModulePermissionDeny(supabase, "inventory"),
    rpcHasModulePermissionDeny(supabase, "crm"),
    rpcHasModulePermissionDeny(supabase, "mail"),
    hasAddonAccess("finance_plus", supabase),
    hasAddonAccess("self_hosted_enterprise", supabase),
    rpcHasPlusAdmin(supabase),
  ]);

  const roleHr = hasAnyNormalizedRole(tenantRoleNames, ROLES_HR_NAV);
  const roleProjects = hasAnyNormalizedRole(tenantRoleNames, ROLES_PROJECTS_NAV);
  const roleFinance = hasAnyNormalizedRole(tenantRoleNames, ROLES_FINANCE_NAV);
  const roleInventory = hasAnyNormalizedRole(tenantRoleNames, ROLES_INVENTORY_NAV);
  const roleCrm = hasAnyNormalizedRole(tenantRoleNames, ROLES_CRM_NAV);

  /**
   * Tenant-Admin: RPC (DB) plus Rollenliste (App), falls RPC noch alt/fehlt oder Join leer ist.
   */
  const isPlusAdmin =
    plusAdminRpc ||
    hasAnyNormalizedRole(tenantRoleNames, ["admin", "gf", "it_admin", "it/admin"]);

  const canHr = moduleVisible(permHr, roleHr, isPlusAdmin, denyHr);

  return {
    canHr,
    canProjects: moduleVisible(permProjects, roleProjects, isPlusAdmin, denyProjects),
    canFinance: moduleVisible(permFinance, roleFinance, isPlusAdmin, denyFinance),
    canInventory: moduleVisible(permInventory, roleInventory, isPlusAdmin, denyInventory),
    canCrm: moduleVisible(permCrm, roleCrm, isPlusAdmin, denyCrm),
    canMail: moduleVisible(permMail, false, isPlusAdmin, denyMail),
    canSiteLog: moduleVisible(permSiteLog, roleProjects, isPlusAdmin, denyProjects),
    canCalendar: moduleVisible(permCalendar, permMail, isPlusAdmin, denyMail),
    isPlusAdmin,
    /** Former HR+ features — visibility follows HR module access */
    hrPlusEnabled: canHr,
    financePlusEnabled,
    selfHostedEnabled,
  };
}
