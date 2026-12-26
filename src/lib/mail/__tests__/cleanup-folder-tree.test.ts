import { describe, expect, it } from "vitest";

import type { MailFolder } from "@/lib/mail/types";
import {
  buildMailCleanupFolderTree,
  flattenVisibleCleanupFolders,
} from "../cleanup-folder-tree";

function folder(overrides: Partial<MailFolder> & { id: string; name: string }): MailFolder {
  return {
    account_id: "acc-1",
    parent_id: null,
    role: "custom",
    unread_count: 0,
    total_count: 0,
    is_selectable: true,
    ...overrides,
  };
}

describe("buildMailCleanupFolderTree", () => {
  it("haengt Kinder unter ihren Elternordner und setzt die Tiefe", () => {
    const tree = buildMailCleanupFolderTree([
      folder({ id: "inbox", name: "Inbox", role: "inbox" }),
      folder({ id: "child", name: "ApaThai", parent_id: "inbox" }),
    ]);

    expect(tree).toHaveLength(1);
    expect(tree[0].folder.id).toBe("inbox");
    expect(tree[0].depth).toBe(0);
    expect(tree[0].children.map((n) => n.folder.id)).toEqual(["child"]);
    expect(tree[0].children[0].depth).toBe(1);
  });

  it("sortiert Inbox vor anderen Geschwistern, dann nach Name", () => {
    const tree = buildMailCleanupFolderTree([
      folder({ id: "z", name: "Zebra" }),
      folder({ id: "inbox", name: "Inbox", role: "inbox" }),
      folder({ id: "a", name: "Anker" }),
    ]);

    expect(tree.map((n) => n.folder.id)).toEqual(["inbox", "a", "z"]);
  });

  it("legt verwaiste Ordner an die Wurzel", () => {
    const tree = buildMailCleanupFolderTree([
      folder({ id: "orphan", name: "Orphan", parent_id: "missing" }),
    ]);

    expect(tree.map((n) => n.folder.id)).toEqual(["orphan"]);
    expect(tree[0].depth).toBe(0);
  });

  it("bricht Zyklen auf, damit kein Knoten in sich selbst haengt", () => {
    const tree = buildMailCleanupFolderTree([
      folder({ id: "a", name: "A", parent_id: "b" }),
      folder({ id: "b", name: "B", parent_id: "a" }),
    ]);

    expect(tree).toHaveLength(2);
    expect(tree.flatMap((n) => n.children)).toHaveLength(0);
  });
});

describe("flattenVisibleCleanupFolders", () => {
  it("blendet Nachfahren eingeklappter Ordner aus", () => {
    const tree = buildMailCleanupFolderTree([
      folder({ id: "inbox", name: "Inbox", role: "inbox" }),
      folder({ id: "child", name: "ApaThai", parent_id: "inbox" }),
      folder({ id: "grand", name: "Rechnungen", parent_id: "child" }),
    ]);

    const all = flattenVisibleCleanupFolders(tree, new Set());
    expect(all.map((n) => n.folder.id)).toEqual(["inbox", "child", "grand"]);

    const collapsed = flattenVisibleCleanupFolders(tree, new Set(["inbox"]));
    expect(collapsed.map((n) => n.folder.id)).toEqual(["inbox"]);
  });
});
