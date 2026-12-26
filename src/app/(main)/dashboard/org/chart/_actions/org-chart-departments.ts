"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

export type OrgDepartmentActionResult =
  | { ok: true; departmentId: string }
  | { ok: false; error: "auth" | "no_tenant" | "forbidden" | "name_required" | "cycle" | "duplicate_name" | "db" };

export type OrgPersonActionResult =
  | { ok: true }
  | { ok: false; error: "auth" | "no_tenant" | "forbidden" | "db" };

async function requireHrManageContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "auth" as const };
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false as const, error: "no_tenant" as const };
  if (!(await hasPermission(supabase, "hr.manage"))) {
    return { ok: false as const, error: "forbidden" as const };
  }
  return { ok: true as const, supabase, tenantId };
}

/**
 * Prüft, ob `departmentId` als Vorfahre von `parentId` auftaucht —
 * dann würde die Zuordnung einen Zyklus erzeugen.
 */
async function wouldCreateCycle(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  departmentId: string,
  parentId: string,
): Promise<boolean> {
  if (parentId === departmentId) return true;
  const { data, error } = await supabase
    .from("departments")
    .select("id, parent_department_id")
    .eq("tenant_id", tenantId);
  if (error) throw new Error(error.message);
  const parentById = new Map(
    (data ?? []).map((d) => [d.id as string, d.parent_department_id as string | null]),
  );
  const visited = new Set<string>();
  let current: string | null = parentId;
  while (current) {
    if (current === departmentId) return true;
    if (visited.has(current)) return false; // bestehender Zyklus in den Daten — nicht unsere neue Kante
    visited.add(current);
    current = parentById.get(current) ?? null;
  }
  return false;
}

function isUniqueViolation(error: { code?: string; message: string }): boolean {
  return error.code === "23505" || error.message.includes("duplicate key");
}

function normalizeCode(code: string | null | undefined): string | null {
  const trimmed = code?.trim() ?? "";
  return trimmed ? trimmed.slice(0, 16) : null;
}

async function moveEmployeeToDepartment(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  employeeId: string,
  departmentId: string,
) {
  await supabase
    .from("hr_core_employees")
    .update({ department_id: departmentId })
    .eq("tenant_id", tenantId)
    .eq("id", employeeId);
}

export async function createOrgDepartment(input: {
  name: string;
  code?: string | null;
  parentDepartmentId?: string | null;
  headEmployeeId?: string | null;
}): Promise<OrgDepartmentActionResult> {
  const ctx = await requireHrManageContext();
  if (!ctx.ok) return ctx;

  const name = input.name.trim();
  if (!name) return { ok: false, error: "name_required" };

  const { data, error } = await ctx.supabase
    .from("departments")
    .insert({
      tenant_id: ctx.tenantId,
      name,
      code: normalizeCode(input.code),
      parent_department_id: input.parentDepartmentId || null,
      head_employee_id: input.headEmployeeId || null,
    })
    .select("id")
    .single();

  if (error) {
    if (isUniqueViolation(error)) return { ok: false, error: "duplicate_name" };
    return { ok: false, error: "db" };
  }

  const departmentId = data.id as string;
  if (input.headEmployeeId) {
    await moveEmployeeToDepartment(ctx.supabase, ctx.tenantId, input.headEmployeeId, departmentId);
  }

  revalidatePath(Routes.org.chart);
  return { ok: true, departmentId };
}

export async function updateOrgDepartment(input: {
  id: string;
  name: string;
  code: string | null;
  parentDepartmentId: string | null;
  headEmployeeId: string | null;
}): Promise<OrgDepartmentActionResult> {
  const ctx = await requireHrManageContext();
  if (!ctx.ok) return ctx;

  const name = input.name.trim();
  if (!name) return { ok: false, error: "name_required" };

  if (
    input.parentDepartmentId &&
    (await wouldCreateCycle(ctx.supabase, ctx.tenantId, input.id, input.parentDepartmentId))
  ) {
    return { ok: false, error: "cycle" };
  }

  const { error } = await ctx.supabase
    .from("departments")
    .update({
      name,
      code: normalizeCode(input.code),
      parent_department_id: input.parentDepartmentId,
      head_employee_id: input.headEmployeeId,
    })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", input.id);

  if (error) {
    if (isUniqueViolation(error)) return { ok: false, error: "duplicate_name" };
    return { ok: false, error: "db" };
  }

  if (input.headEmployeeId) {
    await moveEmployeeToDepartment(ctx.supabase, ctx.tenantId, input.headEmployeeId, input.id);
  }

  revalidatePath(Routes.org.chart);
  return { ok: true, departmentId: input.id };
}

export async function deleteOrgDepartment(input: {
  id: string;
}): Promise<OrgDepartmentActionResult> {
  const ctx = await requireHrManageContext();
  if (!ctx.ok) return ctx;

  const { error } = await ctx.supabase
    .from("departments")
    .delete()
    .eq("tenant_id", ctx.tenantId)
    .eq("id", input.id);

  if (error) return { ok: false, error: "db" };

  revalidatePath(Routes.org.chart);
  return { ok: true, departmentId: input.id };
}

/** Ordnet eine:n Mitarbeiter:in einer Abteilung zu (oder entfernt die Zuordnung). */
export async function updateEmployeeDepartment(input: {
  employeeId: string;
  departmentId: string | null;
}): Promise<OrgPersonActionResult> {
  const ctx = await requireHrManageContext();
  if (!ctx.ok) return ctx;

  const { error } = await ctx.supabase
    .from("hr_core_employees")
    .update({ department_id: input.departmentId || null })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", input.employeeId);

  if (error) return { ok: false, error: "db" };

  revalidatePath(Routes.org.chart);
  return { ok: true };
}
