/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { MailAccount, MailFolder } from "@/lib/mail/types";

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

import { MailboxNav } from "../MailboxNav";

function account(overrides: Partial<MailAccount>): MailAccount {
  return {
    id: "acc-personal",
    kind: "personal",
    provider: "microsoft365_graph",
    display_name: "",
    email_address: "max@example.com",
    sync_enabled: true,
    sync_mode: "push",
    status: "active",
    last_error: null,
    last_sync_at: null,
    ...overrides,
  };
}

const noop = () => undefined;

function renderNav(accounts: MailAccount[]) {
  return render(
    <MailboxNav
      accounts={accounts}
      folders={[]}
      selectedFolderId={null}
      onSelectFolder={noop}
      onMarkFolderRead={noop}
      onSyncAccount={noop}
    />,
  );
}

describe("MailboxNav shared mailbox icon", () => {
  it("shows a shared icon immediately before the accordion chevron", () => {
    renderNav([
      account({
        id: "acc-shared",
        kind: "shared",
        email_address: "office@example.com",
      }),
    ]);

    const trigger = screen.getByRole("button", {
      name: /office@example.com/,
    });
    expect(trigger.textContent).toContain("mail.settings.kindShared");

    const sharedLabel = trigger.querySelector(".sr-only");
    const chevron = trigger.querySelector("[data-slot='accordion-trigger-icon']");
    expect(sharedLabel).not.toBeNull();
    expect(chevron).not.toBeNull();
    expect(sharedLabel?.parentElement?.nextElementSibling).toBe(chevron);
  });

  it("does not show a shared icon on a personal mailbox", () => {
    renderNav([account({ kind: "personal" })]);

    const trigger = screen.getByRole("button", {
      name: /max@example.com/,
    });
    expect(trigger.textContent).not.toContain("mail.settings.kindShared");
    expect(trigger.querySelector(".sr-only")).toBeNull();
  });

  it("bietet Postfach aufräumen direkt unter Mailkonten verwalten", () => {
    renderNav([account({ kind: "personal" })]);

    const settings = screen.getByRole("link", { name: "mail.goToSettings" });
    const cleanup = screen.getByRole("link", { name: "mail.settings.cleanupTitle" });
    expect(cleanup.getAttribute("href")).toBe("/dashboard/mail/settings#cleanup");
    expect(settings.compareDocumentPosition(cleanup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("legt Neue E-Mail nicht mehr als Nav-Button an", () => {
    renderNav([account({ kind: "personal" })]);
    expect(screen.queryByRole("button", { name: "mail.compose" })).toBeNull();
  });

  it("hebt Postfach-Überschriften fett und mit Abstand zum vorherigen Konto hervor", () => {
    renderNav([
      account({ id: "a", email_address: "a@example.com" }),
      account({
        id: "b",
        display_name: "Office",
        email_address: "office@example.com",
        kind: "team",
      }),
    ]);

    const trigger = screen.getByRole("button", { name: /office@example.com/ });
    expect(trigger.className).toContain("font-semibold");
    expect(trigger.className).toContain("text-foreground");
    expect(trigger.closest("[data-slot='accordion-item']")?.className).toContain("mt-3");
  });

  it("zeigt Anzeigename und Adresse ohne Verdopplung", () => {
    renderNav([
      account({
        display_name: "Max Mustermann",
        email_address: "max@example.com",
      }),
    ]);

    expect(
      screen.getByRole("button", { name: /Max Mustermann — max@example.com/ }),
    ).toBeTruthy();
  });

  it("zeigt Alle Konten, wenn zwei Posteingänge existieren", () => {
    const inbox = (id: string, accountId: string, unread: number): MailFolder => ({
      id,
      account_id: accountId,
      parent_id: null,
      role: "inbox",
      name: "Inbox",
      unread_count: unread,
      total_count: unread,
      is_selectable: true,
    });
    render(
      <MailboxNav
        accounts={[
          account({ id: "a", email_address: "a@example.com" }),
          account({ id: "b", email_address: "b@example.com" }),
        ]}
        folders={[inbox("in-a", "a", 2), inbox("in-b", "b", 3)]}
        selectedFolderId={null}
        onSelectFolder={noop}
        onMarkFolderRead={noop}
        onSyncAccount={noop}
      />,
    );

    const unified = screen.getByRole("button", { name: /mail\.unifiedInbox/ });
    expect(unified.textContent).toContain("5");
  });
});
