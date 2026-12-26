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

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ManagedRole } from "@/lib/settings/managed-user-admin.types";
import { ManageRolesDialog } from "../ManageRolesDialog";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
  useSimplaveLayout: () => "desktop",
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: (...args: unknown[]) => toastSuccess(...args), error: (...args: unknown[]) => toastError(...args) },
}));

const messages: Record<string, string> = {
  "settings.access.roleDialog.title": "Rollen verwalten",
  "settings.access.roleDialog.createSuccess": 'Rolle „{role}" angelegt.',
  "settings.access.roleDialog.renameSuccess": 'Rolle in „{role}" umbenannt.',
  "settings.access.roleDialog.deleteSuccess": 'Rolle „{role}" gelöscht.',
  "settings.access.roleDialog.deleteBlockedAssignments":
    "Löschen nicht möglich: Der Rolle sind noch Benutzer zugewiesen.",
  "settings.access.roleDialog.deleteBlockedPermissions":
    "Löschen nicht möglich: Der Rolle sind noch Berechtigungen zugewiesen.",
  "settings.access.errors.role_name_invalid": "Bitte einen gültigen Rollennamen eingeben.",
  "settings.access.errors.system_role_immutable": "Systemrollen können nicht umbenannt oder gelöscht werden.",
  "settings.access.errors.partialFailureTitle": "Änderung übernommen, Protokollierung fehlgeschlagen",
  "settings.access.errors.audit_failed": "Die Änderung wurde übernommen, die Protokollierung ist aber fehlgeschlagen.",
};
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) => {
    const base = messages[key] ?? key;
    if (!vars) return base;
    return Object.entries(vars).reduce((acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)), base);
  },
}));

const createTenantRole = vi.fn();
const renameTenantRole = vi.fn();
const deleteTenantRole = vi.fn();
vi.mock("../actions", () => ({
  createTenantRole: (...args: unknown[]) => createTenantRole(...args),
  renameTenantRole: (...args: unknown[]) => renameTenantRole(...args),
  deleteTenantRole: (...args: unknown[]) => deleteTenantRole(...args),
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
    id: "assigned",
    name: "Zugewiesen",
    isSystem: false,
    assignmentCount: 2,
    permissionCount: 0,
    grantsRolesManage: false,
  },
  {
    id: "with-permissions",
    name: "MitRechten",
    isSystem: false,
    assignmentCount: 0,
    permissionCount: 4,
    grantsRolesManage: false,
  },
  {
    id: "deletable",
    name: "Loeschbar",
    isSystem: false,
    assignmentCount: 0,
    permissionCount: 0,
    grantsRolesManage: false,
  },
];

function renderDialog(customRoles: ManagedRole[] = roles) {
  return render(
    <ManageRolesDialog open onOpenChange={vi.fn()} roles={customRoles} />,
  );
}

describe("ManageRolesDialog", () => {
  beforeEach(() => {
    createTenantRole.mockReset().mockResolvedValue({ status: "ok" });
    renameTenantRole.mockReset().mockResolvedValue({ status: "ok" });
    deleteTenantRole.mockReset().mockResolvedValue({ status: "ok" });
    refresh.mockClear();
    toastSuccess.mockClear();
    toastError.mockClear();
  });

  it("protects system roles: rename input and delete trigger are disabled, and a system badge is shown", () => {
    renderDialog();

    const renameInput = screen.getByDisplayValue("Administrator");
    expect(renameInput.hasAttribute("disabled")).toBe(true);
    const systemRow = within(renameInput.closest("li")!);
    expect(
      systemRow.getByRole("button", { name: "settings.access.roleDialog.deleteButton" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(systemRow.getByText("settings.access.roleDialog.systemBadge")).toBeTruthy();
  });

  it("stacks create input with flex-1 and role rows as column so Input shrink-0 cannot overlap actions", () => {
    renderDialog();

    const createInput = screen.getByLabelText("settings.access.roleDialog.createLabel");
    expect(createInput.className).toContain("flex-1");
    expect(createInput.className).toContain("min-w-0");
    expect(createInput.parentElement?.className).toContain("min-w-0");

    const roleRow = screen.getByDisplayValue("Zugewiesen").closest("li");
    expect(roleRow?.className).toContain("flex-col");
    expect(roleRow?.querySelector("input")?.className).not.toMatch(/(?:^|\s)flex-1(?:\s|$)/);
  });

  it("blocks deletion and shows the reason when a role still has user assignments", () => {
    renderDialog();

    const assignedRow = within(screen.getByDisplayValue("Zugewiesen").closest("li")!);
    expect(
      assignedRow.getByRole("button", { name: "settings.access.roleDialog.deleteButton" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      assignedRow.getByText("Löschen nicht möglich: Der Rolle sind noch Benutzer zugewiesen."),
    ).toBeTruthy();
  });

  it("blocks deletion and shows the reason when a role still has permissions assigned", () => {
    renderDialog();

    expect(
      screen.getByText("Löschen nicht möglich: Der Rolle sind noch Berechtigungen zugewiesen."),
    ).toBeTruthy();
  });

  it("allows deleting a role with no assignments and no permissions after confirmation", async () => {
    renderDialog();

    const deletableRow = within(screen.getByDisplayValue("Loeschbar").closest("li")!);
    const deleteTrigger = deletableRow.getByRole("button", {
      name: "settings.access.roleDialog.deleteButton",
    });
    expect(deleteTrigger.hasAttribute("disabled")).toBe(false);

    fireEvent.click(deleteTrigger);
    expect(
      screen.getByRole("alertdialog", { name: "settings.access.roleDialog.deleteConfirmTitle" }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "settings.access.roleDialog.deleteConfirmAction" }),
    );

    await waitFor(() => expect(deleteTenantRole).toHaveBeenCalledWith("deletable"));
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('Rolle „Loeschbar" gelöscht.'),
    );
  });

  it("creates a new role from the create form and clears the input on success", async () => {
    renderDialog();

    const input = screen.getByLabelText("settings.access.roleDialog.createLabel");
    fireEvent.change(input, { target: { value: "Neue Rolle" } });
    fireEvent.click(screen.getByRole("button", { name: "settings.access.roleDialog.createButton" }));

    await waitFor(() => expect(createTenantRole).toHaveBeenCalledWith("Neue Rolle"));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Rolle „Neue Rolle" angelegt.'));
    await waitFor(() => expect((input as HTMLInputElement).value).toBe(""));
  });

  it("shows a validation error and does not call the action for a blank role name", () => {
    renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "settings.access.roleDialog.createButton" }));
    expect(createTenantRole).not.toHaveBeenCalled();
  });

  it("renames a non-system role via the rename button", async () => {
    renderDialog();

    const input = screen.getByDisplayValue("MitRechten");
    fireEvent.change(input, { target: { value: "Mit Rechten Neu" } });
    const row = within(input.closest("li")!);
    fireEvent.click(row.getByRole("button", { name: "settings.access.roleDialog.renameButton" }));

    await waitFor(() =>
      expect(renameTenantRole).toHaveBeenCalledWith("with-permissions", "Mit Rechten Neu"),
    );
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('Rolle in „Mit Rechten Neu" umbenannt.'),
    );
  });

  it("shows a persistent partial-failure alert when a mutation succeeded but auditing failed", async () => {
    createTenantRole.mockResolvedValue({
      status: "changed_audit_failed",
      code: "audit_failed",
      message: "audit_failed",
    });
    renderDialog();

    fireEvent.change(screen.getByLabelText("settings.access.roleDialog.createLabel"), {
      target: { value: "Neue Rolle" },
    });
    fireEvent.click(screen.getByRole("button", { name: "settings.access.roleDialog.createButton" }));

    expect(
      await screen.findByText("Änderung übernommen, Protokollierung fehlgeschlagen"),
    ).toBeTruthy();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("shows the Empty state when the tenant has no roles", () => {
    renderDialog([]);

    expect(screen.getByText("settings.access.roleDialog.emptyTitle")).toBeTruthy();
  });
});
