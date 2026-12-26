import type { EmployeeFormOptions } from "@/lib/hr/load-employee-form-options.server";
import type { UserAccessRow } from "@/lib/permissions/access-matrix";

export type ManagedUserActionResult =
  | { status: "ok"; message?: string; recoveryLink?: string; userId?: string }
  | { status: "changed_audit_failed"; code: "audit_failed"; message: string }
  | { status: "error"; code: string; message: string };

export type ManagedUserAuthMeta = {
  email: string | null;
  suspended: boolean;
  bannedUntil: string | null;
  lastSignInAt: string | null;
};

export type ManagedUserListItem = {
  id: string;
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
  profileActive: boolean;
  suspended: boolean;
  roleIds: string[];
  roleNames: string[];
  hasRolesManage: boolean;
  employeeId: string | null;
  /** Gast: Konto gehört zu einer anderen Firma (Stammfirma); kontoweite Aktionen verwaltet deren Admin. */
  guestOf: { tenantId: string; tenantName: string } | null;
};

export type ManagedUserAuditEntry = {
  id: string;
  actorUserId: string | null;
  actorDisplayName: string | null;
  action: string;
  changes: Record<string, string | number | boolean | null>;
  createdAt: string;
};

export type ManagedUserTenantMembership = {
  tenantId: string;
  tenantName: string;
  isHome: boolean;
  canRevoke: boolean;
};

export type AssignableTenant = {
  tenantId: string;
  tenantName: string;
};

export type ManagedUserDetail = ManagedUserListItem & {
  auth: ManagedUserAuthMeta;
  accessRows: UserAccessRow[];
  auditEntries: ManagedUserAuditEntry[];
  mfaEnrolled: boolean;
  mfaHasFactors: boolean;
  mfaEnrolledAt: string | null;
  tenantMemberships: ManagedUserTenantMembership[];
  assignableTenants: AssignableTenant[];
  /** Firma, in der der Admin gerade arbeitet (Ziel von „Zugang entfernen“ bei Gästen). */
  activeTenantId: string;
};

export type ManagedRole = {
  id: string;
  name: string;
  isSystem: boolean;
  assignmentCount: number;
  permissionCount: number;
  /** Rolle verleiht `roles.manage` (direkt oder über Template-Zuweisung). */
  grantsRolesManage: boolean;
};

export type ManagedUserAdminPageData = {
  actorUserId: string;
  users: ManagedUserListItem[];
  selectedUser: ManagedUserDetail | null;
  roles: ManagedRole[];
  employeeFormOptions: EmployeeFormOptions | null;
};
