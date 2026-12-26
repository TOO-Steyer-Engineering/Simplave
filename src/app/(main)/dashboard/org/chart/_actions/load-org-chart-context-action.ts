"use server";

import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import {
  getCurrentUserRoles,
  resolveEffectiveTenantId,
} from "@/lib/server/request-context";
import { loadOrgChartContext } from "../_lib/load-org-chart-context";
import type { OrgChartContext } from "../_lib/org-chart-types";

export type LoadOrgChartContextResult =
  | { ok: true; context: OrgChartContext }
  | { ok: false; error: "auth" | "no_tenant" | "forbidden" };

export async function loadOrgChartContextAction(): Promise<LoadOrgChartContextResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  if (
    !(await hasAnyPermission(supabase, ["projects.read", "projects.write", "projects.manage"]))
  ) {
    return { ok: false, error: "forbidden" };
  }

  const roles = await getCurrentUserRoles();
  const context = await loadOrgChartContext(supabase, tenantId, roles);
  return { ok: true, context };
}
