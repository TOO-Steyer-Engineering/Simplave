import { describe, expect, it } from "vitest";
import {
  assertCanWrite,
  filterVisibleCollections,
  isOwnerMember,
  isStage1ItemType,
  mapArchiveUpdateResult,
  mapCollectionRow,
} from "@/lib/work-collections/collection-service";

const owner = "11111111-1111-1111-1111-111111111111";
const other = "22222222-2222-2222-2222-222222222222";

const viewer = (userId: string) => ({
  userId,
  roleIds: [] as string[],
  departmentId: null,
  canManageCollections: false,
});

describe("filterVisibleCollections", () => {
  it("versteckt fremde Sammlungen", () => {
    const rows = [
      { id: "a", name: "Mine", description: null, createdBy: owner, archivedAt: null, projectIds: [] },
      { id: "b", name: "Other", description: null, createdBy: other, archivedAt: null, projectIds: [] },
    ];
    const visible = filterVisibleCollections(
      rows,
      { userId: owner, roleIds: [], departmentId: null, canManageCollections: false },
      { a: [], b: [] },
    );
    expect(visible.map((r) => r.id)).toEqual(["a"]);
  });

  it("blendet archivierte standardmäßig aus", () => {
    const rows = [
      {
        id: "a",
        name: "Active",
        description: null,
        createdBy: owner,
        archivedAt: null,
        projectIds: [],
      },
      {
        id: "b",
        name: "Archived",
        description: null,
        createdBy: owner,
        archivedAt: "2026-09-06T00:00:00.000Z",
        projectIds: [],
      },
    ];
    const visible = filterVisibleCollections(rows, viewer(owner), { a: [], b: [] });
    expect(visible.map((r) => r.id)).toEqual(["a"]);
  });

  it("zeigt archivierte mit includeArchived", () => {
    const rows = [
      {
        id: "a",
        name: "Active",
        description: null,
        createdBy: owner,
        archivedAt: null,
        projectIds: [],
      },
      {
        id: "b",
        name: "Archived",
        description: null,
        createdBy: owner,
        archivedAt: "2026-09-06T00:00:00.000Z",
        projectIds: [],
      },
    ];
    const visible = filterVisibleCollections(rows, viewer(owner), { a: [], b: [] }, {
      includeArchived: true,
    });
    expect(visible.map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("mapCollectionRow", () => {
  it("mappt snake_case DB-Felder auf ListRow", () => {
    expect(
      mapCollectionRow({
        id: "c1",
        name: "Team",
        description: "Beschreibung",
        created_by: owner,
        archived_at: null,
      }),
    ).toEqual({
      id: "c1",
      name: "Team",
      description: "Beschreibung",
      createdBy: owner,
      archivedAt: null,
      projectIds: [],
    });
  });
});

describe("assertCanWrite", () => {
  it("gibt true nur bei write", () => {
    expect(assertCanWrite("write")).toBe(true);
    expect(assertCanWrite("read")).toBe(false);
    expect(assertCanWrite("none")).toBe(false);
  });
});

describe("isOwnerMember", () => {
  it("erkennt Owner-Member", () => {
    expect(
      isOwnerMember("aaa", { granteeType: "user", granteeId: "aaa", permission: "write" }),
    ).toBe(true);
    expect(
      isOwnerMember("aaa", { granteeType: "everyone", granteeId: null, permission: "write" }),
    ).toBe(false);
  });
});

describe("isStage1ItemType (re-export)", () => {
  it("Stufe-1 Item-Typen", () => {
    expect(isStage1ItemType("note")).toBe(true);
    expect(isStage1ItemType("file")).toBe(true);
    expect(isStage1ItemType("mail_message")).toBe(true);
    expect(isStage1ItemType("calendar_event")).toBe(true);
    expect(isStage1ItemType("file_folder")).toBe(false);
    expect(isStage1ItemType("whiteboard")).toBe(false);
  });
});

describe("mapArchiveUpdateResult", () => {
  it("gibt not_found wenn Sammlung fehlt", () => {
    expect(mapArchiveUpdateResult(false, false)).toEqual({ ok: false, error: "not_found" });
    expect(mapArchiveUpdateResult(false, true)).toEqual({ ok: false, error: "not_found" });
  });

  it("gibt update_failed bei Update-Fehler nach gefundener Zeile", () => {
    expect(mapArchiveUpdateResult(true, true)).toEqual({ ok: false, error: "update_failed" });
  });

  it("gibt ok bei erfolgreichem Update", () => {
    expect(mapArchiveUpdateResult(true, false)).toEqual({ ok: true });
  });
});
