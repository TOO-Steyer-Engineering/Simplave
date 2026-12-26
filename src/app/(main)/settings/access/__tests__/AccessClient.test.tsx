/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";
import { AreaCreateProvider } from "@/components/shell/AreaCreateContext";
import { ShellCreateMenu } from "@/components/shell/ShellCreateMenu";
import { interpolateMessage } from "@/i18n/interpolate";
import de from "@/i18n/messages/de";
import type { AccessSettingsUrlParams } from "@/lib/settings/access-settings-url";
import type { ManagedUserAdminPageData } from "@/lib/settings/managed-user-admin.types";
import { AccessClient } from "../AccessClient";

function getByPath(obj: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((cur, part) => {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
      return (cur as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

/**
 * Mirrors the real `useT`/`I18nProvider` resolution against the German base
 * locale so components that render real copy (e.g. `ManageRolesDialog`) keep
 * matching accessible names in tests, without hardcoding translated strings
 * that would drift from `de.ts`.
 */
const translateDe = vi.fn((key: string, vars?: Record<string, string | number>): string => {
  const value = getByPath(de, key);
  if (typeof value !== "string") return key;
  return interpolateMessage(value, vars);
});

/** `AppTable` (used by the permission matrix) observes its container for resize; jsdom has no native implementation. */
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

const replace = vi.fn();
const push = vi.fn();
let isMobile = false;
let pathname = "/settings/access";
let search = "userId=u1";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
  usePathname: () => pathname,
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile,
  useSimplaveLayout: () => (isMobile ? "phone" : "desktop"),
  useIsTablet: () => false,
  useShowDayColumn: () => false,
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/ui/resizable", () => ({
  ResizablePanelGroup: ({ children }: { children: ReactNode }) => (
    <div data-slot="resizable-panel-group">{children}</div>
  ),
  ResizablePanel: ({ children }: { children: ReactNode }) => (
    <div data-slot="resizable-panel">{children}</div>
  ),
  ResizableHandle: () => <div data-slot="resizable-handle" />,
}));

vi.mock("@/i18n/useT", () => ({
  useLocale: () => "de-DE",
  useT: () => translateDe,
}));

/**
 * `./actions` are `"use server"` exports that transitively import
 * `server-only` modules (Supabase service client, `next/headers`). The tab
 * components under test call them client-side, so they must be mocked here
 * to keep this suite in the `jsdom` environment without pulling in real
 * server code.
 */
vi.mock("../../modules/tasks/actions", () => ({
  saveTasksModuleSettings: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("../../modules/tasks/status-actions", () => ({
  createTenantTaskStatus: vi.fn().mockResolvedValue({ ok: true }),
  renameTenantTaskStatus: vi.fn().mockResolvedValue({ ok: true }),
  reorderTenantTaskStatuses: vi.fn().mockResolvedValue({ ok: true }),
  deleteTenantTaskStatus: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("../actions", () => ({
  updateManagedUserProfile: vi.fn().mockResolvedValue({ status: "ok" }),
  updateManagedUserEmail: vi.fn().mockResolvedValue({ status: "ok" }),
  setManagedUserSuspended: vi.fn().mockResolvedValue({ status: "ok" }),
  requestManagedUserPasswordRecovery: vi.fn().mockResolvedValue({ status: "ok" }),
  resetManagedUserMfa: vi.fn().mockResolvedValue({ status: "ok" }),
  revokeManagedUserSessions: vi.fn().mockResolvedValue({ status: "ok" }),
  deleteManagedUserAuthAccount: vi.fn().mockResolvedValue({ status: "ok" }),
  assignUserRole: vi.fn().mockResolvedValue({ status: "ok" }),
  removeUserRole: vi.fn().mockResolvedValue({ status: "ok" }),
  setPermissionOverride: vi.fn().mockResolvedValue({ status: "ok" }),
  createTenantRole: vi.fn().mockResolvedValue({ status: "ok" }),
  renameTenantRole: vi.fn().mockResolvedValue({ status: "ok" }),
  deleteTenantRole: vi.fn().mockResolvedValue({ status: "ok" }),
  setRolePermission: vi.fn().mockResolvedValue({ status: "ok" }),
  uploadManagedUserAvatar: vi.fn().mockResolvedValue({ status: "ok" }),
  grantUserTenant: vi.fn().mockResolvedValue({ status: "ok" }),
  revokeUserTenant: vi.fn().mockResolvedValue({ status: "ok" }),
  inviteManagedUserAction: vi.fn().mockResolvedValue({ status: "ok" }),
}));

const data: ManagedUserAdminPageData = {
  actorUserId: "actor-1",
  users: [
    {
      id: "u1",
      displayName: "Anna Becker",
      email: "anna@example.test",
      avatarUrl: null,
      profileActive: true,
      suspended: false,
      roleIds: ["admin"],
      roleNames: ["Administrator"],
      hasRolesManage: true,
      employeeId: null,
      guestOf: null,
    },
    {
      id: "u2",
      displayName: "David Klein",
      email: "david@example.test",
      avatarUrl: null,
      profileActive: true,
      suspended: true,
      roleIds: ["member"],
      roleNames: ["Mitarbeiter"],
      hasRolesManage: false,
      employeeId: null,
      guestOf: null,
    },
  ],
  selectedUser: {
    id: "u1",
    displayName: "Anna Becker",
    email: "anna@example.test",
    avatarUrl: null,
    profileActive: true,
    suspended: false,
    roleIds: ["admin"],
    roleNames: ["Administrator"],
    hasRolesManage: true,
    auth: {
      email: "anna@example.test",
      suspended: false,
      bannedUntil: null,
      lastSignInAt: "2026-07-19T10:00:00.000Z",
    },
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
  },
  roles: [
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
  ],
  employeeFormOptions: null,
};

const params: AccessSettingsUrlParams = {
  userId: "u1",
  tab: "account",
  q: "",
  status: "",
  role: "",
};

function HeaderSlot() {
  return <div>{useShellHeaderInsetRender()}</div>;
}

function renderAccess(
  nextData: ManagedUserAdminPageData = data,
  nextParams: AccessSettingsUrlParams = params,
) {
  return render(
    <AreaCreateProvider grantedPermissions={[]}>
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ShellCreateMenu />
        <AccessClient data={nextData} params={nextParams} />
      </ShellHeaderInsetProvider>
    </AreaCreateProvider>,
  );
}

describe("AccessClient", () => {
  beforeEach(() => {
    isMobile = false;
    pathname = "/settings/access";
    search = "userId=u1";
    replace.mockClear();
    push.mockClear();
    translateDe.mockClear();
  });

  it("renders the desktop master-detail shell with selected user and account tab", () => {
    renderAccess();

    expect(screen.getByRole("listbox", { name: "Benutzer auswählen" })).toBeTruthy();
    expect(
      screen.getByRole("option", { name: /Anna Becker/ }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByRole("button", { name: "Konto" }).hasAttribute("data-active")).toBe(true);
    expect(screen.getAllByText("anna@example.test")).toHaveLength(1);
  });

  it("highlights the loaded desktop fallback without writing it into URL state", () => {
    renderAccess(data, { ...params, userId: "" });

    expect(
      screen.getByRole("option", { name: /Anna Becker/ }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(screen.getByRole("button", { name: "Konto" })).toBeTruthy();
  });

  it("resolves visible access chrome through existing i18n keys", () => {
    renderAccess();

    expect(translateDe).toHaveBeenCalledWith("settings.access.title");
    expect(translateDe).toHaveBeenCalledWith("settings.access.users.statusFilterLabel");
    expect(translateDe).toHaveBeenCalledWith("settings.access.users.roleFilterLabel");
    expect(translateDe).toHaveBeenCalledWith("settings.access.filters.statusAll");
    expect(translateDe).toHaveBeenCalledWith("settings.access.filters.statusActive");
    expect(translateDe).toHaveBeenCalledWith("settings.access.filters.statusSuspended");
    expect(translateDe).toHaveBeenCalledWith("settings.access.filters.roleAll");
    expect(translateDe).toHaveBeenCalledWith("settings.access.roles.none");
    expect(translateDe).toHaveBeenCalledWith("settings.access.filters.title");
    expect(translateDe).toHaveBeenCalledWith("settings.access.tabs.account");
    expect(translateDe).toHaveBeenCalledWith("settings.access.tabs.access");
    expect(translateDe).toHaveBeenCalledWith("settings.access.tabs.tenants");
    expect(translateDe).toHaveBeenCalledWith("settings.access.tabs.security");
    expect(translateDe).toHaveBeenCalledWith("settings.access.tabs.audit");
    expect(translateDe).toHaveBeenCalledWith("settings.access.status.active");
  });

  it("shows the mobile page header search placeholder", () => {
    isMobile = true;
    renderAccess();

    expect(translateDe).toHaveBeenCalledWith("settings.access.users.searchPlaceholder");
  });

  it("counts only active, non-suspended roles managers for client protection hints", () => {
    renderAccess(
      {
        ...data,
        users: data.users.map((user) =>
          user.id === "u2" ? { ...user, hasRolesManage: true, suspended: true } : user,
        ),
      },
      { ...params, tab: "access" },
    );

    expect(
      screen.getByText("Der letzte aktive Administrator kann keine Rollen verlieren."),
    ).toBeTruthy();
  });

  it("writes mouse and keyboard user selections to the URL on the account tab", () => {
    renderAccess();

    const david = screen.getByRole("option", { name: /David Klein/ });
    fireEvent.click(david);
    expect(replace).toHaveBeenLastCalledWith(
      expect.stringContaining("userId=u2"),
      { scroll: false },
    );

    david.focus();
    fireEvent.keyDown(david, { key: "Enter" });
    fireEvent.keyDown(david, { key: " " });
    expect(replace).toHaveBeenCalledTimes(3);
    expect(replace.mock.calls.at(-1)?.[0]).not.toContain("tab=");
  });

  it("moves roving focus with arrow keys and activates the focused option", () => {
    renderAccess();

    const anna = screen.getByRole("option", { name: /Anna Becker/ });
    const david = screen.getByRole("option", { name: /David Klein/ });
    expect(anna.tabIndex).toBe(0);
    expect(david.tabIndex).toBe(-1);

    anna.focus();
    fireEvent.keyDown(anna, { key: "ArrowDown" });
    expect(document.activeElement).toBe(david);
    expect(anna.tabIndex).toBe(-1);
    expect(david.tabIndex).toBe(0);

    fireEvent.keyDown(david, { key: "ArrowUp" });
    expect(document.activeElement).toBe(anna);
    fireEvent.keyDown(anna, { key: "ArrowUp" });
    expect(document.activeElement).toBe(david);
    fireEvent.keyDown(david, { key: "Enter" });

    expect(replace).toHaveBeenLastCalledWith(
      expect.stringContaining("userId=u2"),
      { scroll: false },
    );
  });

  it("moves roving focus to list boundaries with Home and End", () => {
    renderAccess();

    const anna = screen.getByRole("option", { name: /Anna Becker/ });
    const david = screen.getByRole("option", { name: /David Klein/ });
    anna.focus();

    fireEvent.keyDown(anna, { key: "End" });
    expect(document.activeElement).toBe(david);
    fireEvent.keyDown(david, { key: "Home" });
    expect(document.activeElement).toBe(anna);
  });

  it("writes tab changes to the URL", () => {
    renderAccess();

    fireEvent.click(screen.getByRole("button", { name: "Rollen & Rechte" }));

    expect(replace).toHaveBeenCalledWith(
      expect.stringContaining("tab=access"),
      { scroll: false },
    );

    fireEvent.click(screen.getByRole("button", { name: "Mandanten" }));

    expect(replace).toHaveBeenCalledWith(
      expect.stringContaining("tab=tenants"),
      { scroll: false },
    );
  });

  it("opens the invite dialog from the Erstellen menu", () => {
    renderAccess();

    expect(screen.queryByRole("button", { name: "Benutzer hinzufügen" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Erstellen/i }));
    fireEvent.click(screen.getByRole("button", { name: "Benutzer hinzufügen" }));

    expect(screen.getByRole("dialog", { name: "Benutzer hinzufügen" })).toBeTruthy();
  });

  it("does not keep role and assignment settings in the overflow menu", () => {
    renderAccess();

    expect(screen.queryByRole("button", { name: "Globale Aktionen" })).toBeNull();
    expect(screen.queryByRole("dialog", { name: "Rollen verwalten" })).toBeNull();
    expect(screen.queryByRole("dialog", { name: "Aufgaben-Zuweisung" })).toBeNull();
  });

  it("opens the roles sheet from the sidebar roles route", () => {
    pathname = "/settings/access/roles";
    renderAccess();

    const dialog = screen.getByRole("dialog", { name: "Rollen verwalten" });
    expect(dialog).toBeTruthy();
    expect(dialog.getAttribute("data-slot")).toBe("sheet-content");
    expect(dialog.getAttribute("data-fit")).toBe("hug");
  });

  it("opens the task assignment sheet from the sidebar assignment route", () => {
    pathname = "/settings/access/task-assignment";
    renderAccess();

    const dialog = screen.getByRole("dialog", { name: "Aufgaben-Zuweisung" });
    expect(dialog).toBeTruthy();
    expect(dialog.getAttribute("data-slot")).toBe("sheet-content");
    expect(dialog.getAttribute("data-fit")).toBe("hug");
    expect(screen.getByRole("combobox")).toBeTruthy();
  });

  it("opens roles and assignment from list toolbar settings buttons", () => {
    renderAccess();

    fireEvent.click(screen.getByRole("button", { name: "Rollen verwalten" }));
    expect(push).toHaveBeenCalledWith("/settings/access/roles");

    fireEvent.click(screen.getByRole("button", { name: "Aufgaben-Zuweisung" }));
    expect(push).toHaveBeenCalledWith("/settings/access/task-assignment");
  });

  it("opens roles sheet from Admin-Hub section query and closes back to hub", () => {
    pathname = "/company/overview";
    search = "tab=zugriff&section=roles";
    renderAccess();

    expect(screen.getByRole("dialog", { name: "Rollen verwalten" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: translateDe("common.close") }));
    expect(push).toHaveBeenCalledWith("/company/overview?tab=zugriff");
  });

  it("opens status and role filters from one header popover", () => {
    renderAccess();

    expect(document.getElementById("access-status-filter")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    expect(document.getElementById("access-status-filter")).toBeTruthy();
    expect(document.getElementById("access-role-filter")).toBeTruthy();
  });

  it("filters the list from normalized URL parameters", () => {
    renderAccess(data, { ...params, status: "suspended", role: "member" });

    expect(screen.queryByRole("option", { name: /Anna Becker/ })).toBeNull();
    expect(screen.getByRole("option", { name: /David Klein/ })).toBeTruthy();
  });

  it("filters for users without assigned roles", () => {
    const dataWithUnassignedUser: ManagedUserAdminPageData = {
      ...data,
      users: data.users.map((user) =>
        user.id === "u2" ? { ...user, roleIds: [], roleNames: [] } : user,
      ),
    };

    renderAccess(dataWithUnassignedUser, { ...params, role: "__none__" });

    expect(screen.queryByRole("option", { name: /Anna Becker/ })).toBeNull();
    expect(screen.getByRole("option", { name: /David Klein/ })).toBeTruthy();
  });

  it("shows only the mobile detail and clears the URL selection on back", () => {
    isMobile = true;
    renderAccess();

    expect(screen.queryByRole("listbox", { name: "Benutzer auswählen" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Zurück" }));

    expect(replace).toHaveBeenCalledWith("/settings/access", { scroll: false });
  });

  it("shows only the mobile list when no user is selected", () => {
    isMobile = true;
    renderAccess(
      { ...data, selectedUser: null },
      { ...params, userId: "" },
    );

    expect(screen.getByRole("listbox", { name: "Benutzer auswählen" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Konto" })).toBeNull();
  });

  it("shows a valid mobile roving list when userId is set but invalid", () => {
    isMobile = true;
    renderAccess(
      { ...data, selectedUser: null },
      { ...params, userId: "missing-user" },
    );

    const anna = screen.getByRole("option", { name: /Anna Becker/ });
    const david = screen.getByRole("option", { name: /David Klein/ });
    expect(screen.queryByRole("tab", { name: "Konto" })).toBeNull();
    expect(anna.tabIndex).toBe(0);
    expect(david.tabIndex).toBe(-1);
  });
});
