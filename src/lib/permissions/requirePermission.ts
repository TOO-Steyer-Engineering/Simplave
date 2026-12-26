/**
 * P8: Reusable server-side guard for module permissions (HR/Finance/Projects).
 * Uses public.has_permission via RPC.
 */

import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/database/server";
import {
  PERMISSION_KEYS,
  hasAnyPermission,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions/permission-checks";
import { hasPlusAdmin } from "@/lib/plus/adminGate";

export {
  PERMISSION_KEYS,
  hasAnyPermission,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions/permission-checks";

/**
 * Generic permission guard: redirects if user lacks the given permission.
 */
export async function requirePermission(
  supabase: SupabaseClient,
  key: PermissionKey,
  redirectTo: string = "/dashboard"
): Promise<void> {
  if (!(await hasPermission(supabase, key))) {
    redirect(redirectTo);
  }
}

/**
 * For API routes: returns a 403 Response if user lacks any of the permissions.
 * Caller should return the result if truthy.
 */
export async function requireAnyPermissionOr403(
  supabase: SupabaseClient,
  keys: PermissionKey[]
): Promise<Response | null> {
  if (await hasAnyPermission(supabase, keys)) return null;
  return new Response("Forbidden", { status: 403 });
}

export async function requireFinanceRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]))) {
    redirect(to);
  }
}

export async function requireFinanceWrite(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    redirect(to);
  }
}

export async function requireFinanceManage(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, "finance.manage"))) {
    redirect(to);
  }
}

export async function requireHrRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["hr.read", "hr.write", "hr.manage"]))) {
    redirect(to);
  }
}

export async function requireHrWrite(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["hr.write", "hr.manage"]))) {
    redirect(to);
  }
}

export async function requireNotificationsWrite(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTIFICATIONS_WRITE))) {
    redirect(to);
  }
}

export async function requireInventoryRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["inventory.read", "inventory.write", "inventory.manage"]))) {
    redirect(to);
  }
}

export async function requireInventoryWrite(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["inventory.write", "inventory.manage"]))) {
    redirect(to);
  }
}

export async function requireInventoryManage(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, "inventory.manage"))) {
    redirect(to);
  }
}

export async function requireCrmRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["crm.read", "crm.write", "crm.manage"]))) {
    redirect(to);
  }
}

export async function requireCrmWrite(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["crm.write", "crm.manage"]))) {
    redirect(to);
  }
}

export async function requireProjectsRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["projects.read", "projects.write", "projects.manage"]))) {
    redirect(to);
  }
}

export async function requireDocumentsPlatformRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (
    !(await hasAnyPermission(supabase, [
      PERMISSION_KEYS.DOCUMENTS_PLATFORM_READ,
      PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE,
    ]))
  ) {
    redirect(to);
  }
}

export async function requireDocumentsPlatformManage(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    redirect(to);
  }
}

export async function requireProjectsWrite(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasAnyPermission(supabase, ["projects.write", "projects.manage"]))) {
    redirect(to);
  }
}

/** Projects module number sequences and similar admin: requires projects.manage. */
export async function requireProjectsManage(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, "projects.manage"))) {
    redirect(to);
  }
}

export async function requireMailRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  const allowed =
    (await hasAnyPermission(supabase, ["mail.read", "mail.write", "mail.manage"])) ||
    (await hasPlusAdmin().catch(() => false));
  if (!allowed) {
    redirect(to);
  }
}

export async function requireMailWrite(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  const allowed =
    (await hasAnyPermission(supabase, ["mail.write", "mail.manage"])) ||
    (await hasPlusAdmin().catch(() => false));
  if (!allowed) {
    redirect(to);
  }
}

export async function requireMailManage(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  const allowed =
    (await hasPermission(supabase, "mail.manage")) || (await hasPlusAdmin().catch(() => false));
  if (!allowed) {
    redirect(to);
  }
}

export async function requireCalendarRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  const allowed = await hasAnyPermission(supabase, [
    "calendar.read",
    "calendar.write",
    "mail.manage",
  ]);
  if (!allowed) {
    redirect(to);
  }
}

export async function requireSiteLogRead(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  const allowed = await hasAnyPermission(supabase, [
    "projects.read",
    "projects.write",
    "projects.manage",
    "projects.sitelog.read",
    "projects.sitelog.write",
    "projects.sitelog.manage",
  ]);
  if (!allowed) {
    redirect(to);
  }
}

/** Finance number sequences: same gate as RLS (admin/gf/office/finance tenant role). */
export async function requireFinanceRoleForSequences(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  const { data, error } = await supabase.rpc("has_finance_role");
  if (!error && data === true) return;
  redirect(to);
}

/** HR number sequences: matches public.hr_core_can_manage() (permission or tenant HR roles). */
export async function requireHrCoreManage(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  const { data, error } = await supabase.rpc("hr_core_can_manage");
  if (!error && data === true) return;
  redirect(to);
}

/**
 * Project access: user has projects permission OR is a project member.
 */
export async function requireProjectAccess(
  supabase: SupabaseClient,
  projectId: string,
  redirectTo: string = "/dashboard"
): Promise<void> {
  if (await hasAnyPermission(supabase, ["projects.read", "projects.write", "projects.manage"])) {
    return;
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect(redirectTo);
  }
  const { data: emp } = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!emp?.id) {
    redirect(redirectTo);
  }
  const { data: member } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", projectId)
    .eq("employee_id", emp.id)
    .limit(1)
    .maybeSingle();
  if (!member) {
    redirect(redirectTo);
  }
}

/**
 * KI-Assistent guard: redirects if user lacks ai.assist permission.
 */
export async function requireAiAssist(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    redirect(to);
  }
}

/**
 * Legal admin guard: redirects if user lacks legal.admin permission.
 */
export async function requireLegalAdmin(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, PERMISSION_KEYS.LEGAL_ADMIN))) {
    redirect(to);
  }
}

export async function requireRolesManage(
  supabaseOrRedirect?: SupabaseClient | string,
  redirectTo?: string
): Promise<void> {
  const supabase =
    supabaseOrRedirect && typeof supabaseOrRedirect !== "string"
      ? supabaseOrRedirect
      : await createClient();
  const to = typeof supabaseOrRedirect === "string" ? supabaseOrRedirect : redirectTo ?? "/dashboard";
  if (!(await hasPermission(supabase, "roles.manage"))) {
    redirect(to);
  }
}

/**
 * Project capability guard via RPC project_capabilities.
 */
export async function requireProjectCapability(
  supabase: SupabaseClient,
  projectId: string,
  capability: string,
  redirectTo: string = "/dashboard"
): Promise<void> {
  const { data, error } = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: capability,
  });
  if (!error && data === true) return;
  redirect(redirectTo);
}
