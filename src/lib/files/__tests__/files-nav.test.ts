/**
 * Die Dateiablage ist immer aktiv. Sichtbar ist der Navigationspunkt nur noch
 * mit Mandant und `files.read`. Ohne Mandant wird nicht nach dem Recht gefragt.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { getFilesSidebarVisible } from "../files-nav";

const TENANT_ID = "11111111-1111-4111-8111-111111111111";

type FakeDb = {
  settings: Record<string, unknown> | null;
  permissions: Set<string>;
  askedTenantIds: string[];
  askedPermissions: string[];
};

function freshDb(): FakeDb {
  return {
    settings: { files_module_enabled: true },
    permissions: new Set(["files.read"]),
    askedTenantIds: [],
    askedPermissions: [],
  };
}

function makeClient(db: FakeDb) {
  const builder = {
    select: () => builder,
    eq: (_column: string, value: string) => {
      db.askedTenantIds.push(value);
      return builder;
    },
    maybeSingle: async () => ({ data: db.settings, error: null }),
  };
  return {
    auth: { getUser: async () => ({ data: { user: { id: "u", email: "a@b.example" } }, error: null }) },
    rpc: async (name: string, args?: { p_key?: string }) => {
      if (name !== "has_permission") throw new Error(`unerwartete RPC ${name}`);
      const key = String(args?.p_key);
      db.askedPermissions.push(key);
      return { data: db.permissions.has(key), error: null };
    },
    from: (name: string) => {
      if (name !== "tenant_settings") throw new Error(`unerwartete Tabelle ${name}`);
      return builder;
    },
  };
}

/** Die Attrappe traegt nur die drei Aufrufe, die die Pruefung wirklich macht. */
const asClient = (db: FakeDb) => makeClient(db) as unknown as SupabaseClient;

describe("getFilesSidebarVisible", () => {
  it("sichtbar mit Mandant und `files.read`", async () => {
    const db = freshDb();
    await expect(getFilesSidebarVisible(asClient(db), TENANT_ID)).resolves.toBe(true);
    expect(db.askedPermissions).toEqual(["files.read"]);
  });

  it("sichtbar auch bei abgeschaltetem Modulschalter", async () => {
    const db = freshDb();
    db.settings = { files_module_enabled: false };
    await expect(getFilesSidebarVisible(asClient(db), TENANT_ID)).resolves.toBe(true);
    expect(db.askedPermissions).toEqual(["files.read"]);
  });

  it("nicht sichtbar ohne `files.read`", async () => {
    const db = freshDb();
    db.permissions = new Set(["files.write", "files.share", "files.manage"]);
    await expect(getFilesSidebarVisible(asClient(db), TENANT_ID)).resolves.toBe(false);
    expect(db.askedPermissions).toEqual(["files.read"]);
  });

  it("sichtbar auch ohne Einstellungszeile", async () => {
    const db = freshDb();
    db.settings = null;
    await expect(getFilesSidebarVisible(asClient(db), TENANT_ID)).resolves.toBe(true);
  });

  it("nicht sichtbar ohne Mandant -- und ohne jede Abfrage", async () => {
    const db = freshDb();
    await expect(getFilesSidebarVisible(asClient(db), null)).resolves.toBe(false);
    expect(db.askedTenantIds).toEqual([]);
    expect(db.askedPermissions).toEqual([]);
  });
});
