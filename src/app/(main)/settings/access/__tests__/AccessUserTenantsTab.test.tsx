/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import { AccessUserTenantsTab } from "../AccessUserTenantsTab";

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

const grantUserTenant = vi.fn();
const revokeUserTenant = vi.fn();
vi.mock("../actions", () => ({
  grantUserTenant: (...args: unknown[]) => grantUserTenant(...args),
  revokeUserTenant: (...args: unknown[]) => revokeUserTenant(...args),
}));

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
  tenantMemberships: [
    { tenantId: "home", tenantName: "Nordbau", isHome: true, canRevoke: false },
    { tenantId: "other", tenantName: "Südwerk", isHome: false, canRevoke: true },
  ],
  assignableTenants: [{ tenantId: "extra", tenantName: "Westbau" }],
  activeTenantId: "tenant-1",
};

describe("AccessUserTenantsTab", () => {
  beforeEach(() => {
    grantUserTenant.mockReset().mockResolvedValue({ status: "ok" });
    revokeUserTenant.mockReset().mockResolvedValue({ status: "ok" });
    refresh.mockClear();
  });

  it("renders assigned tenants and keeps the home tenant non-removable", () => {
    render(<AccessUserTenantsTab user={baseUser} />);

    expect(screen.getByText("Nordbau")).toBeTruthy();
    expect(screen.getByText("Südwerk")).toBeTruthy();
    expect(screen.getByText("settings.access.tenants.homeBadge")).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: 'settings.access.actions.removeTenantLabel:{"tenant":"Nordbau"}',
      }),
    ).toBeNull();
    expect(
      screen.getByRole("button", {
        name: 'settings.access.actions.removeTenantLabel:{"tenant":"Südwerk"}',
      }),
    ).toBeTruthy();
  });

  it("revokes a removable tenant via the badge button", async () => {
    render(<AccessUserTenantsTab user={baseUser} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: 'settings.access.actions.removeTenantLabel:{"tenant":"Südwerk"}',
      }),
    );

    await waitFor(() => expect(revokeUserTenant).toHaveBeenCalledWith("u1", "other"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("grants a tenant selected from the add dropdown", async () => {
    render(<AccessUserTenantsTab user={baseUser} />);

    fireEvent.click(
      screen.getByRole("combobox", { name: "settings.access.tenants.addPlaceholder" }),
    );
    const option = await screen.findByRole("option", { name: "Westbau" });
    fireEvent.click(option);

    await waitFor(() => expect(grantUserTenant).toHaveBeenCalledWith("u1", "extra"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});
