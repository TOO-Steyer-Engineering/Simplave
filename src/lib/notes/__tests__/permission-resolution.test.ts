import { describe, expect, it } from "vitest";
import { PERMISSION_CASES } from "@/lib/notes/permission-cases";
import {
  resolveFolderPermission,
  resolveNotePermission,
} from "@/lib/notes/permission-resolution";

describe("resolveNotePermission", () => {
  for (const testCase of PERMISSION_CASES) {
    it(testCase.name, () => {
      expect(resolveNotePermission(testCase.note, testCase.viewer, testCase.shares)).toBe(
        testCase.expected,
      );
    });
  }
});

describe("resolveFolderPermission", () => {
  const viewer = {
    userId: "22222222-2222-2222-2222-222222222222",
    roleIds: [],
    departmentId: null,
    canManageNotes: false,
  };
  const folder = {
    id: "66666666-6666-6666-6666-666666666666",
    scope: "company" as const,
    ownerId: "11111111-1111-1111-1111-111111111111",
    ancestorIds: ["55555555-5555-5555-5555-555555555555"],
  };

  it("gibt dem Eigentuemer Schreibrecht", () => {
    expect(
      resolveFolderPermission(folder, { ...viewer, userId: folder.ownerId! }, []),
    ).toBe("write");
  });

  it("erbt die Freigabe eines Vorfahren", () => {
    expect(
      resolveFolderPermission(folder, viewer, [
        {
          targetType: "folder",
          targetId: "55555555-5555-5555-5555-555555555555",
          granteeType: "everyone",
          granteeId: null,
          permission: "read",
        },
      ]),
    ).toBe("read");
  });

  it("ignoriert Freigaben, die an Notizen haengen", () => {
    expect(
      resolveFolderPermission(folder, viewer, [
        {
          targetType: "note",
          targetId: "77777777-7777-7777-7777-777777777777",
          granteeType: "everyone",
          granteeId: null,
          permission: "write",
        },
      ]),
    ).toBe("none");
  });
});
