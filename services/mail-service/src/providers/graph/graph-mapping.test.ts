import { describe, expect, it } from "vitest";

import {
  mapDeltaItemsToChanges,
  mapWellKnownToRole,
  resolveGraphMailboxRoot,
} from "./graph-mapping.js";

describe("mapWellKnownToRole", () => {
  it("maps Graph well-known names", () => {
    expect(mapWellKnownToRole("inbox")).toBe("inbox");
    expect(mapWellKnownToRole("sentitems")).toBe("sent");
    expect(mapWellKnownToRole("drafts")).toBe("drafts");
    expect(mapWellKnownToRole("deleteditems")).toBe("trash");
    expect(mapWellKnownToRole("junkemail")).toBe("spam");
    expect(mapWellKnownToRole("archive")).toBe("archive");
  });

  it("falls back to custom", () => {
    expect(mapWellKnownToRole("outbox")).toBe("custom");
    expect(mapWellKnownToRole(null)).toBe("custom");
    expect(mapWellKnownToRole(undefined)).toBe("custom");
  });
});

describe("resolveGraphMailboxRoot", () => {
  it("uses /me for personal mailbox", () => {
    expect(resolveGraphMailboxRoot(null)).toBe("/me");
    expect(resolveGraphMailboxRoot(undefined)).toBe("/me");
  });

  it("uses /users/{smtp} for shared mailbox", () => {
    expect(resolveGraphMailboxRoot("team@contoso.com")).toBe("/users/team%40contoso.com");
  });
});

describe("mapDeltaItemsToChanges", () => {
  it("maps added/updated and deleted items", () => {
    const changes = mapDeltaItemsToChanges([
      { id: "m1", isRead: true, flag: { flagStatus: "flagged" }, conversationId: "c1" },
      { id: "m2", "@removed": { reason: "deleted" } },
    ]);
    expect(changes).toEqual([
      {
        kind: "added",
        providerMessageId: "m1",
        isRead: true,
        isFlagged: true,
      },
      { kind: "deleted", providerMessageId: "m2" },
    ]);
  });

  it("treats non-removed items as added for ingest path", () => {
    const changes = mapDeltaItemsToChanges([{ id: "m3", isRead: false }]);
    expect(changes[0]).toMatchObject({ kind: "added", providerMessageId: "m3", isRead: false });
  });
});
