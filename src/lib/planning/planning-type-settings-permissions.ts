/**
 * PLCA1-P1: Who may edit tenant planning type defaults (default_hours).
 * Uses existing DB roles only: admin, office (same privilege band as calendar-wide admin/office).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

type UserRoleJoinRow = { roles: { name: string } | { name: string }[] | null };

function isNonEmptyString(x: unknown): x is string {
  return typeof x === "string" && x.length > 0;
}

function extractRoleNames(rows: UserRoleJoinRow[] | null | undefined): string[] {
  const out: string[] = [];
  for (const r of rows ?? []) {
    const v = r.roles;
    if (Array.isArray(v)) {
      for (const x of v) {
        if (x?.name) out.push(String(x.name));
      }
      continue;
    }
    if (v?.name) out.push(String(v.name));
  }
  return out.filter(isNonEmptyString);
}

function hasAnyRole(roleNames: string[], wanted: string[]): boolean {
  const set = new Set(roleNames.map((r) => r.toLowerCase()));
  return wanted.some((w) => set.has(w.toLowerCase()));
}

export async function canEditPlanningTypeDefaultHours(supabase: SupabaseClient): Promise<boolean> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) return false;
  const { data: roleRowsRaw, error: roleErr } = await supabase
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", user.id);
  if (roleErr) return false;
  const roleNames = extractRoleNames((roleRowsRaw ?? []) as UserRoleJoinRow[]);
  return hasAnyRole(roleNames, ["admin", "office"]);
}

export async function assertCanEditPlanningTypeDefaultHours(supabase: SupabaseClient): Promise<void> {
  if (!(await canEditPlanningTypeDefaultHours(supabase))) {
    throw new Error("Forbidden: planning type defaults require admin or office role.");
  }
}
