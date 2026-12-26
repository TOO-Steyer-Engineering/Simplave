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

import type { ManagedRole } from "@/lib/settings/managed-user-admin.types";
import { AccessInviteUserDialog } from "../AccessInviteUserDialog";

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
  appToast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) => {
    if (vars) return `${key}:${JSON.stringify(vars)}`;
    return key;
  },
}));

const inviteManagedUserAction = vi.fn();
vi.mock("../actions", () => ({
  inviteManagedUserAction: (...args: unknown[]) => inviteManagedUserAction(...args),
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
    assignmentCount: 0,
    permissionCount: 3,
    grantsRolesManage: false,
  },
];

const onOpenChange = vi.fn();
const onCreated = vi.fn();

function renderDialog() {
  return render(
    <AccessInviteUserDialog
      open
      onOpenChange={onOpenChange}
      roles={roles}
      onCreated={onCreated}
    />,
  );
}

describe("AccessInviteUserDialog", () => {
  beforeEach(() => {
    inviteManagedUserAction.mockReset().mockResolvedValue({
      status: "ok",
      userId: "new-user",
      recoveryLink: "https://example.test/invite",
    });
    onOpenChange.mockReset();
    onCreated.mockReset();
    refresh.mockClear();
    toastSuccess.mockClear();
    toastError.mockClear();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it("validates name, email and role before submitting", async () => {
    renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "settings.access.invite.submit" }));

    expect(screen.getByText("settings.access.errors.display_name_invalid")).toBeTruthy();
    expect(screen.getByText("settings.access.errors.email_invalid")).toBeTruthy();
    expect(screen.getByText("settings.access.errors.role_required")).toBeTruthy();
    expect(inviteManagedUserAction).not.toHaveBeenCalled();
  });

  it("invites a user with a role and shows the copyable invite link", async () => {
    renderDialog();

    fireEvent.change(screen.getByLabelText("settings.access.account.displayNameLabel"), {
      target: { value: "Vendor Admin" },
    });
    fireEvent.change(screen.getByLabelText("settings.access.account.emailLabel"), {
      target: { value: "admin@vendor.test" },
    });
    fireEvent.click(screen.getByRole("combobox", { name: "settings.access.roles.addPlaceholder" }));
    fireEvent.click(await screen.findByRole("option", { name: "Administrator" }));
    fireEvent.click(screen.getByRole("button", { name: "settings.access.invite.submit" }));

    await waitFor(() =>
      expect(inviteManagedUserAction).toHaveBeenCalledWith({
        displayName: "Vendor Admin",
        email: "admin@vendor.test",
        roleIds: ["admin"],
      }),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("new-user"));
    expect(screen.getByText("settings.access.security.recoveryLinkHint")).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("öffnet als rechte Hug-Leiste mit Sheet-Padding", () => {
    renderDialog();

    const sheet = document.querySelector('[data-slot="sheet-content"]');
    expect(sheet?.getAttribute("data-side")).toBe("right");
    expect(sheet?.getAttribute("data-fit")).toBe("hug");
    expect(document.querySelector(".form-dialog-shell")).toBeNull();

    const scroll = document.querySelector(".overflow-y-auto");
    expect(scroll?.className).toMatch(/\bpx-4\b/);
    expect(scroll?.className.split(/\s+/)).not.toContain("p-1");
  });
});
