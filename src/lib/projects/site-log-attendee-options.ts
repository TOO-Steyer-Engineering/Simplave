import type { SupabaseClient } from "@supabase/supabase-js";
import { capabilitiesFromMemberRole } from "@/lib/projects/project-capabilities";
import { listTenantTaskAssigneeOptions } from "@/lib/tasks/tenant-tasks-service";
import type { TenantTaskAssigneeOption } from "@/lib/tasks/tenant-tasks-types";

export type SiteLogAttendeeOption = TenantTaskAssigneeOption & {
  email?: string | null;
};

function displayNameFromProfile(row: {
  display_name: string | null;
  email: string | null;
}): string {
  return row.display_name?.trim() || row.email || "";
}

export async function listSiteLogAttendeeOptions(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string
): Promise<SiteLogAttendeeOption[]> {
  const tenantOptions = await listTenantTaskAssigneeOptions(supabase, tenantId);
  const byUserId = new Map<string, SiteLogAttendeeOption>();

  const userIds = new Set(tenantOptions.map((o) => o.userId));
  for (const option of tenantOptions) {
    byUserId.set(option.userId, { ...option });
  }

  if (userIds.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, email")
      .in("id", [...userIds]);
    for (const row of profiles ?? []) {
      const existing = byUserId.get(row.id as string);
      if (existing) existing.email = (row.email as string | null) ?? null;
    }
  }

  const { data: members } = await supabase
    .from("project_members")
    .select("employee_id, member_role")
    .eq("project_id", projectId)
    .eq("tenant_id", tenantId);

  const employeeIds = [...new Set((members ?? []).map((m) => (m as { employee_id: string }).employee_id))];
  if (employeeIds.length > 0) {
    const { data: employees } = await supabase
      .from("hr_core_employees")
      .select("id, user_id, first_name, last_name, employee_number")
      .eq("tenant_id", tenantId)
      .in("id", employeeIds)
      .not("user_id", "is", null);

    const roleByEmployeeId = new Map(
      (members ?? []).map((m) => [
        (m as { employee_id: string }).employee_id,
        (m as { member_role: string }).member_role,
      ])
    );

    for (const raw of employees ?? []) {
      const emp = raw as {
        id: string;
        user_id: string;
        first_name: string | null;
        last_name: string | null;
        employee_number: string | null;
      };
      if (byUserId.has(emp.user_id)) continue;
      const memberRole = roleByEmployeeId.get(emp.id) ?? null;
      const caps = capabilitiesFromMemberRole(memberRole);
      const tier = caps.includes("sitelog.write") ? "manager" : "member";
      const label =
        `${emp.first_name ?? ""} ${emp.last_name ?? ""}`.trim() ||
        emp.employee_number ||
        emp.user_id.slice(0, 8);
      byUserId.set(emp.user_id, { userId: emp.user_id, displayName: label, tier, email: null });
      userIds.add(emp.user_id);
    }

    const missingProfileIds = [...userIds].filter((id) => {
      const entry = byUserId.get(id);
      return entry && !entry.email;
    });
    if (missingProfileIds.length > 0) {
      const { data: moreProfiles } = await supabase
        .from("profiles")
        .select("id, email, display_name")
        .in("id", missingProfileIds);
      for (const row of moreProfiles ?? []) {
        const existing = byUserId.get(row.id as string);
        if (!existing) continue;
        existing.email = (row.email as string | null) ?? null;
        const betterName = displayNameFromProfile(
          row as {
            display_name: string | null;
            email: string | null;
          }
        );
        if (betterName && (existing.displayName.length < 3 || existing.displayName === existing.userId.slice(0, 8))) {
          existing.displayName = betterName;
        }
      }
    }
  }

  if (byUserId.size === 0) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: selfProfile } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .eq("id", user.id)
        .maybeSingle();
      if (selfProfile) {
        const label = displayNameFromProfile(
          selfProfile as {
            display_name: string | null;
            email: string | null;
          }
        );
        byUserId.set(user.id, {
          userId: user.id,
          displayName: label || user.id.slice(0, 8),
          tier: "member",
          email: (selfProfile.email as string | null) ?? null,
        });
      }
    }
  }

  return [...byUserId.values()].sort((a, b) => {
    const tierOrder = (tier: SiteLogAttendeeOption["tier"]) => (tier === "manager" ? 0 : 1);
    const td = tierOrder(a.tier) - tierOrder(b.tier);
    if (td !== 0) return td;
    return a.displayName.localeCompare(b.displayName, "de");
  });
}
