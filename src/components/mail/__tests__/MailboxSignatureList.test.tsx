/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { MailboxSignatureDirectoryItem } from "@/lib/mail/mailbox-signature";
import { MailboxSignatureList } from "../MailboxSignatureList";

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

vi.mock("@tiptap/react", () => ({
  useEditor: () => ({
    commands: { setContent: vi.fn() },
    getHTML: () => "<p>Zusatz</p>",
  }),
  EditorContent: () => <div data-testid="mailbox-content-editor" />,
}));
vi.mock("@tiptap/starter-kit", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-link", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-image", () => ({ default: {} }));
vi.mock("@tiptap/extension-table", () => ({ TableKit: { configure: () => ({}) } }));

vi.mock("@/app/(main)/dashboard/mail/signature/mailbox-signature-actions", () => ({
  saveMailboxSignature: vi.fn().mockResolvedValue({ ok: true }),
}));

import { saveMailboxSignature } from "@/app/(main)/dashboard/mail/signature/mailbox-signature-actions";

const viewerShared: MailboxSignatureDirectoryItem = {
  accountId: "acc-view",
  kind: "shared",
  displayName: "Office",
  emailAddress: "office@example.com",
  previewHtml: "<p>preview</p>",
  hasOverride: false,
  canEdit: false,
  editTarget: null,
  templateHtml: "<p>{{user.name}}</p>",
  overrideHtml: null,
  placeholders: { "company.name": "Acme" },
};

const sheetItem: MailboxSignatureDirectoryItem = {
  accountId: "acc-sheet",
  kind: "team",
  displayName: "Team Inbox",
  emailAddress: "team@example.com",
  previewHtml: "<p>team</p>",
  hasOverride: false,
  canEdit: true,
  editTarget: "sheet",
  templateHtml: "<p>{{user.name}}</p>",
  overrideHtml: "",
  placeholders: { "company.name": "Acme", "user.name": "Team Inbox" },
};

const personalItem: MailboxSignatureDirectoryItem = {
  accountId: "acc-personal",
  kind: "personal",
  displayName: "Me",
  emailAddress: "me@example.com",
  previewHtml: "<p>personal</p>",
  hasOverride: false,
  canEdit: true,
  editTarget: "editor",
  templateHtml: "<p>{{user.name}}</p>",
  overrideHtml: null,
  placeholders: { "user.name": "Me" },
};

function renderList(
  items: MailboxSignatureDirectoryItem[],
  onOpenEditor = vi.fn(),
) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <MailboxSignatureList items={items} onOpenEditor={onOpenEditor} />
    </I18nProvider>,
  );
}

describe("MailboxSignatureList", () => {
  it("zeigt leeren Zustand", () => {
    renderList([]);
    expect(screen.getByText(de.settings.mailSignature.listEmpty)).toBeTruthy();
    expect(screen.getByText(de.settings.mailSignature.listEmptyHint)).toBeTruthy();
  });

  it("zeigt Standard-Badge und oeffnet kein Sheet fuer Nicht-Admin", () => {
    renderList([viewerShared]);
    expect(screen.getByText("office@example.com")).toBeTruthy();
    expect(screen.getByText(de.settings.mailSignature.badgeDefault)).toBeTruthy();
    fireEvent.click(screen.getByText("office@example.com"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("oeffnet Sheet ueber Bearbeiten-Button ohne Atlas-Designs", () => {
    renderList([sheetItem]);
    fireEvent.click(
      screen.getByRole("button", { name: de.settings.mailSignature.editMailbox }),
    );
    const dialog = screen.getByRole("dialog", {
      name: de.settings.mailSignature.sheetTitle.replace("{email}", "team@example.com"),
    });
    expect(dialog).toBeTruthy();
    expect(screen.getByText(de.settings.mailSignature.sheetIntro)).toBeTruthy();
    expect(screen.getByText(de.settings.mailSignature.sheetContent)).toBeTruthy();
    expect(screen.getByTestId("mailbox-content-editor")).toBeTruthy();
    expect(screen.queryByText(de.settings.mailSignature.atlasTitle)).toBeNull();
    expect(dialog.className).toContain("sm:max-w-[52rem]");
  });

  it("ruft onOpenEditor fuer persoenliches Konto auf", () => {
    const onOpenEditor = vi.fn();
    renderList([personalItem], onOpenEditor);
    fireEvent.click(
      screen.getByRole("button", { name: de.settings.mailSignature.openEditor }),
    );
    expect(onOpenEditor).toHaveBeenCalledTimes(1);
  });

  it("haelt das Sheet bei Speicherfehler offen", async () => {
    vi.mocked(saveMailboxSignature).mockResolvedValueOnce({ error: "save_failed" });
    renderList([sheetItem]);
    fireEvent.click(
      screen.getByRole("button", { name: de.settings.mailSignature.editMailbox }),
    );

    fireEvent.click(screen.getByRole("button", { name: de.settings.mailSignature.save }));

    expect(await screen.findByText(de.settings.mailSignature.saveFailed)).toBeTruthy();
    expect(
      screen.getByRole("dialog", {
        name: de.settings.mailSignature.sheetTitle.replace("{email}", "team@example.com"),
      }),
    ).toBeTruthy();
  });
});
