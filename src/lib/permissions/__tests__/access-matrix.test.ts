import { describe, expect, it } from "vitest";
import {
  ACCESS_MATRIX_LEVELS,
  ACCESS_MATRIX_ROWS,
  ACCESS_MODULES,
  accessForModule,
  accessMatrixCellLevels,
  modulePermissionKey,
} from "@/lib/permissions/access-matrix";

describe("ACCESS_MATRIX_ROWS", () => {
  it("folgt dem Sidebar-Baum: Alltag-Kinder, dann Akquise statt Vertrieb", () => {
    const ids = ACCESS_MATRIX_ROWS.map((row) =>
      row.type === "group" ? `group:${row.id}` : row.module.id,
    );

    expect(ids).toEqual([
      "group:alltag",
      "mail",
      "calendar",
      "notifications",
      "notes",
      "collections",
      "files",
      "chat",
      "crm",
      "projects",
      "finance",
      "inventory",
      "hr",
      "documents.platform",
    ]);

    const crm = ACCESS_MATRIX_ROWS.find((row) => row.type === "module" && row.module.id === "crm");
    expect(crm?.type === "module" && crm.module.labelKey).toBe("nav.crm");
    expect(ACCESS_MODULES.some((mod) => mod.labelKey === "settings.access.modules.crm")).toBe(
      false,
    );
  });

  it("stellt Interne Nachrichten nur als write dar, in der Write-Spalte", () => {
    const notifications = ACCESS_MODULES.find((mod) => mod.id === "notifications");
    expect(notifications?.levels).toEqual(["write"]);
    expect(ACCESS_MATRIX_LEVELS).toEqual(["read", "write", "manage"]);
    expect(accessMatrixCellLevels(notifications!)).toEqual([null, "write", null]);
  });

  it("mappt Chat auf chat.use in der Write-Spalte", () => {
    const chat = ACCESS_MODULES.find((mod) => mod.id === "chat");
    expect(chat?.levels).toEqual(["write"]);
    expect(modulePermissionKey("chat", "write", chat?.levelKeys)).toBe("chat.use");
    expect(
      accessForModule(
        [
          {
            permission_key: "chat.use",
            permission_id: "p1",
            granted: true,
            source: "role",
          },
        ],
        "chat",
        "write",
        chat?.levelKeys,
      )?.granted,
    ).toBe(true);
  });
});
