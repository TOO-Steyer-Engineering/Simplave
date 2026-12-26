/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ManagedUserAuditEntry } from "@/lib/settings/managed-user-admin.types";
import { AccessUserAuditTab } from "../AccessUserAuditTab";

const messages: Record<string, string> = {
  "settings.access.audit.emptyTitle": "Keine Aktivitäten",
  "settings.access.audit.emptyDescription":
    "Für dieses Konto liegen noch keine protokollierten Änderungen vor.",
  "settings.access.audit.title": "Aktivitätsprotokoll",
  "settings.access.audit.statusTitle": "Kontostatus",
  "settings.access.audit.lastSignIn": "Letzte Anmeldung",
  "settings.access.audit.never": "Noch nie",
  "settings.access.audit.twoFactor": "Zwei-Faktor-Authentifizierung",
  "settings.access.audit.twoFactorActiveSince": "Aktiv seit {date}",
  "settings.access.audit.twoFactorInactive": "Nicht eingerichtet",
  "settings.access.audit.actorUnknown": "Unbekannt",
  "settings.access.audit.actorLabel": "Ausgeführt von: {actor}",
  "settings.access.audit.actions.managed_user.profile_updated": "Profil aktualisiert",
  "settings.access.audit.actions.managed_user.role_assigned": "Rolle zugewiesen",
  "settings.access.audit.actions.managed_user.mfa_enrolled": "2FA eingerichtet",
  "settings.access.audit.fields.roleName": "Rolle",
  "settings.access.audit.fields.displayName": "Anzeigename",
  "settings.access.audit.fields.factorType": "Faktor-Typ",
  "common.yes": "Ja",
  "common.no": "Nein",
};
vi.mock("@/i18n/useT", () => ({
  useLocale: () => "de-DE",
  useT: () => (key: string, vars?: Record<string, string | number>) => {
    const base = messages[key] ?? key;
    if (!vars) return base;
    return Object.entries(vars).reduce((acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)), base);
  },
}));

describe("AccessUserAuditTab", () => {
  it("shows the Empty state when there are no audit entries", () => {
    render(<AccessUserAuditTab entries={[]} />);

    expect(screen.getByText("Keine Aktivitäten")).toBeTruthy();
    expect(
      screen.getByText("Für dieses Konto liegen noch keine protokollierten Änderungen vor."),
    ).toBeTruthy();
  });

  it("renders account status summary with last sign-in and 2FA", () => {
    render(
      <AccessUserAuditTab
        entries={[]}
        lastSignInAt="2026-07-19T10:00:00.000Z"
        mfaEnrolled
        mfaEnrolledAt="2026-06-01T08:30:00.000Z"
      />,
    );

    expect(screen.getByText("Kontostatus")).toBeTruthy();
    expect(screen.getByText("19.07.2026, 10:00")).toBeTruthy();
    expect(screen.getByText("Aktiv seit 01.06.2026, 08:30")).toBeTruthy();
  });

  it("renders only safe primitive change values without leaking raw objects", () => {
    const entries: ManagedUserAuditEntry[] = [
      {
        id: "a1",
        actorUserId: "actor-1",
        actorDisplayName: "Bob Admin",
        action: "managed_user.profile_updated",
        changes: { displayName: "Anna Neu", suspended: false, previousEmail: null, retries: 2 },
        createdAt: "2026-07-19T10:00:00.000Z",
      },
    ];

    render(<AccessUserAuditTab entries={entries} />);

    expect(screen.getByText("Profil aktualisiert")).toBeTruthy();
    expect(screen.getByText("Ausgeführt von: Bob Admin")).toBeTruthy();
    expect(screen.getByText("Anna Neu")).toBeTruthy();
    expect(screen.getByText("Nein")).toBeTruthy();
    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.queryByText("[object Object]")).toBeNull();
    expect(screen.getByText("19.07.2026, 10:00")).toBeTruthy();
  });

  it("shows role names instead of raw role ids", () => {
    const entries: ManagedUserAuditEntry[] = [
      {
        id: "a3",
        actorUserId: "actor-1",
        actorDisplayName: "Bob Admin",
        action: "managed_user.role_assigned",
        changes: { roleId: "6d96334f-310f-43f5-a2c5-919e41ffaa7e", roleName: "Administrator" },
        createdAt: "2026-07-19T10:00:00.000Z",
      },
    ];

    render(<AccessUserAuditTab entries={entries} />);

    expect(screen.getByText("Rolle zugewiesen")).toBeTruthy();
    expect(screen.getByText("Administrator")).toBeTruthy();
    expect(screen.queryByText("6d96334f-310f-43f5-a2c5-919e41ffaa7e")).toBeNull();
  });

  it("falls back to the actor id label when no display name is known", () => {
    const entries: ManagedUserAuditEntry[] = [
      {
        id: "a2",
        actorUserId: null,
        actorDisplayName: null,
        action: "managed_user.unknown_future_action",
        changes: {},
        createdAt: "2026-07-19T10:00:00.000Z",
      },
    ];

    render(<AccessUserAuditTab entries={entries} />);

    expect(screen.getByText("managed_user.unknown_future_action")).toBeTruthy();
    expect(screen.getByText("Ausgeführt von: Unbekannt")).toBeTruthy();
  });
});
