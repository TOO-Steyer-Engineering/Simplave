import { describe, expect, it } from "vitest";

import {
  applyLocalFolderUnreadCounts,
  folderUnreadDelta,
  nextFolderUnreadCount,
} from "../folder-unread";

describe("folderUnreadDelta", () => {
  it("dekrementiert beim Lesen und inkrementiert beim Ungelesen-Markieren", () => {
    expect(folderUnreadDelta(false, true)).toBe(-1);
    expect(folderUnreadDelta(true, false)).toBe(1);
    expect(folderUnreadDelta(true, true)).toBe(0);
    expect(folderUnreadDelta(false, false)).toBe(0);
  });
});

describe("nextFolderUnreadCount", () => {
  it("faellt nicht unter 0", () => {
    expect(nextFolderUnreadCount(0, -1)).toBe(0);
    expect(nextFolderUnreadCount(195, -1)).toBe(194);
  });
});

describe("applyLocalFolderUnreadCounts", () => {
  it("ersetzt Graph-Zaehler nur fuer Ordner mit lokalem Count", () => {
    const folders = [
      { id: "inbox", unread_count: 195 },
      { id: "sent", unread_count: 0 },
    ];
    const out = applyLocalFolderUnreadCounts(folders, new Map([["inbox", 3]]));
    expect(out[0]?.unread_count).toBe(3);
    expect(out[1]?.unread_count).toBe(0);
  });
});
