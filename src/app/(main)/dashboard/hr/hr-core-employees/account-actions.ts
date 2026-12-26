"use server";

import { revalidatePath } from "next/cache";

import {
  defaultEmployeeRoleIds,
  resolveEmployeeAccountDisplayName,
  resolveEmployeeAccountEmail,
} from "@/lib/hr/employee-account-helpers";
import {
  provisionEmployeeAccount,
  type ProvisionEmployeeAccountInput,
  type ProvisionEmployeeAccountResult,
} from "@/lib/hr/provision-employee-account.server";
import { Routes } from "@/lib/routes";
import {
  loadManagedUserAdminRoles,
  loadManagedUserDetailById,
  requireManagedUserAdminContext,
} from "@/lib/settings/managed-user-admin.server";
import type { ManagedRole, ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";

export type EmployeeAccountDialogDraftData = {
  mode: "draft";
  employeeId: string;
  employeeName: string;
  displayName: string;
  email: string;
  defaultRoleIds: string[];
  roles: ManagedRole[];
  actorUserId: string;
};

export type EmployeeAccountDialogActiveData = {
  mode: "active";
  employeeId: string;
  user: ManagedUserDetail;
  roles: ManagedRole[];
  actorUserId: string;
  activeRolesManagerCount: number;
};

export type EmployeeAccountDialogData =
  | EmployeeAccountDialogDraftData
  | EmployeeAccountDialogActiveData;

export async function loadEmployeeAccountDialogData(
  employeeId: string,
): Promise<EmployeeAccountDialogData | { mode: "error"; code: string }> {
  try {
    const context = await requireManagedUserAdminContext();
    const { service, tenantId } = context;

    const { data: employee, error } = await service
      .from("hr_core_employees")
      .select("id, first_name, last_name, email, work_email, user_id")
      .eq("id", employeeId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error || !employee) return { mode: "error", code: "employee_not_found" };

    const employeeName = resolveEmployeeAccountDisplayName(
      String(employee.first_name ?? ""),
      String(employee.last_name ?? ""),
    );
    const adminRoles = await loadManagedUserAdminRoles();

    if (employee.user_id) {
      const user = await loadManagedUserDetailById(employee.user_id as string);
      if (!user) {
        // Verknüpfung auf ein Konto ohne Profil (gelöscht oder halb angelegt): lösen und
        // den Dialog wieder zum Anlegen anbieten.
        const { error: unlinkError } = await service
          .from("hr_core_employees")
          .update({ user_id: null, has_login: false })
          .eq("id", employeeId)
          .eq("tenant_id", tenantId)
          .eq("user_id", employee.user_id as string);
        if (unlinkError) return { mode: "error", code: "managed_user_not_found" };
        employee.user_id = null;
      }
    }

    if (employee.user_id) {
      const user = await loadManagedUserDetailById(employee.user_id as string);
      if (!user) return { mode: "error", code: "managed_user_not_found" };
      return {
        mode: "active",
        employeeId,
        user,
        roles: adminRoles.roles,
        actorUserId: adminRoles.actorUserId,
        activeRolesManagerCount: adminRoles.activeRolesManagerCount,
      };
    }

    return {
      mode: "draft",
      employeeId,
      employeeName,
      displayName: employeeName,
      email: resolveEmployeeAccountEmail(
        (employee.work_email as string | null) ?? null,
        (employee.email as string | null) ?? null,
      ),
      defaultRoleIds: defaultEmployeeRoleIds(adminRoles.roles),
      roles: adminRoles.roles,
      actorUserId: adminRoles.actorUserId,
    };
  } catch (cause) {
    const code = cause instanceof Error ? cause.message : "managed_user_action_failed";
    return { mode: "error", code };
  }
}

export async function provisionEmployeeAccountAction(
  input: ProvisionEmployeeAccountInput,
): Promise<ProvisionEmployeeAccountResult> {
  const result = await provisionEmployeeAccount(input);
  if (result.status === "ok") {
    revalidatePath(Routes.hr.employees);
    revalidatePath(Routes.settings.access);
  }
  return result;
}
