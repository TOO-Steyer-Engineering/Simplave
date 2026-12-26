import { describe, expect, it, vi } from "vitest";

import { buildMailMessageContextActions } from "@/lib/mail/use-mail-message-context-actions";
import type { MailFolder, MailMessageListItem, MailTag } from "@/lib/mail/types";

const message = {
  id: "m1",
  account_id: "acc1",
  subject: "Angebot",
  is_read: false,
  is_flagged: false,
  folder_id: "f1",
  categories: ["Wichtig"],
} as unknown as MailMessageListItem;

const folders = [
  { id: "f1", account_id: "acc1", name: "Posteingang", role: "inbox" },
  { id: "f2", account_id: "acc1", name: "Archiv", role: "archive" },
] as unknown as MailFolder[];

const tags = [
  { id: "t1", name: "Wichtig" },
  { id: "t2", name: "Später" },
] as unknown as MailTag[];

function build(overrides: Partial<Parameters<typeof buildMailMessageContextActions>[0]> = {}) {
  return buildMailMessageContextActions({
    message,
    folders,
    tags,
    hasTaskContext: true,
    t: (key: string) => key,
    onReply: vi.fn(),
    onPatch: vi.fn(),
    onMove: vi.fn(),
    onToggleTag: vi.fn(),
    onCreateTask: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  });
}

function byId(actions: ReturnType<typeof build>, id: string) {
  return actions.find((a) => a.id === id);
}

describe("buildMailMessageContextActions", () => {
  it("offers mark-as-read for an unread message", () => {
    expect(byId(build(), "read")!.label).toBe("mail.markRead");
  });

  it("offers mark-as-unread for a read message", () => {
    const read = { ...message, is_read: true } as MailMessageListItem;
    expect(byId(build({ message: read }), "read")!.label).toBe("mail.markUnread");
  });

  it("checks tags that are set on the message", () => {
    const children = byId(build(), "tags")!.children!;
    expect(children.find((c) => c.id === "tag:Wichtig")!.checked).toBe(true);
    expect(children.find((c) => c.id === "tag:Später")!.checked).toBe(false);
  });

  it("disables and checks the folder the message already sits in", () => {
    const children = byId(build(), "move")!.children!;
    expect(children.find((c) => c.id === "move:f1")!.disabled).toBe(true);
    expect(children.find((c) => c.id === "move:f1")!.checked).toBe(true);
    expect(children.find((c) => c.id === "move:f2")!.disabled).toBe(false);
    expect(children.find((c) => c.id === "move:f2")!.checked).toBe(false);
  });

  it("uses the shared mail.flag / mail.unflag keys, not contextMenu duplicates", () => {
    expect(byId(build(), "flag")!.label).toBe("mail.flag");
    const flagged = { ...message, is_flagged: true } as MailMessageListItem;
    expect(byId(build({ message: flagged }), "flag")!.label).toBe("mail.unflag");
  });

  it("resolves archive to the account's own archive folder", () => {
    const onMove = vi.fn();
    const archive = byId(build({ onMove }), "archive")!;
    expect(archive.hidden).toBeFalsy();
    archive.onSelect?.();
    expect(onMove).toHaveBeenCalledWith("f2");
  });

  it("hides archive when the message's account has no archive folder", () => {
    const otherAccountFolders = [
      { id: "f3", account_id: "acc2", name: "Posteingang", role: "inbox" },
    ] as unknown as MailFolder[];
    const noArchiveAccount = { ...message, account_id: "acc2" } as MailMessageListItem;
    const archive = byId(
      build({ message: noArchiveAccount, folders: otherAccountFolders }),
      "archive",
    )!;
    expect(archive.hidden).toBe(true);
  });

  it("hides the task action without a task context", () => {
    expect(byId(build({ hasTaskContext: false }), "task")!.hidden).toBe(true);
  });

  it("marks delete as destructive", () => {
    expect(byId(build(), "delete")!.variant).toBe("destructive");
  });
});
