/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import { AccessUserAccountTab } from "../AccessUserAccountTab";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh }),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: (...args: unknown[]) => toastSuccess(...args), error: (...args: unknown[]) => toastError(...args) },
}));

const messages: Record<string, string> = {
  "settings.access.account.displayNameSaved": "Anzeigename gespeichert.",
  "settings.access.account.emailSaved": "E-Mail-Adresse aktualisiert.",
  "settings.access.account.employeeTitle": "Mitarbeiterstammdaten",
  "settings.access.account.employeeDescription":
    "Vollständige Personaldaten werden in der HR-Mitarbeiterverwaltung gepflegt.",
  "settings.access.account.employeeLink": "Mitarbeiter öffnen",
  "settings.access.account.employeeCreate": "Als Mitarbeiter anlegen",
  "settings.access.account.employeeCreateDescription":
    "Für dieses Benutzerkonto existiert noch kein Mitarbeiter-Datensatz.",
  "settings.access.errors.email_invalid": "Bitte eine gültige E-Mail-Adresse eingeben.",
  "settings.access.errors.partialFailureTitle": "Änderung übernommen, Protokollierung fehlgeschlagen",
  "settings.access.errors.audit_failed": "Die Änderung wurde übernommen, die Protokollierung ist aber fehlgeschlagen.",
  "settings.access.account.uploadAvatar": "Profilbild hochladen",
  "settings.access.account.avatarSaved": "Profilbild aktualisiert.",
  "nav.account.avatarMaxSize": "Maximal 1 Megabyte.",
};
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => messages[key] ?? key,
}));

const updateManagedUserProfile = vi.fn();
const updateManagedUserEmail = vi.fn();
const uploadManagedUserAvatar = vi.fn();
vi.mock("../actions", () => ({
  updateManagedUserProfile: (...args: unknown[]) => updateManagedUserProfile(...args),
  updateManagedUserEmail: (...args: unknown[]) => updateManagedUserEmail(...args),
  uploadManagedUserAvatar: (...args: unknown[]) => uploadManagedUserAvatar(...args),
}));

vi.mock("@/components/hr/EmployeeFormDialog", () => ({
  EmployeeFormDialog: ({
    open,
    linkUserId,
  }: {
    open: boolean;
    linkUserId?: string;
  }) => (open ? <div data-testid="employee-create-dialog">link:{linkUserId}</div> : null),
}));

const baseUser: ManagedUserDetail = {
  id: "u1",
  displayName: "Anna Becker",
  email: "anna@example.test",
  avatarUrl: null,
  profileActive: true,
  suspended: false,
  roleIds: [],
  roleNames: [],
  hasRolesManage: false,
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

describe("AccessUserAccountTab", () => {
  beforeEach(() => {
    updateManagedUserProfile.mockReset().mockResolvedValue({ status: "ok" });
    updateManagedUserEmail.mockReset().mockResolvedValue({ status: "ok" });
    uploadManagedUserAvatar.mockReset().mockResolvedValue({ status: "ok" });
    refresh.mockClear();
    toastSuccess.mockClear();
    toastError.mockClear();
  });

  it("keeps display-name and email save buttons disabled until their own field is dirty", () => {
    render(<AccessUserAccountTab user={baseUser} />);

    const saveName = screen.getByRole("button", { name: "settings.access.account.displayNameSave" });
    const saveEmail = screen.getByRole("button", { name: "settings.access.account.emailSave" });
    expect(saveName.hasAttribute("disabled")).toBe(true);
    expect(saveEmail.hasAttribute("disabled")).toBe(true);

    fireEvent.change(screen.getByLabelText("settings.access.account.displayNameLabel"), {
      target: { value: "Anna Neu" },
    });

    expect(saveName.hasAttribute("disabled")).toBe(false);
    expect(saveEmail.hasAttribute("disabled")).toBe(true);
  });

  it("submits only the display-name action when saving the name, not the email action", async () => {
    render(<AccessUserAccountTab user={baseUser} />);

    fireEvent.change(screen.getByLabelText("settings.access.account.displayNameLabel"), {
      target: { value: "Anna Neu" },
    });
    fireEvent.click(screen.getByRole("button", { name: "settings.access.account.displayNameSave" }));

    await waitFor(() =>
      expect(updateManagedUserProfile).toHaveBeenCalledWith("u1", { displayName: "Anna Neu" }),
    );
    expect(updateManagedUserEmail).not.toHaveBeenCalled();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Anzeigename gespeichert."));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("shows a field error and does not call the action for an invalid email", async () => {
    render(<AccessUserAccountTab user={baseUser} />);

    // "test@localhost" passes the browser's native `type="email"` constraint
    // (no TLD required) but fails our stricter `EMAIL_PATTERN`, so this
    // exercises the custom validation path instead of being blocked by
    // native HTML5 validation before the submit handler ever runs.
    fireEvent.change(screen.getByLabelText("settings.access.account.emailLabel"), {
      target: { value: "test@localhost" },
    });
    fireEvent.click(screen.getByRole("button", { name: "settings.access.account.emailSave" }));

    expect(await screen.findByText("Bitte eine gültige E-Mail-Adresse eingeben.")).toBeTruthy();
    expect(updateManagedUserEmail).not.toHaveBeenCalled();
  });

  it("surfaces a server error toast and inline message without refreshing", async () => {
    updateManagedUserEmail.mockResolvedValue({
      status: "error",
      code: "auth_email_update_failed",
      message: "auth_email_update_failed",
    });
    render(<AccessUserAccountTab user={baseUser} />);

    fireEvent.change(screen.getByLabelText("settings.access.account.emailLabel"), {
      target: { value: "new@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "settings.access.account.emailSave" }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows a persistent partial-failure alert when the mutation succeeded but auditing failed", async () => {
    updateManagedUserProfile.mockResolvedValue({
      status: "changed_audit_failed",
      code: "audit_failed",
      message: "audit_failed",
    });
    render(<AccessUserAccountTab user={baseUser} />);

    fireEvent.change(screen.getByLabelText("settings.access.account.displayNameLabel"), {
      target: { value: "Anna Neu" },
    });
    fireEvent.click(screen.getByRole("button", { name: "settings.access.account.displayNameSave" }));

    expect(
      await screen.findByText("Änderung übernommen, Protokollierung fehlgeschlagen"),
    ).toBeTruthy();
    expect(
      screen.getByText("Die Änderung wurde übernommen, die Protokollierung ist aber fehlgeschlagen."),
    ).toBeTruthy();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(toastError).not.toHaveBeenCalled();
  });

  it("hides master-data open link and offers create employee when the user has no employee", () => {
    render(<AccessUserAccountTab user={baseUser} />);

    expect(screen.getByText("Mitarbeiterstammdaten")).toBeTruthy();
    expect(
      screen.getByText("Für dieses Benutzerkonto existiert noch kein Mitarbeiter-Datensatz."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mitarbeiter öffnen" })).toBeNull();
    expect(screen.getByRole("button", { name: "Als Mitarbeiter anlegen" })).toBeTruthy();
  });

  it("opens the employee create modal linked to the access user", () => {
    render(<AccessUserAccountTab user={baseUser} />);

    fireEvent.click(screen.getByRole("button", { name: "Als Mitarbeiter anlegen" }));

    expect(screen.getByTestId("employee-create-dialog").textContent).toBe("link:u1");
  });

  it("shows master-data open link when the user is already an employee", () => {
    render(<AccessUserAccountTab user={{ ...baseUser, employeeId: "emp-9" }} />);

    expect(screen.getByText("Mitarbeiterstammdaten")).toBeTruthy();
    const openEmployee = screen.getByRole("button", { name: "Mitarbeiter öffnen" });
    expect(openEmployee.getAttribute("href")).toBe(
      "/dashboard/hr/hr-core-employees?employee=emp-9",
    );
    expect(screen.queryByRole("button", { name: "Als Mitarbeiter anlegen" })).toBeNull();
  });

  it("lets an admin pick a profile image from the account avatar field", () => {
    render(<AccessUserAccountTab user={baseUser} />);

    const trigger = screen.getByRole("button", { name: "Profilbild hochladen" });
    const input = document.querySelector<HTMLInputElement>(
      'input[type="file"][accept="image/jpeg,image/png,image/webp"]',
    );

    expect(input).toBeTruthy();
    expect(input?.hidden).toBe(true);

    const click = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => undefined);
    fireEvent.click(trigger);
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it("uploads the selected image for the managed user", async () => {
    render(<AccessUserAccountTab user={baseUser} />);

    const file = new File([new Uint8Array([1, 2, 3])], "photo.png", { type: "image/png" });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(uploadManagedUserAvatar).toHaveBeenCalledTimes(1));
    const [userId, formData] = uploadManagedUserAvatar.mock.calls[0] as [string, FormData];
    expect(userId).toBe("u1");
    expect(formData.get("avatar")).toBe(file);
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Profilbild aktualisiert."));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});
