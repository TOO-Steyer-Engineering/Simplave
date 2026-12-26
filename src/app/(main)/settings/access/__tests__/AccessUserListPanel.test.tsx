/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AccessSettingsUrlParams } from "@/lib/settings/access-settings-url";
import type { ManagedUserListItem } from "@/lib/settings/managed-user-admin.types";
import { AccessUserListPanel } from "../AccessUserListPanel";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

function user(overrides: Partial<ManagedUserListItem> = {}): ManagedUserListItem {
  return {
    id: "u1",
    displayName: "Max Mustermann",
    email: "max@example.com",
    avatarUrl: null,
    profileActive: true,
    suspended: false,
    roleIds: ["admin"],
    roleNames: ["admin"],
    hasRolesManage: true,
    employeeId: null,
    guestOf: null,
    ...overrides,
  };
}

const emptyParams: AccessSettingsUrlParams = {
  q: "",
  status: "",
  role: "",
  userId: "",
  tab: "account",
};

describe("AccessUserListPanel", () => {
  it("shows a Mitarbeiter status flag only when the user is linked to an employee", () => {
    render(
      <AccessUserListPanel
        users={[
          user({ id: "linked", employeeId: "emp-1", displayName: "Mit Mitarbeiter" }),
          user({ id: "plain", employeeId: null, displayName: "Ohne Mitarbeiter" }),
        ]}
        params={emptyParams}
        selectedUserId="linked"
        onSelect={() => undefined}
      />,
    );

    expect(screen.getByText("settings.access.users.employeeBadge")).toBeTruthy();
    expect(screen.getByLabelText(/settings.access.users.itemAriaEmployee/)).toBeTruthy();
    expect(screen.queryByLabelText(/Ohne Mitarbeiter.*settings.access.users.itemAriaEmployee/)).toBeNull();
  });

  it("marks guests from another company with a badge and their home company", () => {
    render(
      <AccessUserListPanel
        users={[
          user({ id: "guest", displayName: "Tom Berger", guestOf: { tenantId: "t2", tenantName: "Kanzlei Berger" } }),
          user({ id: "own", displayName: "Maria Krause" }),
        ]}
        params={emptyParams}
        selectedUserId="guest"
        onSelect={() => undefined}
      />,
    );

    expect(screen.getAllByText("settings.access.guest.badge")).toHaveLength(1);
    expect(screen.getByText("settings.access.guest.homeLine")).toBeTruthy();
  });

  it("renders header actions in the list chrome row", () => {
    render(
      <AccessUserListPanel
        users={[user()]}
        params={emptyParams}
        selectedUserId="u1"
        onSelect={() => undefined}
        headerActions={<button type="button">Filter</button>}
      />,
    );

    expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy();
  });
});
