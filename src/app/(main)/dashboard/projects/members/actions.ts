"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { requirePermission } from "@/lib/permissions/requirePermission";
import { PROJECT_MEMBER_ROLE_VALUES } from "@/lib/projects/project-members-ui-patterns";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { syncProjectMemberFolderShares } from "@/lib/files/project-member-shares.server";
import { provisionEmployeeAccount } from "@/lib/hr/provision-employee-account.server";
import { tryNextCoreSequenceNumber } from "@/lib/sequences/try-next-sequence";

type AddMemberInput = {
  project_id: string;
  employee_id: string;
  member_role?: string;
  vendor_id?: string | null;
};

async function requireAuthAndTenant(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data: authData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !authData.user) throw new Error("UNAUTHENTICATED");
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) throw new Error("TENANT_NOT_SET");
  return { userId: authData.user.id, tenantId };
}

/** Projektordner für externe Mitglieder freigeben bzw. entziehen (best effort). */
async function syncMemberFolderShares(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
): Promise<void> {
  const { data: project } = await supabase.from("projects").select("name").eq("id", projectId).maybeSingle();
  const projectName = typeof project?.name === "string" ? project.name : "";
  if (!projectName) return;
  await syncProjectMemberFolderShares({ projectId, projectName });
}

function revalidateMemberPaths(projectId: string) {
  revalidatePath(Routes.finance.partners);
  revalidatePath("/dashboard/projects/members");
  revalidatePath(`/dashboard/projects/${projectId}/members`);
}

export async function addProjectMember(input: AddMemberInput) {
  const supabase = await createClient();
  await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
  const { tenantId } = await requireAuthAndTenant(supabase);
  if (!input.project_id || !input.employee_id) throw new Error("MISSING_FIELDS");

  const memberRole = input.member_role ?? "worker";
  if (!PROJECT_MEMBER_ROLE_VALUES.includes(memberRole as (typeof PROJECT_MEMBER_ROLE_VALUES)[number])) {
    throw new Error("INVALID_ROLE");
  }

  const vendorId =
    memberRole === "external" && input.vendor_id ? input.vendor_id.trim() : null;

  const { error } = await supabase.from("project_members").insert({
    tenant_id: tenantId,
    project_id: input.project_id,
    employee_id: input.employee_id,
    member_role: memberRole,
  });
  if (error) throw new Error(error.message);

  if (vendorId) {
    const { error: metaErr } = await supabase.from("project_member_meta").upsert(
      {
        tenant_id: tenantId,
        project_id: input.project_id,
        employee_id: input.employee_id,
        vendor_id: vendorId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id,project_id,employee_id" },
    );
    if (metaErr) throw new Error(metaErr.message);
  }

  await syncMemberFolderShares(supabase, input.project_id);
  revalidateMemberPaths(input.project_id);
}

type RemoveMemberInput = {
  project_id: string;
  employee_id: string;
};

export async function removeProjectMember(input: RemoveMemberInput) {
  const supabase = await createClient();
  await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
  await requireAuthAndTenant(supabase);
  if (!input.project_id || !input.employee_id) throw new Error("MISSING_FIELDS");
  const { error } = await supabase
    .from("project_members")
    .delete()
    .eq("project_id", input.project_id)
    .eq("employee_id", input.employee_id);
  if (error) throw new Error(error.message);
  await syncMemberFolderShares(supabase, input.project_id);
  revalidateMemberPaths(input.project_id);
}

type UpdateMemberRoleInput = {
  project_id: string;
  employee_id: string;
  member_role: string;
};

export async function updateProjectMemberRole(input: UpdateMemberRoleInput) {
  const supabase = await createClient();
  await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
  const { tenantId } = await requireAuthAndTenant(supabase);
  if (!input.project_id || !input.employee_id || !input.member_role) {
    throw new Error("MISSING_FIELDS");
  }
  if (
    !PROJECT_MEMBER_ROLE_VALUES.includes(
      input.member_role as (typeof PROJECT_MEMBER_ROLE_VALUES)[number],
    )
  ) {
    throw new Error("INVALID_ROLE");
  }
  const { error } = await supabase
    .from("project_members")
    .update({ member_role: input.member_role, updated_at: new Date().toISOString() })
    .eq("project_id", input.project_id)
    .eq("employee_id", input.employee_id);
  if (error) throw new Error(error.message);

  if (input.member_role !== "external") {
    const { error: metaErr } = await supabase.from("project_member_meta").upsert(
      {
        tenant_id: tenantId,
        project_id: input.project_id,
        employee_id: input.employee_id,
        vendor_id: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id,project_id,employee_id" },
    );
    if (metaErr) throw new Error(metaErr.message);
  }

  revalidateMemberPaths(input.project_id);
}

type UpdateMemberNoteInput = {
  project_id: string;
  employee_id: string;
  comment: string;
};

export async function updateMemberNote(input: UpdateMemberNoteInput) {
  const supabase = await createClient();
  await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
  const { tenantId } = await requireAuthAndTenant(supabase);
  if (!input.project_id || !input.employee_id) throw new Error("MISSING_FIELDS");
  const { error } = await supabase.from("project_member_meta").upsert(
    {
      tenant_id: tenantId,
      project_id: input.project_id,
      employee_id: input.employee_id,
      comment: (input.comment ?? "").trim() || null,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "tenant_id,project_id,employee_id",
    },
  );
  if (error) throw new Error(error.message);
  revalidateMemberPaths(input.project_id);
}

type UpdateMemberVendorInput = {
  project_id: string;
  employee_id: string;
  vendor_id: string | null;
};

export async function updateMemberVendor(input: UpdateMemberVendorInput) {
  const supabase = await createClient();
  await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
  const { tenantId } = await requireAuthAndTenant(supabase);
  if (!input.project_id || !input.employee_id) throw new Error("MISSING_FIELDS");

  const { data: member, error: memberErr } = await supabase
    .from("project_members")
    .select("member_role")
    .eq("project_id", input.project_id)
    .eq("employee_id", input.employee_id)
    .single();
  if (memberErr) throw new Error(memberErr.message);
  if (member?.member_role !== "external") throw new Error("VENDOR_ONLY_FOR_EXTERNAL");

  const vendorId = input.vendor_id?.trim() || null;
  const { error } = await supabase.from("project_member_meta").upsert(
    {
      tenant_id: tenantId,
      project_id: input.project_id,
      employee_id: input.employee_id,
      vendor_id: vendorId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,project_id,employee_id" },
  );
  if (error) throw new Error(error.message);
  revalidateMemberPaths(input.project_id);
}

type CreatePersonMemberInput = {
  project_id: string;
  first_name: string;
  last_name: string;
  email?: string | null;
  /** Zugang anlegen (ohne Rolle) und Einladung per E-Mail senden. */
  invite?: boolean;
  member_role?: string;
  vendor_id?: string | null;
};

export type CreatePersonMemberResult = {
  employeeId: string;
  /** Fehlercode, wenn die Person angelegt ist, der Zugang aber nicht. */
  accountError: string | null;
};

/**
 * Person, die es noch nicht gibt, direkt aus „Mitglied hinzufügen“ anlegen: Mitarbeiter ohne
 * Rolle, optional mit Zugang, dann dem Projekt zuordnen. Der Zugang entsteht vor der Zuordnung,
 * damit die Ordnerfreigabe für Externe gleich mitläuft.
 */
export async function createPersonAndAddMember(
  input: CreatePersonMemberInput,
): Promise<CreatePersonMemberResult> {
  const supabase = await createClient();
  await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
  const { tenantId } = await requireAuthAndTenant(supabase);
  const firstName = input.first_name.trim();
  const lastName = input.last_name.trim();
  const email = input.email?.trim() || null;
  if (!input.project_id || !firstName || !lastName) throw new Error("MISSING_FIELDS");
  if (input.invite && !email) throw new Error("EMAIL_REQUIRED");

  let employeeNumber: string | null = null;
  try {
    employeeNumber = await tryNextCoreSequenceNumber(supabase, "employee");
  } catch {
    employeeNumber = null;
  }
  const { data: created, error } = await supabase
    .from("hr_core_employees")
    .insert({
      tenant_id: tenantId,
      first_name: firstName,
      last_name: lastName,
      employee_number: employeeNumber,
      email,
      status: "ACTIVE",
      is_active: true,
    })
    .select("id")
    .single();
  if (error || !created) throw new Error(error?.message ?? "EMPLOYEE_CREATE_FAILED");
  const employeeId = created.id as string;

  let accountError: string | null = null;
  if (input.invite && email) {
    const result = await provisionEmployeeAccount({
      employeeId,
      displayName: `${firstName} ${lastName}`,
      email,
      roleIds: [],
      sendRecoveryEmail: true,
    });
    if (result.status === "error") accountError = result.code;
  }

  await addProjectMember({
    project_id: input.project_id,
    employee_id: employeeId,
    member_role: input.member_role,
    vendor_id: input.vendor_id ?? null,
  });
  revalidatePath(Routes.hr.employees);
  return { employeeId, accountError };
}
