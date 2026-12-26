export type TenantRoleCandidate = {
  id: string;
  name: string;
};

export type TenantMembershipInput = {
  tenantId: string;
  tenantName: string;
  isHome: boolean;
};

export type ActorManageableTenant = {
  tenantId: string;
  tenantName: string;
};

export type AssignedTenantMembership = TenantMembershipInput & {
  canRevoke: boolean;
};

export type TenantAssignmentView = {
  assigned: AssignedTenantMembership[];
  availableToAdd: ActorManageableTenant[];
};

const ADMIN_ROLE_NAMES = new Set(["admin", "it/admin", "it_admin", "administrator"]);

export function isAdminRoleName(name: string): boolean {
  return ADMIN_ROLE_NAMES.has(name.trim().toLowerCase());
}

const PREFERRED_MEMBER_ROLE_NAMES = new Set(["hr", "member", "mitarbeiter", "user"]);

export function pickMembershipRole(
  roles: TenantRoleCandidate[],
): TenantRoleCandidate | null {
  const nonAdmin = roles.filter((role) => !isAdminRoleName(role.name));
  const preferred = nonAdmin.find((role) =>
    PREFERRED_MEMBER_ROLE_NAMES.has(role.name.trim().toLowerCase()),
  );
  return preferred ?? nonAdmin[0] ?? null;
}

export function buildTenantAssignmentView(input: {
  memberships: TenantMembershipInput[];
  actorManageableTenants: ActorManageableTenant[];
}): TenantAssignmentView {
  const assignedIds = new Set(input.memberships.map((membership) => membership.tenantId));
  const manageableIds = new Set(
    input.actorManageableTenants.map((tenant) => tenant.tenantId),
  );
  return {
    assigned: input.memberships.map((membership) => ({
      ...membership,
      canRevoke: !membership.isHome && manageableIds.has(membership.tenantId),
    })),
    availableToAdd: input.actorManageableTenants.filter(
      (tenant) => !assignedIds.has(tenant.tenantId),
    ),
  };
}
