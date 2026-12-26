/**
 * Die Vorgangs-Routen: Fachrecht vor oCIS, kein Drive `cases`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StoredFilesConfig } from "@/lib/database/runtime.server";
import { generateFilesSigningKey } from "../signing-key";

const runtime = vi.hoisted(() => ({ files: null as unknown, mtimeMs: 1 }));

vi.mock("@/lib/database/runtime.server", () => ({
  getRuntimeConfigPath: () => "/nicht/vorhanden/runtime-config.json",
  getRuntimeFilesConfig: async () => runtime.files,
}));

vi.mock("node:fs/promises", () => ({ stat: async () => ({ mtimeMs: runtime.mtimeMs }) }));

const clients = vi.hoisted(() => ({ session: null as unknown, service: null as unknown }));

vi.mock("@/lib/database/server", () => ({
  createClient: async () => clients.session,
  createServiceRoleClient: async () => clients.service,
}));

vi.mock("@/i18n/server", () => ({
  getServerTranslator: async () => ({
    t: (key: string) => `[${key}]`,
    locale: "de",
    messages: {},
  }),
}));

const PROFILE_ID = "11111111-2222-3333-4444-555555555555";
const TENANT_ID = "99999999-8888-7777-6666-555555555555";
const COMPANY_DRIVE_ID = "storage-users-1$unternehmen";
const ORDER_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const FOREIGN_ORDER_ID = "ffffffff-bbbb-4ccc-8ddd-eeeeeeeeeeee";

type Row = Record<string, unknown>;

type DbState = {
  user: { id: string; email: string | null } | null;
  tenantId: string | null;
  profile: Row | null;
  settings: Row | null;
  space: Row | null;
  permissions: Set<string>;
  folders: Row[];
  orders: Row[];
};

function freshDb(): DbState {
  return {
    user: { id: PROFILE_ID, email: "mila@example.org" },
    tenantId: TENANT_ID,
    profile: { id: PROFILE_ID, display_name: "Mila Bauer", email: "mila@example.org" },
    settings: { files_module_enabled: true },
    space: { drive_id: COMPANY_DRIVE_ID },
    permissions: new Set([
      "files.read",
      "files.write",
      "files.share",
      "finance.read",
      "finance.write",
    ]),
    folders: [
      {
        tenant_id: TENANT_ID,
        entity_kind: "order",
        entity_id: ORDER_ID,
        drive_id: COMPANY_DRIVE_ID,
        path: "ERP/order/A-1042",
      },
    ],
    orders: [
      { id: ORDER_ID, order_number: "A-1042", subject: "Nordbau" },
      { id: FOREIGN_ORDER_ID, order_number: "A-9999", subject: "Fremd" },
    ],
  };
}

function makeClient(db: DbState) {
  const from = (schema: string, name: string) => {
    const filters: Array<{ key: string; value: unknown }> = [];
    const inFilters: Array<{ key: string; values: unknown[] }> = [];
    const builder = {
      select: () => builder,
      eq: (key: string, value: unknown) => {
        filters.push({ key, value });
        return builder;
      },
      in: (key: string, values: unknown[]) => {
        inFilters.push({ key, values });
        return builder;
      },
      order: () => builder,
      then: (resolve: (value: { data: Row[]; error: null }) => void, reject: (reason: unknown) => void) =>
        Promise.resolve({
          data: rowsOf(db, schema, name, filters, inFilters),
          error: null,
        }).then(resolve, reject),
      maybeSingle: async () => {
        const rows = rowsOf(db, schema, name, filters, inFilters);
        return { data: rows[0] ?? null, error: null };
      },
      single: async () => {
        const rows = rowsOf(db, schema, name, filters, inFilters);
        return { data: rows[0] ?? null, error: rows[0] ? null : { message: "missing" } };
      },
      insert: async (values: Row) => {
        if (schema === "files" && name === "entity_folders") db.folders.push(values);
        return { error: null };
      },
    };
    return builder;
  };

  return {
    auth: { getUser: async () => ({ data: { user: db.user }, error: null }) },
    rpc: async (rpcName: string, args?: { p_key?: string }) => {
      if (rpcName === "current_tenant_id") return { data: db.tenantId, error: null };
      if (rpcName === "has_permission") {
        return { data: db.permissions.has(String(args?.p_key)), error: null };
      }
      throw new Error(`unerwartete RPC ${rpcName}`);
    },
    from: (name: string) => from("public", name),
    schema: (schema: string) => ({ from: (name: string) => from(schema, name) }),
  };
}

function rowsOf(
  db: DbState,
  schema: string,
  name: string,
  filters: Array<{ key: string; value: unknown }>,
  inFilters: Array<{ key: string; values: unknown[] }>,
): Row[] {
  let rows: Row[] = [];
  if (schema === "public" && name === "profiles") rows = db.profile ? [db.profile] : [];
  else if (schema === "public" && name === "tenant_settings") rows = db.settings ? [db.settings] : [];
  else if (schema === "files" && name === "tenant_spaces") rows = db.space ? [db.space] : [];
  else if (schema === "files" && name === "entity_folders") rows = db.folders;
  else if (schema === "finance" && name === "orders") rows = db.orders;
  else return [];

  return rows.filter((row) => {
    for (const filter of filters) {
      if (String(row[filter.key] ?? "") !== String(filter.value)) return false;
    }
    for (const filter of inFilters) {
      if (!filter.values.map(String).includes(String(row[filter.key] ?? ""))) return false;
    }
    return true;
  });
}

type OcisState = {
  myDrives: Array<{ id: string; name: string; driveType: string }>;
  shares: Array<{ name: string; driveId: string }>;
  propfind: Map<string, string>;
  calls: Array<{ method: string; path: string }>;
};

function davResponse(href: string, name: string, folder: boolean): string {
  return `<d:response>
  <d:href>${href}</d:href>
  <d:propstat>
    <d:status>HTTP/1.1 200 OK</d:status>
    <d:prop>
      <d:resourcetype>${folder ? "<d:collection/>" : ""}</d:resourcetype>
      ${folder ? "<oc:size>12</oc:size>" : "<d:getcontentlength>7</d:getcontentlength>"}
      <d:getlastmodified>Mon, 21 Aug 2026 10:00:00 GMT</d:getlastmodified>
      <oc:fileid>${name}-id</oc:fileid>
      <oc:name>${name}</oc:name>
    </d:prop>
  </d:propstat>
</d:response>`;
}

function stubOcis(ocis: OcisState) {
  const handler = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const method = init?.method ?? "GET";
    const path = decodeURIComponent(url.pathname);
    ocis.calls.push({ method, path });
    const json = (value: unknown, status = 200) =>
      new Response(JSON.stringify(value), {
        status,
        headers: { "content-type": "application/json" },
      });
    if (method === "GET" && url.pathname === "/graph/v1.0/me/drives") {
      return json({ value: ocis.myDrives });
    }
    if (method === "GET" && url.pathname === "/graph/v1beta1/me/drive/sharedWithMe") {
      return json({ value: [] });
    }
    if (path.startsWith("/dav/spaces/")) {
      if (method === "MKCOL") return new Response(null, { status: 405 });
      if (method === "PROPFIND") {
        const rest = path.slice("/dav/spaces/".length);
        const driveId = rest.slice(0, rest.indexOf("/"));
        const xml = ocis.propfind.get(driveId);
        if (xml === undefined) return new Response(null, { status: 404 });
        return new Response(xml, { status: 207, headers: { "content-type": "application/xml" } });
      }
    }
    throw new Error(`unerwarteter oCIS-Aufruf ${method} ${path}`);
  });
  vi.stubGlobal("fetch", handler);
  return handler;
}

const key = generateFilesSigningKey();

function configured(): StoredFilesConfig {
  return {
    enabled: true,
    externalUrl: "https://files.example",
    issuerUrl: "https://erp.example",
    audience: "web",
    signingKeyPrivatePem: key.privateKeyPem,
    signingKeyPublicPem: key.publicKeyPem,
    signingKeyId: key.kid,
  };
}

let db: DbState;
let ocis: OcisState;

const ROUTE_MODULES = {
  cases: () => import("@/app/api/files/cases/route"),
  entries: () => import("@/app/api/files/cases/entries/route"),
} as const;

async function loadRoute(name: keyof typeof ROUTE_MODULES) {
  vi.resetModules();
  const mod = (await ROUTE_MODULES[name]()) as { GET: (request: Request) => Promise<Response> };
  return mod.GET;
}

async function errorOf(response: Response): Promise<string> {
  return ((await response.json()) as { error?: string }).error ?? "(kein Code)";
}

beforeEach(() => {
  db = freshDb();
  clients.session = makeClient(db);
  clients.service = makeClient(db);
  runtime.files = configured();
  runtime.mtimeMs = 1;
  ocis = {
    myDrives: [
      { id: COMPANY_DRIVE_ID, name: `EasyERP Unternehmen ${TENANT_ID}`, driveType: "project" },
    ],
    shares: [],
    propfind: new Map([
      [
        COMPANY_DRIVE_ID,
        `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${davResponse(`/dav/spaces/${COMPANY_DRIVE_ID}/ERP/order/A-1042/`, "A-1042", true)}
${davResponse(`/dav/spaces/${COMPANY_DRIVE_ID}/ERP/order/A-1042/Scan.pdf`, "Scan.pdf", false)}
</d:multistatus>`,
      ],
    ]),
    calls: [],
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/files/cases", () => {
  it("liefert nur gemappte Faelle mit Fachrecht", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("cases"))(
      new Request("https://erp.example/api/files/cases"),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      cases: [{ kind: "order", entityId: ORDER_ID, number: "A-1042", title: "Nordbau" }],
    });
  });

  it("laesst einen fremden Auftrag ohne Mapping weg", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("cases"))(
      new Request("https://erp.example/api/files/cases"),
    );
    const body = (await response.json()) as { cases: Array<{ entityId: string }> };
    expect(body.cases.map((item) => item.entityId)).not.toContain(FOREIGN_ORDER_ID);
  });

  it("ist ohne Fachrecht leer", async () => {
    db.permissions.delete("finance.read");
    db.permissions.delete("finance.write");
    stubOcis(ocis);
    const response = await (await loadRoute("cases"))(
      new Request("https://erp.example/api/files/cases"),
    );
    expect(await response.json()).toEqual({ cases: [] });
  });
});

describe("GET /api/files/cases/entries", () => {
  it("weist ohne Fachrecht mit not_found ab, ohne den Inhalt zu fragen", async () => {
    db.permissions.delete("finance.read");
    db.permissions.delete("finance.write");
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute("entries"))(
      new Request(
        `https://erp.example/api/files/cases/entries?entityKind=order&entityId=${ORDER_ID}`,
      ),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy.mock.calls.some(([input]) => String(input).includes("/dav/spaces/"))).toBe(
      false,
    );
  });

  it("fragt mit Recht den gemappten Pfad", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute("entries"))(
      new Request(
        `https://erp.example/api/files/cases/entries?entityKind=order&entityId=${ORDER_ID}`,
      ),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      entries: Array<{ name: string; path: string }>;
      case: { number: string };
    };
    expect(body.case.number).toBe("A-1042");
    expect(body.entries.map((entry) => entry.path)).toEqual(["Scan.pdf"]);
    expect(
      fetchSpy.mock.calls.some(
        ([input]) =>
          String(input).includes("/dav/spaces/") && String(input).includes("ERP/order/A-1042"),
      ),
    ).toBe(true);
  });
});
