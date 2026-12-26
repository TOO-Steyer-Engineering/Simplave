import { describe, expect, it } from "vitest";

import type { MailFolder } from "@/lib/mail/types";
import {
  accountOriginLabel,
  buildUnifiedFolderRows,
  parseUnifiedFolderId,
  unifiedFolderId,
} from "@/lib/mail/unified-mailbox";

function folder(partial: Pick<MailFolder, "id" | "account_id" | "role"> & Partial<MailFolder>): MailFolder {
  return {
    parent_id: null,
    name: partial.role,
    unread_count: 0,
    total_count: 0,
    is_selectable: true,
    ...partial,
  };
}

describe("unified mailbox", () => {
  it("builds a shared inbox only when two accounts have that role", () => {
    const rows = buildUnifiedFolderRows([
      folder({ id: "a-in", account_id: "a", role: "inbox", unread_count: 4 }),
      folder({ id: "b-in", account_id: "b", role: "inbox", unread_count: 1 }),
      folder({ id: "a-sent", account_id: "a", role: "sent" }),
    ]);

    expect(rows.map((row) => row.role)).toEqual(["inbox"]);
    expect(rows[0]?.id).toBe(unifiedFolderId("inbox"));
    expect(rows[0]?.unreadCount).toBe(5);
    expect(rows[0]?.folderIds).toEqual(["a-in", "b-in"]);
  });

  it("zeigt den Namen vor dem @ als Kontokennzeichen", () => {
    expect(accountOriginLabel("office@example.com")).toBe("Office");
    expect(accountOriginLabel("max.mustermann@example.com")).toBe("Max Mustermann");
    expect(accountOriginLabel("")).toBe("");
  });

  it("parses only known unified folder ids", () => {
    expect(parseUnifiedFolderId("unified:inbox")).toBe("inbox");
    expect(parseUnifiedFolderId("unified:calendar")).toBeNull();
    expect(parseUnifiedFolderId("folder-1")).toBeNull();
  });
});
