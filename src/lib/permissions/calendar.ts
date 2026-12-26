import type { SupabaseClient } from "@supabase/supabase-js";

export type CalendarPermissionContext = {
  employeeId: string | null;
  isAdmin: boolean;
  isOffice: boolean;
  canEditProjects: boolean; // role project_lead/site_manager
  projectEditIds: Set<string>; // projects where CURRENT user is member (for project roles)
};

type DbRoleRow = { name: string };
type UserRoleJoinRow = { roles: DbRoleRow | DbRoleRow[] | null };
type ProjectMemberRow = { project_id: string | null };

function isString(x: unknown): x is string {
  return typeof x === "string" && x.length > 0;
}

function hasAnyRole(roleNames: string[], wanted: string[]) {
  const set = new Set(roleNames.map((r) => r.toLowerCase()));
  return wanted.some((w) => set.has(w.toLowerCase()));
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
  return out.filter(isString);
}

export async function getCalendarPermissionContext(
  supabase: SupabaseClient
): Promise<CalendarPermissionContext> {
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();

  if (userErr || !user) {
    return {
      employeeId: null,
      isAdmin: false,
      isOffice: false,
      canEditProjects: false,
      projectEditIds: new Set(),
    };
  }

  const { data: emp } = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!emp?.id) {
    return {
      employeeId: null,
      isAdmin: false,
      isOffice: false,
      canEditProjects: false,
      projectEditIds: new Set(),
    };
  }

  const employeeId = String(emp.id);

  const { data: roleRowsRaw } = await supabase
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", user.id);

  const roleRows = (roleRowsRaw ?? []) as UserRoleJoinRow[];
  const roleNames = extractRoleNames(roleRows);

  const isAdmin = hasAnyRole(roleNames, ["admin"]);
  const isOffice = hasAnyRole(roleNames, ["office"]);
  const canEditProjects = hasAnyRole(roleNames, ["project_lead", "site_manager"]);

  if (isAdmin || isOffice) {
    return {
      employeeId,
      isAdmin,
      isOffice,
      canEditProjects,
      projectEditIds: new Set(["*"]),
    };
  }

  const projectEditIds = new Set<string>();

  if (canEditProjects) {
    const { data: membershipsRaw } = await supabase
      .from("project_members")
      .select("project_id")
      .eq("employee_id", employeeId);

    const memberships = (membershipsRaw ?? []) as ProjectMemberRow[];
    for (const m of memberships) {
      if (m?.project_id) projectEditIds.add(String(m.project_id));
    }
  }

  return {
    employeeId,
    isAdmin,
    isOffice,
    canEditProjects,
    projectEditIds,
  };
}
