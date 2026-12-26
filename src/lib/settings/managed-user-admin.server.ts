import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import type { UserAccessRow } from "@/lib/permissions/access-matrix";
import { requireRolesManage } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import type { AccessSettingsUrlParams } from "@/lib/settings/access-settings-url";
import type {
  ManagedRole,
  ManagedUserAdminPageData,
  ManagedUserAuditEntry,
  ManagedUserDetail,
  ManagedUserListItem,
} from "@/lib/settings/managed-user-admin.types";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import {
  hasAnyMfaFactor,
  hasVerifiedMfaFactor,
  earliestVerifiedMfaEnrolledAt,
} from "@/lib/settings/managed-user-mfa";
import {
  buildTenantAssignmentView,
  type ActorManageableTenant,
  type TenantMembershipInput,
} from "@/lib/settings/managed-user-tenants";
import { loadEmployeeFormOptions } from "@/lib/hr/load-employee-form-options.server";
import { indexEmployeeIdsByUserId } from "@/lib/settings/index-employee-ids-by-user";
import { loadTemplateRolesManageRoleNames } from "@/lib/settings/load-template-roles-manage-role-names.server";

type ManagedProfileRow = {
  id: string;
  tenant_id: string;
  email: string | null;
  display_name: string | null;
  is_active: boolean;
  avatar_url: string | null;
};

type RoleRow = {
  id: string;
  name: string;
  is_system: boolean;
};

type UserRoleRow = {
  user_id: string;
  role_id: string;
};

type AuditRow = {
  id: string;
  actor_user_id: string | null;
  action: string;
  changes: unknown;
  created_at: string;
};

function isAccessRow(value: unknown): value is UserAccessRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<UserAccessRow>;
  return (
    typeof row.permission_key === "string" &&
    typeof row.permission_id === "string" &&
    typeof row.granted === "boolean" &&
    (row.source === "role" ||
      row.source === "override_grant" ||
      row.source === "override_deny" ||
      row.source === "none")
  );
}

function toAccessRows(value: unknown): UserAccessRow[] {
  return Array.isArray(value) ? value.filter(isAccessRow) : [];
}

function isSuspended(profileActive: boolean, bannedUntil: string | null): boolean {
  if (!profileActive) return true;
  if (!bannedUntil) return false;
  const timestamp = Date.parse(bannedUntil);
  return Number.isFinite(timestamp) && timestamp > Date.now();
}

function safeAuditChanges(
  value: unknown,
): Record<string, string | number | boolean | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string | number | boolean | null] =>
        entry[1] === null ||
        typeof entry[1] === "string" ||
        typeof entry[1] === "number" ||
        typeof entry[1] === "boolean",
    ),
  );
}

function withSyntheticMfaEnrolledEntry(
  userId: string,
  mfaEnrolledAt: string | null,
  entries: ManagedUserAuditEntry[],
): ManagedUserAuditEntry[] {
  if (!mfaEnrolledAt) return entries;
  if (entries.some((entry) => entry.action === "managed_user.mfa_enrolled")) {
    return entries;
  }
  const synthetic: ManagedUserAuditEntry = {
    id: `synthetic-mfa-enrolled-${userId}`,
    actorUserId: userId,
    actorDisplayName: null,
    action: "managed_user.mfa_enrolled",
    changes: { factorType: "totp" },
    createdAt: mfaEnrolledAt,
  };
  return [...entries, synthetic].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

async function listTenantAuthUsers(
  service: Awaited<ReturnType<typeof createServiceRoleClient>>,
  profileIds: Set<string>,
): Promise<Map<string, User>> {
  const users = new Map<string, User>();
  const perPage = 200;
  for (let page = 1; ; page += 1) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error("managed_user_auth_list_failed");
    const pageUsers = data?.users ?? [];
    for (const user of pageUsers) {
      if (profileIds.has(user.id)) users.set(user.id, user);
    }
    if (pageUsers.length < perPage) break;
  }
  return users;
}

function matchesFilters(
  user: ManagedUserListItem,
  params: AccessSettingsUrlParams,
): boolean {
  const query = params.q.trim().toLocaleLowerCase();
  const queryMatches =
    !query ||
    `${user.displayName ?? ""} ${user.email ?? ""}`
      .toLocaleLowerCase()
      .includes(query);
  const statusMatches =
    !params.status ||
    (params.status === "active" ? !user.suspended : user.suspended);
  const roleMatches = !params.role || user.roleIds.includes(params.role);
  return queryMatches && statusMatches && roleMatches;
}

type ServiceClient = Awaited<ReturnType<typeof createServiceRoleClient>>;

async function loadActorManageableTenants(
  service: ServiceClient,
  actorUserId: string,
  currentTenantId: string,
): Promise<ActorManageableTenant[]> {
  const [permissionResult, actorRolesResult, currentTenantResult] = await Promise.all([
    service.from("permissions").select("id").eq("key", "roles.manage").maybeSingle(),
    service.from("user_roles").select("tenant_id, role_id").eq("user_id", actorUserId),
    service.from("tenants").select("id, name").eq("id", currentTenantId).maybeSingle(),
  ]);
  const manageableIds = new Set<string>([currentTenantId]);
  const actorRoles = (actorRolesResult.data ?? []) as Array<{
    tenant_id: string;
    role_id: string;
  }>;
  const permissionId = permissionResult.data?.id as string | undefined;
  if (permissionId && actorRoles.length > 0) {
    const { data: grants } = await service
      .from("role_permissions")
      .select("role_id")
      .eq("permission_id", permissionId)
      .in(
        "role_id",
        actorRoles.map((row) => row.role_id),
      );
    const grantedRoles = new Set((grants ?? []).map((row) => row.role_id as string));
    for (const row of actorRoles) {
      if (grantedRoles.has(row.role_id)) manageableIds.add(row.tenant_id);
    }
  }
  const { data: tenants } = await service
    .from("tenants")
    .select("id, name")
    .in("id", [...manageableIds]);
  const nameById = new Map(
    (tenants ?? []).map((tenant) => [tenant.id as string, (tenant.name as string) ?? ""]),
  );
  if (currentTenantResult.data) {
    nameById.set(
      currentTenantResult.data.id as string,
      (currentTenantResult.data.name as string) ?? "",
    );
  }
  return [...manageableIds].map((tenantId) => ({
    tenantId,
    tenantName: nameById.get(tenantId) ?? tenantId,
  }));
}

async function loadUserTenantMemberships(
  service: ServiceClient,
  userId: string,
  homeTenantId: string,
): Promise<TenantMembershipInput[]> {
  const { data: roleRows } = await service
    .from("user_roles")
    .select("tenant_id")
    .eq("user_id", userId);
  const tenantIds = [
    ...new Set([
      homeTenantId,
      ...(roleRows ?? []).map((row) => row.tenant_id as string),
    ]),
  ];
  const { data: tenants } = await service.from("tenants").select("id, name").in("id", tenantIds);
  const nameById = new Map(
    (tenants ?? []).map((tenant) => [tenant.id as string, (tenant.name as string) ?? ""]),
  );
  return tenantIds.map((tenantId) => ({
    tenantId,
    tenantName: nameById.get(tenantId) ?? tenantId,
    isHome: tenantId === homeTenantId,
  }));
}

async function loadTenantAssignmentForUser(
  service: ServiceClient,
  actorUserId: string,
  actorTenantId: string,
  targetUserId: string,
  homeTenantId: string,
) {
  const [memberships, actorManageableTenants] = await Promise.all([
    loadUserTenantMemberships(service, targetUserId, homeTenantId),
    loadActorManageableTenants(service, actorUserId, actorTenantId),
  ]);
  const view = buildTenantAssignmentView({ memberships, actorManageableTenants });
  return {
    tenantMemberships: view.assigned,
    assignableTenants: view.availableToAdd,
  };
}

export async function requireManagedUserAdminContext() {
  const supabase = await createClient();
  await requireRolesManage(supabase);
  const { data: auth } = await supabase.auth.getUser();
  const tenantId = await getSessionTenantId();
  if (!auth.user || !tenantId) redirect(Routes.dashboard);
  return {
    actorUserId: auth.user.id,
    tenantId,
    supabase,
    service: await createServiceRoleClient(),
  };
}

export async function requireManagedUserTarget(userId: string) {
  const context = await requireManagedUserAdminContext();
  const { data: profile, error } = await context.service
    .from("profiles")
    .select("id, tenant_id, email, display_name, is_active, avatar_url")
    .eq("id", userId)
    .maybeSingle();
  if (error || !profile) throw new Error("managed_user_not_found");
  const profileRow = profile as ManagedProfileRow;
  if (profileRow.tenant_id === context.tenantId) {
    return { ...context, profile: profileRow };
  }
  const { data: membership, error: membershipError } = await context.service
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("tenant_id", context.tenantId)
    .limit(1)
    .maybeSingle();
  if (membershipError || !membership) throw new Error("managed_user_not_found");
  return { ...context, profile: profileRow };
}

/**
 * Wie requireManagedUserTarget, aber nur für Konten, deren Heimatfirma die aktive Firma ist.
 * Passwort-Link, MFA-Reset, E-Mail, Sperre, Löschen, Sitzungen, Name und Bild wirken auf
 * das ganze Konto, also in allen Firmen. Ein Admin, der jemanden nur als Gast in seine
 * Firma geholt hat (Einladung eines bestehenden Kontos), darf das nicht: sonst könnte er
 * über einen Passwort-Link das Konto einer fremden Firma übernehmen (Befund B-13).
 * Für Gäste bleiben Rollen, Overrides und das Entfernen aus der eigenen Firma.
 */
export async function requireManagedUserAccountOwner(userId: string) {
  const context = await requireManagedUserTarget(userId);
  if (context.profile.tenant_id !== context.tenantId) {
    throw new Error("managed_user_foreign_account");
  }
  return context;
}

export async function loadManagedUserAdminPage(
  params: AccessSettingsUrlParams,
): Promise<ManagedUserAdminPageData> {
  const context = await requireManagedUserAdminContext();
  const { service, supabase, tenantId } = context;
  const [
    profilesResult,
    rolesResult,
    userRolesResult,
    rolePermissionsResult,
    rolesManagePermissionResult,
  ] = await Promise.all([
    service
      .from("profiles")
      .select("id, tenant_id, email, display_name, is_active, avatar_url")
      .eq("tenant_id", tenantId)
      .order("display_name"),
    service
      .from("roles")
      .select("id, name, is_system")
      .eq("tenant_id", tenantId)
      .order("name"),
    service
      .from("user_roles")
      .select("user_id, role_id")
      .eq("tenant_id", tenantId),
    service.from("role_permissions").select("role_id, permission_id"),
    service.from("permissions").select("id").eq("key", "roles.manage").maybeSingle(),
  ]);
  if (
    profilesResult.error ||
    rolesResult.error ||
    userRolesResult.error ||
    rolePermissionsResult.error ||
    rolesManagePermissionResult.error
  ) {
    throw new Error("managed_user_page_load_failed");
  }

  const templateManageRoleNames = await loadTemplateRolesManageRoleNames(service, tenantId);

  const homeProfiles = (profilesResult.data ?? []) as ManagedProfileRow[];
  const roles = (rolesResult.data ?? []) as RoleRow[];
  const userRoles = (userRolesResult.data ?? []) as UserRoleRow[];
  const rolePermissionRows = (rolePermissionsResult.data ?? []) as Array<{
    role_id: string;
    permission_id: string;
  }>;
  const homeIds = new Set(homeProfiles.map((profile) => profile.id));
  const extraIds = [
    ...new Set(
      userRoles
        .map((assignment) => assignment.user_id)
        .filter((userId) => !homeIds.has(userId)),
    ),
  ];
  let extraProfiles: ManagedProfileRow[] = [];
  if (extraIds.length > 0) {
    const extraResult = await service
      .from("profiles")
      .select("id, tenant_id, email, display_name, is_active, avatar_url")
      .in("id", extraIds);
    if (extraResult.error) throw new Error("managed_user_page_load_failed");
    extraProfiles = (extraResult.data ?? []) as ManagedProfileRow[];
  }
  const profiles = [...homeProfiles, ...extraProfiles];
  const guestHomeNames = await loadTenantNames(
    service,
    extraProfiles.map((profile) => profile.tenant_id).filter((id) => id && id !== tenantId),
  );
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const profileIds = new Set(profiles.map((profile) => profile.id));
  const employeeIdsByUser =
    profileIds.size === 0
      ? new Map<string, string>()
      : indexEmployeeIdsByUserId(
          ((
            await service
              .from("hr_core_employees")
              .select("id, user_id")
              .eq("tenant_id", tenantId)
              .in("user_id", [...profileIds])
          ).data ?? []) as Array<{ id: string; user_id: string | null }>,
        );
  const authUsers = await listTenantAuthUsers(service, profileIds);

  const accessByUser = new Map<string, UserAccessRow[]>();
  await Promise.all(
    profiles.map(async (profile) => {
      const { data, error } = await supabase.rpc("get_user_access", {
        p_user_id: profile.id,
      });
      if (error) throw new Error("managed_user_access_load_failed");
      accessByUser.set(profile.id, toAccessRows(data));
    }),
  );

  const roleById = new Map(roles.map((role) => [role.id, role]));
  const users: ManagedUserListItem[] = profiles.map((profile) => {
    const authUser = authUsers.get(profile.id);
    const assignedRoleIds = userRoles
      .filter((assignment) => assignment.user_id === profile.id)
      .map((assignment) => assignment.role_id)
      .filter((roleId) => roleById.has(roleId));
    const accessRows = accessByUser.get(profile.id) ?? [];
    return {
      id: profile.id,
      displayName: profile.display_name,
      email: authUser?.email ?? profile.email,
      avatarUrl: profile.avatar_url,
      profileActive: profile.is_active,
      suspended: isSuspended(profile.is_active, authUser?.banned_until ?? null),
      roleIds: assignedRoleIds,
      roleNames: assignedRoleIds.map((roleId) => roleById.get(roleId)?.name ?? roleId),
      hasRolesManage:
        accessRows.find((row) => row.permission_key === "roles.manage")?.granted ??
        false,
      employeeId: employeeIdsByUser.get(profile.id) ?? null,
      guestOf: guestOfProfile(profile, tenantId, guestHomeNames),
    };
  });

  const requestedUser = users.find((user) => user.id === params.userId);
  const fallbackUser = users.find((user) => matchesFilters(user, params));
  const selectedListItem = requestedUser ?? fallbackUser ?? null;

  let selectedUser: ManagedUserAdminPageData["selectedUser"] = null;
  if (selectedListItem) {
    selectedUser = await buildManagedUserDetail(
      context,
      selectedListItem,
      authUsers,
      accessByUser,
      profileById.get(selectedListItem.id)?.tenant_id ?? tenantId,
    );
  }

  const assignmentCountByRole = new Map<string, number>();
  for (const assignment of userRoles) {
    assignmentCountByRole.set(
      assignment.role_id,
      (assignmentCountByRole.get(assignment.role_id) ?? 0) + 1,
    );
  }
  const permissionCountByRole = new Map<string, number>();
  for (const permission of rolePermissionRows) {
    if (!roleById.has(permission.role_id)) continue;
    permissionCountByRole.set(
      permission.role_id,
      (permissionCountByRole.get(permission.role_id) ?? 0) + 1,
    );
  }

  const rolesManageGrantRoleIds = buildRolesManageGrantRoleIds(
    roles,
    rolePermissionRows,
    (rolesManagePermissionResult.data?.id as string | undefined) ?? null,
    templateManageRoleNames,
  );

  const employeeFormOptions =
    selectedUser && !selectedUser.employeeId
      ? await loadEmployeeFormOptions(supabase, tenantId)
      : null;

  return {
    actorUserId: context.actorUserId,
    users,
    selectedUser,
    roles: mapManagedRoles(
      roles,
      assignmentCountByRole,
      permissionCountByRole,
      rolesManageGrantRoleIds,
    ),
    employeeFormOptions,
  };
}

function buildRolesManageGrantRoleIds(
  roles: RoleRow[],
  rolePermissionRows: Array<{ role_id: string; permission_id: string }>,
  rolesManagePermissionId: string | null,
  templateManageRoleNames: ReadonlySet<string>,
): Set<string> {
  const grantRoleIds = new Set<string>();
  if (rolesManagePermissionId) {
    for (const row of rolePermissionRows) {
      if (row.permission_id === rolesManagePermissionId) {
        grantRoleIds.add(row.role_id);
      }
    }
  }
  for (const role of roles) {
    if (templateManageRoleNames.has(role.name)) {
      grantRoleIds.add(role.id);
    }
  }
  return grantRoleIds;
}

function mapManagedRoles(
  roles: RoleRow[],
  assignmentCountByRole: Map<string, number>,
  permissionCountByRole: Map<string, number>,
  rolesManageGrantRoleIds: ReadonlySet<string>,
): ManagedRole[] {
  return roles.map((role) => ({
    id: role.id,
    name: role.name,
    isSystem: role.is_system,
    assignmentCount: assignmentCountByRole.get(role.id) ?? 0,
    permissionCount: permissionCountByRole.get(role.id) ?? 0,
    grantsRolesManage: rolesManageGrantRoleIds.has(role.id),
  }));
}

async function buildManagedUserDetail(
  context: Awaited<ReturnType<typeof requireManagedUserAdminContext>>,
  listItem: ManagedUserListItem,
  authUsers: Map<string, User>,
  accessByUser: Map<string, UserAccessRow[]>,
  homeTenantId: string,
): Promise<ManagedUserDetail> {
  const { service, tenantId, actorUserId } = context;
  const [auditResult, employeeResult, mfaResult, tenantAssignment] = await Promise.all([
    service
      .from("audit_log")
      .select("id, actor_user_id, action, changes, created_at")
      .eq("tenant_id", tenantId)
      .eq("entity_key", "managed_user")
      .eq("entity_id", listItem.id)
      .order("created_at", { ascending: false }),
    service
      .from("hr_core_employees")
      .select("id, user_id")
      .eq("user_id", listItem.id)
      .maybeSingle(),
    service.auth.admin.mfa.listFactors({ userId: listItem.id }).catch(() => ({
      data: { factors: [] },
      error: { message: "mfa_list_failed" },
    })),
    loadTenantAssignmentForUser(
      service,
      actorUserId,
      tenantId,
      listItem.id,
      homeTenantId,
    ),
  ]);
  if (auditResult.error) throw new Error("managed_user_audit_load_failed");

  const auditRows = (auditResult.data ?? []) as AuditRow[];
  const actorIds = [
    ...new Set(
      auditRows
        .map((row) => row.actor_user_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const actorNames = new Map<string, string | null>();
  if (actorIds.length > 0) {
    const { data: actors, error } = await service
      .from("profiles")
      .select("id, display_name")
      .eq("tenant_id", tenantId)
      .in("id", actorIds);
    if (error) throw new Error("managed_user_audit_actor_load_failed");
    for (const actor of actors ?? []) {
      actorNames.set(actor.id as string, (actor.display_name as string | null) ?? null);
    }
  }
  const auditEntries: ManagedUserAuditEntry[] = auditRows.map((row) => ({
    id: row.id,
    actorUserId: row.actor_user_id,
    actorDisplayName: row.actor_user_id ? actorNames.get(row.actor_user_id) ?? null : null,
    action: row.action,
    changes: safeAuditChanges(row.changes),
    createdAt: row.created_at,
  }));
  const mfaFactors = mfaResult.data?.factors ?? [];
  const mfaEnrolledAt = earliestVerifiedMfaEnrolledAt(mfaFactors);
  const enrichedAuditEntries = withSyntheticMfaEnrolledEntry(
    listItem.id,
    mfaEnrolledAt,
    auditEntries,
  );
  const authUser = authUsers.get(listItem.id);
  return {
    ...listItem,
    auth: {
      email: authUser?.email ?? null,
      suspended: listItem.suspended,
      bannedUntil: authUser?.banned_until ?? null,
      lastSignInAt: authUser?.last_sign_in_at ?? null,
    },
    accessRows: accessByUser.get(listItem.id) ?? [],
    auditEntries: enrichedAuditEntries,
    employeeId:
      employeeResult.error || !employeeResult.data
        ? null
        : (employeeResult.data.id as string),
    mfaEnrolled: !mfaResult.error && hasVerifiedMfaFactor(mfaFactors),
    mfaHasFactors: !mfaResult.error && hasAnyMfaFactor(mfaFactors),
    mfaEnrolledAt,
    tenantMemberships: tenantAssignment.tenantMemberships,
    assignableTenants: tenantAssignment.assignableTenants,
    activeTenantId: tenantId,
  };
}

async function loadTenantNames(
  service: Awaited<ReturnType<typeof requireManagedUserAdminContext>>["service"],
  tenantIds: string[],
): Promise<Map<string, string>> {
  const ids = [...new Set(tenantIds)];
  if (ids.length === 0) return new Map();
  const { data, error } = await service.from("tenants").select("id, name").in("id", ids);
  if (error) throw new Error("managed_user_page_load_failed");
  return new Map((data ?? []).map((row) => [row.id as string, (row.name as string) ?? ""]));
}

function guestOfProfile(
  profile: ManagedProfileRow,
  activeTenantId: string,
  names: Map<string, string>,
): ManagedUserListItem["guestOf"] {
  if (!profile.tenant_id || profile.tenant_id === activeTenantId) return null;
  return {
    tenantId: profile.tenant_id,
    tenantName: names.get(profile.tenant_id) || profile.tenant_id,
  };
}

export async function loadManagedUserAdminRoles(): Promise<{
  actorUserId: string;
  roles: ManagedRole[];
  activeRolesManagerCount: number;
}> {
  const context = await requireManagedUserAdminContext();
  const { service, supabase, tenantId } = context;
  const [
    rolesResult,
    userRolesResult,
    rolePermissionsResult,
    profilesResult,
    rolesManagePermissionResult,
  ] = await Promise.all([
    service
      .from("roles")
      .select("id, name, is_system")
      .eq("tenant_id", tenantId)
      .order("name"),
    service.from("user_roles").select("user_id, role_id").eq("tenant_id", tenantId),
    service.from("role_permissions").select("role_id, permission_id"),
    service
      .from("profiles")
      .select("id, is_active")
      .eq("tenant_id", tenantId)
      .eq("is_active", true),
    service.from("permissions").select("id").eq("key", "roles.manage").maybeSingle(),
  ]);
  if (
    rolesResult.error ||
    userRolesResult.error ||
    rolePermissionsResult.error ||
    profilesResult.error ||
    rolesManagePermissionResult.error
  ) {
    throw new Error("managed_user_page_load_failed");
  }

  const templateManageRoleNames = await loadTemplateRolesManageRoleNames(service, tenantId);

  const roles = (rolesResult.data ?? []) as RoleRow[];
  const userRoles = (userRolesResult.data ?? []) as UserRoleRow[];
  const rolePermissionRows = (rolePermissionsResult.data ?? []) as Array<{
    role_id: string;
    permission_id: string;
  }>;
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const assignmentCountByRole = new Map<string, number>();
  for (const assignment of userRoles) {
    assignmentCountByRole.set(
      assignment.role_id,
      (assignmentCountByRole.get(assignment.role_id) ?? 0) + 1,
    );
  }
  const permissionCountByRole = new Map<string, number>();
  for (const permission of rolePermissionRows) {
    if (!roleById.has(permission.role_id)) continue;
    permissionCountByRole.set(
      permission.role_id,
      (permissionCountByRole.get(permission.role_id) ?? 0) + 1,
    );
  }

  const activeProfileIds = new Set(
    (profilesResult.data ?? []).map((profile) => profile.id as string),
  );
  let activeRolesManagerCount = 0;
  for (const profileId of activeProfileIds) {
    const { data, error } = await supabase.rpc("get_user_access", {
      p_user_id: profileId,
    });
    if (error) throw new Error("managed_user_access_load_failed");
    const rows = toAccessRows(data);
    if (rows.find((row) => row.permission_key === "roles.manage")?.granted) {
      activeRolesManagerCount += 1;
    }
  }

  const rolesManageGrantRoleIds = buildRolesManageGrantRoleIds(
    roles,
    rolePermissionRows,
    (rolesManagePermissionResult.data?.id as string | undefined) ?? null,
    templateManageRoleNames,
  );

  return {
    actorUserId: context.actorUserId,
    roles: mapManagedRoles(
      roles,
      assignmentCountByRole,
      permissionCountByRole,
      rolesManageGrantRoleIds,
    ),
    activeRolesManagerCount,
  };
}

export async function loadManagedUserDetailById(
  userId: string,
): Promise<ManagedUserDetail | null> {
  const context = await requireManagedUserAdminContext();
  const { service, supabase, tenantId } = context;
  const { data: profile, error } = await service
    .from("profiles")
    .select("id, tenant_id, email, display_name, is_active, avatar_url")
    .eq("id", userId)
    .maybeSingle();
  if (error || !profile) return null;

  const profileRow = profile as ManagedProfileRow;
  if (profileRow.tenant_id !== tenantId) {
    const { data: membership } = await service
      .from("user_roles")
      .select("id")
      .eq("user_id", userId)
      .eq("tenant_id", tenantId)
      .limit(1)
      .maybeSingle();
    if (!membership) return null;
  }
  const [rolesResult, userRolesResult, authUsers] = await Promise.all([
    service
      .from("roles")
      .select("id, name, is_system")
      .eq("tenant_id", tenantId)
      .order("name"),
    service.from("user_roles").select("user_id, role_id").eq("tenant_id", tenantId),
    listTenantAuthUsers(service, new Set([profileRow.id])),
  ]);
  if (rolesResult.error || userRolesResult.error) {
    throw new Error("managed_user_page_load_failed");
  }

  const roles = (rolesResult.data ?? []) as RoleRow[];
  const userRoles = (userRolesResult.data ?? []) as UserRoleRow[];
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const assignedRoleIds = userRoles
    .filter((assignment) => assignment.user_id === profileRow.id)
    .map((assignment) => assignment.role_id)
    .filter((roleId) => roleById.has(roleId));

  const { data: accessData, error: accessError } = await supabase.rpc("get_user_access", {
    p_user_id: profileRow.id,
  });
  if (accessError) throw new Error("managed_user_access_load_failed");
  const accessRows = toAccessRows(accessData);
  const authUser = authUsers.get(profileRow.id);
  const listItem: ManagedUserListItem = {
    id: profileRow.id,
    displayName: profileRow.display_name,
    email: authUser?.email ?? profileRow.email,
    avatarUrl: profileRow.avatar_url,
    profileActive: profileRow.is_active,
    suspended: isSuspended(profileRow.is_active, authUser?.banned_until ?? null),
    roleIds: assignedRoleIds,
    roleNames: assignedRoleIds.map((roleId) => roleById.get(roleId)?.name ?? roleId),
    hasRolesManage:
      accessRows.find((row) => row.permission_key === "roles.manage")?.granted ?? false,
    employeeId: null,
    guestOf: guestOfProfile(
      profileRow,
      tenantId,
      await loadTenantNames(service, profileRow.tenant_id !== tenantId ? [profileRow.tenant_id] : []),
    ),
  };

  return buildManagedUserDetail(
    context,
    listItem,
    authUsers,
    new Map([[profileRow.id, accessRows]]),
    profileRow.tenant_id,
  );
}
