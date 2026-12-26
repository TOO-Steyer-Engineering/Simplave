/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import { AccessUserSecurityTab } from "../AccessUserSecurityTab";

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
  "settings.access.security.suspendSuccess": "Konto gesperrt.",
  "settings.access.security.deleteSuccess": "Auth-Konto gelöscht.",
  "settings.access.errors.auth_delete_blocked":
    "Das Auth-Konto kann nicht gelöscht werden (Abhängigkeiten vorhanden).",
  "settings.access.errors.partialFailureTitle": "Änderung übernommen, Protokollierung fehlgeschlagen",
  "settings.access.errors.audit_failed": "Die Änderung wurde übernommen, die Protokollierung ist aber fehlgeschlagen.",
  "settings.access.security.protectedSelf": "Diese Aktion kann nicht auf das eigene Konto angewendet werden.",
  "settings.access.security.protectedLastManager":
    "Dieser Benutzer ist der letzte aktive Administrator und kann nicht gesperrt oder gelöscht werden.",
};
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) => {
    const base = messages[key] ?? key;
    if (!vars) return base;
    return Object.entries(vars).reduce((acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)), base);
  },
}));

const setManagedUserSuspended = vi.fn();
const deleteManagedUserAuthAccount = vi.fn();
const requestManagedUserPasswordRecovery = vi.fn();
const revokeManagedUserSessions = vi.fn();
const resetManagedUserMfa = vi.fn();
const revokeUserTenant = vi.fn();
vi.mock("../actions", () => ({
  revokeUserTenant: (...args: unknown[]) => revokeUserTenant(...args),
  setManagedUserSuspended: (...args: unknown[]) => setManagedUserSuspended(...args),
  deleteManagedUserAuthAccount: (...args: unknown[]) => deleteManagedUserAuthAccount(...args),
  requestManagedUserPasswordRecovery: (...args: unknown[]) => requestManagedUserPasswordRecovery(...args),
  revokeManagedUserSessions: (...args: unknown[]) => revokeManagedUserSessions(...args),
  resetManagedUserMfa: (...args: unknown[]) => resetManagedUserMfa(...args),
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
  auth: { email: "Anna@Example.TEST", suspended: false, bannedUntil: null, lastSignInAt: null },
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

describe("AccessUserSecurityTab", () => {
  beforeEach(() => {
    setManagedUserSuspended.mockReset().mockResolvedValue({ status: "ok" });
    deleteManagedUserAuthAccount.mockReset().mockResolvedValue({ status: "ok" });
    requestManagedUserPasswordRecovery.mockReset().mockResolvedValue({ status: "ok" });
    revokeManagedUserSessions.mockReset().mockResolvedValue({ status: "ok" });
    resetManagedUserMfa.mockReset().mockResolvedValue({ status: "ok" });
    revokeUserTenant.mockReset().mockResolvedValue({ status: "ok" });
    refresh.mockClear();
    toastSuccess.mockClear();
    toastError.mockClear();
  });

  it("shows only the owner note and access removal for a guest account (B-13)", async () => {
    const guest = {
      ...baseUser,
      guestOf: { tenantId: "tenant-2", tenantName: "Kanzlei Berger" },
    };
    render(<AccessUserSecurityTab user={guest} actorUserId="actor-1" activeRolesManagerCount={5} />);

    expect(screen.getByText("settings.access.guest.ownerTitle")).toBeTruthy();
    for (const hidden of [
      "settings.access.security.recoveryButton",
      "settings.access.security.mfaResetButton",
      "settings.access.security.sessionsButton",
      "settings.access.security.suspendButton",
      "settings.access.security.deleteButton",
    ]) {
      expect(screen.queryByRole("button", { name: hidden })).toBeNull();
    }

    fireEvent.click(screen.getByRole("button", { name: "settings.access.guest.removeButton" }));
    expect(revokeUserTenant).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "settings.access.guest.removeConfirmAction" }),
    );
    await waitFor(() => expect(revokeUserTenant).toHaveBeenCalledWith("u1", "tenant-1"));
  });

  it("requires confirming the suspend action via the AlertDialog before calling the action", async () => {
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="actor-1" activeRolesManagerCount={5} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "settings.access.security.suspendButton" }));
    expect(
      screen.getByRole("alertdialog", { name: "settings.access.security.suspendConfirmTitle" }),
    ).toBeTruthy();
    expect(setManagedUserSuspended).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "settings.access.security.suspendConfirmAction" }),
    );

    await waitFor(() => expect(setManagedUserSuspended).toHaveBeenCalledWith("u1", true));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Konto gesperrt."));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("deletes the user after a single confirmation, without typing the email", async () => {
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="actor-1" activeRolesManagerCount={5} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "settings.access.security.deleteButton" }));
    expect(screen.queryByPlaceholderText("settings.access.security.deleteConfirmPlaceholder")).toBeNull();
    const confirmAction = screen.getByRole("button", {
      name: "settings.access.security.deleteConfirmAction",
    });
    expect(confirmAction.hasAttribute("disabled")).toBe(false);

    fireEvent.click(confirmAction);
    await waitFor(() => expect(deleteManagedUserAuthAccount).toHaveBeenCalledWith("u1"));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });

  it("shows the server error inline in the delete dialog without closing it", async () => {
    deleteManagedUserAuthAccount.mockResolvedValue({
      status: "error",
      code: "auth_delete_blocked",
      message: "auth_delete_blocked",
    });
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="actor-1" activeRolesManagerCount={5} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "settings.access.security.deleteButton" }));
    fireEvent.click(
      screen.getByRole("button", { name: "settings.access.security.deleteConfirmAction" }),
    );

    expect(
      await screen.findByText("Das Auth-Konto kann nicht gelöscht werden (Abhängigkeiten vorhanden)."),
    ).toBeTruthy();
    expect(
      screen.getByRole("alertdialog", { name: "settings.access.security.deleteConfirmTitle" }),
    ).toBeTruthy();
  });

  it("disables suspend and delete for the last active roles manager and shows the reason", () => {
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="someone-else" activeRolesManagerCount={1} />,
    );

    expect(
      screen.getByRole("button", { name: "settings.access.security.suspendButton" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "settings.access.security.deleteButton" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen.getAllByText(
        "Dieser Benutzer ist der letzte aktive Administrator und kann nicht gesperrt oder gelöscht werden.",
      ),
    ).toHaveLength(2);
  });

  it("disables suspend and delete for the acting user's own account", () => {
    render(<AccessUserSecurityTab user={baseUser} actorUserId="u1" activeRolesManagerCount={5} />);

    expect(
      screen.getByRole("button", { name: "settings.access.security.suspendButton" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen.getAllByText("Diese Aktion kann nicht auf das eigene Konto angewendet werden."),
    ).toHaveLength(2);
  });

  it("shows a persistent partial-failure alert when a mutation succeeded but auditing failed", async () => {
    revokeManagedUserSessions.mockResolvedValue({
      status: "changed_audit_failed",
      code: "audit_failed",
      message: "audit_failed",
    });
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="actor-1" activeRolesManagerCount={5} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "settings.access.security.sessionsButton" }));

    expect(
      await screen.findByText("Änderung übernommen, Protokollierung fehlgeschlagen"),
    ).toBeTruthy();
    expect(
      screen.getByText("Die Änderung wurde übernommen, die Protokollierung ist aber fehlgeschlagen."),
    ).toBeTruthy();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(toastError).not.toHaveBeenCalled();
  });

  it("renders the JWT warning alert next to session revocation", () => {
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="actor-1" activeRolesManagerCount={5} />,
    );

    expect(screen.getByText("settings.access.security.jwtWarningTitle")).toBeTruthy();
    expect(screen.getByText("settings.access.security.jwtWarningDescription")).toBeTruthy();
  });

  it("disables the 2FA reset action when MFA is not enrolled", () => {
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="actor-1" activeRolesManagerCount={5} />,
    );

    expect(screen.getByText("settings.access.security.mfaResetInactive")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "settings.access.security.mfaResetButton" }).hasAttribute(
        "disabled",
      ),
    ).toBe(true);
  });

  it("enables 2FA reset when only a pending unverified factor exists", () => {
    render(
      <AccessUserSecurityTab
        user={{ ...baseUser, mfaHasFactors: true }}
        actorUserId="actor-1"
        activeRolesManagerCount={5}
      />,
    );

    expect(screen.getByText("settings.access.security.mfaResetPending")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "settings.access.security.mfaResetButton" }).hasAttribute(
        "disabled",
      ),
    ).toBe(false);
  });

  it("keeps 2FA reset available for the last manager and the acting account", () => {
    render(
      <AccessUserSecurityTab
        user={{ ...baseUser, mfaEnrolled: true, mfaHasFactors: true }}
        actorUserId="u1"
        activeRolesManagerCount={1}
      />,
    );

    expect(screen.getByText("settings.access.security.mfaResetActive")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "settings.access.security.mfaResetButton" }).hasAttribute(
        "disabled",
      ),
    ).toBe(false);
    expect(screen.getByText("settings.access.security.mfaResetSelfHint")).toBeTruthy();
  });

  it("requires confirming 2FA reset before calling the action", async () => {
    render(
      <AccessUserSecurityTab
        user={{ ...baseUser, mfaEnrolled: true, mfaHasFactors: true }}
        actorUserId="actor-1"
        activeRolesManagerCount={5}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "settings.access.security.mfaResetButton" }));
    expect(
      screen.getByRole("alertdialog", { name: "settings.access.security.mfaResetConfirmTitle" }),
    ).toBeTruthy();
    expect(resetManagedUserMfa).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "settings.access.security.mfaResetConfirmAction" }),
    );

    await waitFor(() => expect(resetManagedUserMfa).toHaveBeenCalledWith("u1"));
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("settings.access.security.mfaResetSuccess"),
    );
  });

  it("shows a copyable recovery link after generating password recovery", async () => {
    requestManagedUserPasswordRecovery.mockResolvedValue({
      status: "ok",
      recoveryLink: "https://example.test/api/database/auth/v1/verify?token=abc&type=recovery",
    });
    render(
      <AccessUserSecurityTab user={baseUser} actorUserId="actor-1" activeRolesManagerCount={5} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "settings.access.security.recoveryButton" }));

    expect(screen.queryByText(/token=abc/)).toBeNull();
    expect(
      await screen.findByRole("button", { name: "settings.access.security.recoveryLinkCopy" }),
    ).toBeTruthy();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("settings.access.security.recoverySent"));
  });
});
