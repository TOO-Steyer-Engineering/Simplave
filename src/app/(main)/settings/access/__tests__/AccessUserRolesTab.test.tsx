/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ManagedRole, ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import { AccessUserRolesTab } from "../AccessUserRolesTab";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh }),
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) => {
    if (vars) return `${key}:${JSON.stringify(vars)}`;
    return key;
  },
}));

const assignUserRole = vi.fn();
const removeUserRole = vi.fn();
const setPermissionOverride = vi.fn();
vi.mock("../actions", () => ({
  assignUserRole: (...args: unknown[]) => assignUserRole(...args),
  removeUserRole: (...args: unknown[]) => removeUserRole(...args),
  setPermissionOverride: (...args: unknown[]) => setPermissionOverride(...args),
}));

const roles: ManagedRole[] = [
  {
    id: "admin",
    name: "Administrator",
    isSystem: true,
    assignmentCount: 1,
    permissionCount: 10,
    grantsRolesManage: true,
  },
  {
    id: "member",
    name: "Mitarbeiter",
    isSystem: false,
    assignmentCount: 1,
    permissionCount: 3,
    grantsRolesManage: false,
  },
];

const baseUser: ManagedUserDetail = {
  id: "u1",
  displayName: "Anna Becker",
  email: "anna@example.test",
  avatarUrl: null,
  profileActive: true,
  suspended: false,
  roleIds: ["admin"],
  roleNames: ["Administrator"],
  hasRolesManage: true,
  auth: { email: "anna@example.test", suspended: false, bannedUntil: null, lastSignInAt: null },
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

describe("AccessUserRolesTab", () => {
  beforeEach(() => {
    assignUserRole.mockReset().mockResolvedValue({ status: "ok" });
    removeUserRole.mockReset().mockResolvedValue({ status: "ok" });
    setPermissionOverride.mockReset().mockResolvedValue({ status: "ok" });
    refresh.mockClear();
  });

  it("renders assigned roles as removable badges", () => {
    render(
      <AccessUserRolesTab user={baseUser} roles={roles} actorUserId="actor-1" activeRolesManagerCount={3} />,
    );

    expect(screen.getByText("Administrator")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: 'settings.access.actions.removeRoleLabel:{"role":"Administrator"}',
      }),
    ).toBeTruthy();
  });

  it("removes a role via the badge remove button", async () => {
    render(
      <AccessUserRolesTab user={baseUser} roles={roles} actorUserId="actor-1" activeRolesManagerCount={3} />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: 'settings.access.actions.removeRoleLabel:{"role":"Administrator"}',
      }),
    );

    await waitFor(() => expect(removeUserRole).toHaveBeenCalledWith("u1", "admin"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("disables role removal and shows a hint for the last active roles manager", () => {
    render(
      <AccessUserRolesTab user={baseUser} roles={roles} actorUserId="someone-else" activeRolesManagerCount={1} />,
    );

    const removeButton = screen.getByRole("button", {
      name: 'settings.access.actions.removeRoleLabel:{"role":"Administrator"}',
    });
    expect(removeButton.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("settings.access.roles.lastManagerProtected")).toBeTruthy();
  });

  it("allows removing non-admin roles even for the last active roles manager", () => {
    render(
      <AccessUserRolesTab
        user={{ ...baseUser, roleIds: ["admin", "member"], roleNames: ["Administrator", "Mitarbeiter"] }}
        roles={roles}
        actorUserId="someone-else"
        activeRolesManagerCount={1}
      />,
    );

    const adminRemove = screen.getByRole("button", {
      name: 'settings.access.actions.removeRoleLabel:{"role":"Administrator"}',
    });
    const memberRemove = screen.getByRole("button", {
      name: 'settings.access.actions.removeRoleLabel:{"role":"Mitarbeiter"}',
    });
    expect(adminRemove.hasAttribute("disabled")).toBe(true);
    expect(memberRemove.hasAttribute("disabled")).toBe(false);
  });

  it("shows the self-protected hint when the actor is the last active manager", () => {
    render(
      <AccessUserRolesTab user={baseUser} roles={roles} actorUserId="u1" activeRolesManagerCount={1} />,
    );

    expect(screen.getByText("settings.access.roles.lastManagerProtectedSelf")).toBeTruthy();
  });

  it("assigns a role selected from the shadcn Select", async () => {
    render(
      <AccessUserRolesTab user={baseUser} roles={roles} actorUserId="actor-1" activeRolesManagerCount={3} />,
    );

    fireEvent.click(screen.getByRole("combobox", { name: "settings.access.roles.addPlaceholder" }));
    const option = await screen.findByRole("option", { name: "Mitarbeiter" });
    fireEvent.click(option);

    await waitFor(() => expect(assignUserRole).toHaveBeenCalledWith("u1", "member"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it.each([
    {
      label: "grant",
      source: "role" as const,
      granted: true,
      option: "settings.access.override.grant",
      expected: true,
    },
    {
      label: "deny",
      source: "role" as const,
      granted: true,
      option: "settings.access.override.deny",
      expected: false,
    },
    {
      label: "inherit",
      source: "override_grant" as const,
      granted: true,
      option: "settings.access.override.inherit",
      expected: null,
    },
  ])(
    "maps the matrix $label selection to the correct permission override value",
    async ({ source, granted, option, expected }) => {
      render(
        <AccessUserRolesTab
          user={{
            ...baseUser,
            accessRows: [
              {
                permission_key: "crm.read",
                permission_id: "perm-crm-read",
                granted,
                source,
              },
            ],
          }}
          roles={roles}
          actorUserId="actor-1"
          activeRolesManagerCount={3}
        />,
      );

      const readSelect = screen
        .getAllByRole("combobox", { name: "settings.access.matrix.read" })
        .find((select) => !select.hasAttribute("disabled"));
      expect(readSelect).toBeTruthy();
      fireEvent.click(readSelect!);
      const overrideOption = await screen.findByRole("option", { name: option });
      fireEvent.pointerDown(overrideOption);
      fireEvent.pointerUp(overrideOption);
      fireEvent.click(overrideOption);

      await waitFor(() =>
        expect(setPermissionOverride).toHaveBeenCalledWith(
          "u1",
          "perm-crm-read",
          expected,
        ),
      );
    },
  );

  it("shows the translated inherit label in the closed permission select", () => {
    render(
      <AccessUserRolesTab
        user={{
          ...baseUser,
          accessRows: [
            {
              permission_key: "crm.read",
              permission_id: "perm-crm-read",
              granted: true,
              source: "role",
            },
          ],
        }}
        roles={roles}
        actorUserId="actor-1"
        activeRolesManagerCount={3}
      />,
    );

    const readSelect = screen
      .getAllByRole("combobox", { name: "settings.access.matrix.read" })
      .find((select) => !select.hasAttribute("disabled"));
    expect(readSelect).toBeTruthy();
    expect(readSelect!.textContent).toContain("settings.access.override.inherit");
    expect(readSelect!.querySelector("[data-slot=select-value]")?.textContent).not.toBe("inherit");
  });

  it("shows a placeholder message when no roles are assigned", () => {
    render(
      <AccessUserRolesTab
        user={{ ...baseUser, roleIds: [], roleNames: [] }}
        roles={roles}
        actorUserId="actor-1"
        activeRolesManagerCount={3}
      />,
    );

    expect(screen.getByText("settings.access.roles.none")).toBeTruthy();
  });
});
