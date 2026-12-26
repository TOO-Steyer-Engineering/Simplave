/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import { AccessUserDetailPanel } from "../AccessUserDetailPanel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const messages: Record<string, string> = {
  "common.back": "Zurück",
  "settings.access.selectUser": "Nutzer auswählen",
  "settings.access.subtitle": "Rollen, Modul-Sichtbarkeit und individuelle Ausnahmen pro Nutzer.",
  "settings.access.tabs.account": "Konto",
  "settings.access.tabs.access": "Rollen & Rechte",
  "settings.access.tabs.tenants": "Mandanten",
  "settings.access.tabs.security": "Sicherheit",
  "settings.access.tabs.audit": "Protokoll",
};
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => messages[key] ?? key,
}));

vi.mock("../actions", () => ({
  uploadManagedUserAvatar: vi.fn(),
  updateManagedUserProfile: vi.fn(),
  updateManagedUserEmail: vi.fn(),
  setManagedUserSuspended: vi.fn(),
  requestManagedUserPasswordRecovery: vi.fn(),
  revokeManagedUserSessions: vi.fn(),
  deleteManagedUserAuthAccount: vi.fn(),
  assignUserRole: vi.fn(),
  removeUserRole: vi.fn(),
  setPermissionOverride: vi.fn(),
  createTenantRole: vi.fn(),
  renameTenantRole: vi.fn(),
  deleteTenantRole: vi.fn(),
  setRolePermission: vi.fn(),
  resetManagedUserMfa: vi.fn(),
  grantUserTenant: vi.fn(),
  revokeUserTenant: vi.fn(),
}));

vi.mock("../AccessUserAccountTab", () => ({
  AccessUserAccountTab: () => <div data-testid="account-tab" />,
}));
vi.mock("../AccessUserRolesTab", () => ({
  AccessUserRolesTab: () => <div data-testid="roles-tab" />,
}));
vi.mock("../AccessUserTenantsTab", () => ({
  AccessUserTenantsTab: () => <div data-testid="tenants-tab" />,
}));
vi.mock("../AccessUserSecurityTab", () => ({
  AccessUserSecurityTab: () => <div data-testid="security-tab" />,
}));
vi.mock("../AccessUserAuditTab", () => ({
  AccessUserAuditTab: () => <div data-testid="audit-tab" />,
}));

const baseUser: ManagedUserDetail = {
  id: "u1",
  displayName: "Erika Müller",
  email: "erika@example.test",
  avatarUrl: null,
  profileActive: true,
  suspended: false,
  roleIds: [],
  roleNames: [],
  hasRolesManage: false,
  auth: { email: "erika@example.test", suspended: false, bannedUntil: null, lastSignInAt: null },
  accessRows: [],
  auditEntries: [],
  employeeId: null,
  guestOf: null,
  mfaEnrolled: false,
  mfaHasFactors: false,
  mfaEnrolledAt: null,
  tenantMemberships: [],
  assignableTenants: [],
  activeTenantId: "tenant-1",
};

function renderPanel(user: ManagedUserDetail = baseUser) {
  return render(
    <AccessUserDetailPanel
      user={user}
      tab="account"
      onTabChange={vi.fn()}
      roles={[]}
      actorUserId="actor"
      activeRolesManagerCount={1}
    />,
  );
}

describe("AccessUserDetailPanel", () => {
  it("does not render a duplicate user header above the detail tabs", () => {
    renderPanel();

    expect(screen.queryByText("Erika Müller")).toBeNull();
    expect(screen.getByTestId("account-tab")).toBeTruthy();
  });
});
