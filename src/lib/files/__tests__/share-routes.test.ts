/**
 * Die Teilen-Routen der Dateiablage.
 *
 * Geprueft wird vor allem der **verweigerte** Fall, denn hier gibt ein Fehler
 * Inhalte an Unbefugte: ohne Sitzung, ohne `files.share` (auch mit
 * `files.write`), mit abgeschaltetem Modul, ohne Mandant, mit fremder
 * Space-Kennung und -- der wichtigste Fall dieses Tasks -- mit einem
 * Freigabeziel aus einem fremden Mandanten. Dass dabei kein Aufruf an oCIS
 * rausgeht, gehoert zum Nachweis: die Spec verlangt die Abweisung
 * ausdruecklich, *bevor* ein Aufruf rausgeht.
 *
 * Die Attrappen sind dieselben wie in `read-routes.test.ts` -- Datenbank,
 * Laufzeitkonfiguration und oCIS --, um die Freigabe-Endpunkte des Graph
 * erweitert. Die Datenbank-Attrappe filtert dabei wirklich: sie zeigt auch das
 * Profil eines fremden Mandanten, wenn danach gefragt wird. Damit belegt der
 * Test die Pruefung im Code und nicht eine Attrappe, die schon vorsortiert.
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
  getServerTranslator: async () => ({ t: (key: string) => `[${key}]`, locale: "de", messages: {} }),
}));

// --- Kennungen ------------------------------------------------------------

const PROFILE_ID = "11111111-2222-3333-4444-555555555555";
const TOM_PROFILE_ID = "22222222-3333-4444-5555-666666666666";
const STRANGER_PROFILE_ID = "33333333-4444-5555-6666-777777777777";
const UNKNOWN_PROFILE_ID = "44444444-5555-6666-7777-888888888888";
const TENANT_ID = "99999999-8888-7777-6666-555555555555";
const FOREIGN_TENANT_ID = "88888888-7777-6666-5555-444444444444";

const PERSONAL_DRIVE_ID = "storage-users-1$persoenlich";
const COMPANY_DRIVE_ID = "storage-users-1$unternehmen";
/** Der Unternehmens-Space des **fremden** Mandanten -- siehe die Mandantenkante. */
const FOREIGN_COMPANY_DRIVE_ID = "storage-users-1$unternehmen-fremd";
const FOREIGN_DRIVE_ID = "storage-users-1$fremd";

const FILE_PATH = "Ordner/Angebot #1.pdf";
const FILE_ITEM_ID = `${PERSONAL_DRIVE_ID}!angebot`;
const FOLDER_PATH = "Ordner";
const FOLDER_ITEM_ID = `${PERSONAL_DRIVE_ID}!ordner`;

const TOM_OCIS_ID = "ocis-tom";

// --- Datenbank-Attrappe ---------------------------------------------------

type Row = Record<string, unknown>;

type DbState = {
  user: { id: string; email: string | null } | null;
  tenantId: string | null;
  profiles: Row[];
  settings: Row[];
  spaces: Row[];
  identities: Row[];
  permissions: Set<string>;
  writes: Array<{ table: string; values: Row }>;
};

function freshDb(): DbState {
  return {
    user: { id: PROFILE_ID, email: "mila@example.org" },
    tenantId: TENANT_ID,
    profiles: [
      {
        id: PROFILE_ID,
        tenant_id: TENANT_ID,
        display_name: "Mila Bauer",
        email: "mila@example.org",
      },
      { id: TOM_PROFILE_ID, tenant_id: TENANT_ID, display_name: "Tom Wolf", email: "tom@example.org" },
      {
        // Dieselbe Anwendung, anderer Mandant. Die Lesepolitik von
        // `public.profiles` zeigt absichtlich mehr als den eigenen Mandanten --
        // deshalb liegt dieses Profil in der Attrappe und wird auf Nachfrage
        // auch herausgegeben.
        id: STRANGER_PROFILE_ID,
        tenant_id: FOREIGN_TENANT_ID,
        display_name: "Fremde Person",
        email: "fremd@example.org",
      },
    ],
    settings: [{ tenant_id: TENANT_ID, files_module_enabled: true }],
    spaces: [{ tenant_id: TENANT_ID, drive_id: COMPANY_DRIVE_ID }],
    identities: [
      { profile_id: TOM_PROFILE_ID, tenant_id: TENANT_ID, ocis_user_id: TOM_OCIS_ID },
    ],
    // Büro-Konto: finance.read macht kaufmännische Namen wie „Angebot“ sichtbar
    // (site-document-guard); die Baustellen-Sperre prüft ein eigener Fall.
    permissions: new Set(["files.read", "files.write", "files.share", "files.manage", "finance.read"]),
    writes: [],
  };
}

type Filter = { op: "eq" | "in"; column: string; value: unknown };

function rowsOf(db: DbState, schema: string, name: string): Row[] {
  if (schema === "public" && name === "profiles") return db.profiles;
  if (schema === "public" && name === "tenant_settings") return db.settings;
  if (schema === "files" && name === "tenant_spaces") return db.spaces;
  if (schema === "files" && name === "user_identities") return db.identities;
  throw new Error(`unerwartete Tabelle ${schema}.${name}`);
}

function matches(row: Row, filters: Filter[]): boolean {
  return filters.every((filter) =>
    filter.op === "eq"
      ? row[filter.column] === filter.value
      : Array.isArray(filter.value) && filter.value.includes(row[filter.column]),
  );
}

function table(db: DbState, schema: string, name: string) {
  const filters: Filter[] = [];
  const run = async () => ({
    data: rowsOf(db, schema, name).filter((row) => matches(row, filters)),
    error: null,
  });
  const builder = {
    select: () => builder,
    eq: (column: string, value: unknown) => {
      filters.push({ op: "eq", column, value });
      return builder;
    },
    in: (column: string, value: unknown) => {
      filters.push({ op: "in", column, value });
      return builder;
    },
    maybeSingle: async () => {
      const { data } = await run();
      return { data: data[0] ?? null, error: null };
    },
    single: async () => {
      const { data } = await run();
      return { data: data[0] ?? null, error: null };
    },
    upsert: async (values: Row) => {
      db.writes.push({ table: `${schema}.${name}`, values });
      const rows = rowsOf(db, schema, name);
      const key = schema === "files" && name === "user_identities" ? "profile_id" : "tenant_id";
      const index = rows.findIndex((row) => row[key] === values[key]);
      if (index === -1) rows.push({ ...values });
      else rows[index] = { ...rows[index], ...values };
      return { error: null };
    },
    then: <T>(
      resolve: (value: { data: Row[]; error: null }) => T,
      reject?: (reason: unknown) => T,
    ) => run().then(resolve, reject),
  };
  return builder;
}

function makeClient(db: DbState) {
  return {
    auth: { getUser: async () => ({ data: { user: db.user }, error: null }) },
    rpc: async (name: string, args?: { p_key?: string }) => {
      if (name === "current_tenant_id") return { data: db.tenantId, error: null };
      if (name === "has_permission") {
        return { data: db.permissions.has(String(args?.p_key)), error: null };
      }
      throw new Error(`unerwartete RPC ${name}`);
    },
    from: (name: string) => table(db, "public", name),
    schema: (schema: string) => ({ from: (name: string) => table(db, schema, name) }),
  };
}

// --- oCIS-Attrappe --------------------------------------------------------

type FakeDrive = { id: string; name: string; driveType: string; root?: { id: string } };

type FakePermission = {
  id: string;
  roles?: string[];
  grantedToV2?: { user?: { id: string } };
};

type Call = { method: string; path: string; token: string; body?: unknown };

type OcisState = {
  myDrives: FakeDrive[];
  propfind: Map<string, string>;
  roleDefinitions: unknown[];
  permissions: Map<string, FakePermission[]>;
  /** Ausgehende Freigaben, wie `sharedByMe` sie beschreibt. */
  sharedByMe: unknown[];
  /** Nutzernamen, die es in oCIS schon gibt: Profil-Kennung -> oCIS-Kennung. */
  users: Map<string, string>;
  created: Array<{ body: unknown; token: string }>;
  invites: Array<{ driveId: string; itemId: string; body: unknown; token: string }>;
  removed: Array<{ itemId: string; permissionId: string; token: string }>;
  calls: Call[];
};

/**
 * Eine Rollendefinition, wie LibreGraph sie liefert: die Bedingung nennt die
 * Art des Elements, die Aktionsliste entscheidet ueber die Zuordnung.
 */
function roleDefinition(id: string, label: string, marker: string, write: boolean) {
  return {
    id,
    displayName: label,
    "@libre.graph.weight": 1,
    rolePermissions: [
      {
        condition: `exists @Resource.${marker}`,
        allowedResourceActions: write
          ? ["libre.graph/driveItem/content/read", "libre.graph/driveItem/content/update"]
          : ["libre.graph/driveItem/content/read"],
      },
    ],
  };
}

function freshOcis(): OcisState {
  return {
    myDrives: [
      { id: PERSONAL_DRIVE_ID, name: "Mila Bauer", driveType: "personal" },
      {
        id: COMPANY_DRIVE_ID,
        name: `EasyERP Unternehmen ${TENANT_ID}`,
        driveType: "project",
        root: { id: `${COMPANY_DRIVE_ID}!wurzel` },
      },
    ],
    propfind: new Map(),
    roleDefinitions: [
      roleDefinition("datei-ansehen", "Can view", "File", false),
      roleDefinition("datei-bearbeiten", "Can edit", "File", true),
      roleDefinition("ordner-ansehen", "Can view", "Folder", false),
      roleDefinition("ordner-bearbeiten", "Can edit", "Folder", true),
    ],
    permissions: new Map(),
    sharedByMe: [],
    users: new Map([[TOM_PROFILE_ID, TOM_OCIS_ID]]),
    created: [],
    invites: [],
    removed: [],
    calls: [],
  };
}

/** Eine `d:response`, wie oCIS sie liefert: zwei propstat-Bloecke, 200 und 404. */
function davResponse(href: string, name: string, folder: boolean, fileId: string): string {
  return `<d:response>
  <d:href>${href}</d:href>
  <d:propstat>
    <d:status>HTTP/1.1 200 OK</d:status>
    <d:prop>
      <d:resourcetype>${folder ? "<d:collection/>" : ""}</d:resourcetype>
      ${folder ? "<oc:size>12</oc:size>" : "<d:getcontentlength>7</d:getcontentlength>"}
      <d:getlastmodified>Mon, 21 Aug 2026 10:00:00 GMT</d:getlastmodified>
      <oc:fileid>${fileId}</oc:fileid>
      <oc:name>${name}</oc:name>
    </d:prop>
  </d:propstat>
  <d:propstat>
    <d:status>HTTP/1.1 404 Not Found</d:status>
    <d:prop><oc:audio/></d:prop>
  </d:propstat>
</d:response>`;
}

/** Der Inhalt eines Ordners, wie ein PROPFIND mit `Depth: 1` ihn beschreibt. */
function multistatus(
  driveId: string,
  parent: string,
  children: Array<{ name: string; folder: boolean; fileId: string }>,
): string {
  const prefix = `/dav/spaces/${driveId}/${parent === "" ? "" : `${parent}/`}`;
  const body = children
    .map((child) =>
      davResponse(
        `${prefix}${child.name}${child.folder ? "/" : ""}`,
        child.name,
        child.folder,
        child.fileId,
      ),
    )
    .join("\n");
  return `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${davResponse(prefix, parent === "" ? "Persoenlich" : parent, true, "eltern-id")}
${body}
</d:multistatus>`;
}

function bearerOf(init?: RequestInit): string {
  const headers = (init?.headers ?? {}) as Record<string, string>;
  return (headers.Authorization ?? "").replace(/^Bearer\s+/u, "");
}

/** Der Graph spricht JSON, WebDAV schickt XML -- beides kommt hier durch. */
function bodyOf(init?: RequestInit): unknown {
  if (typeof init?.body !== "string") return undefined;
  try {
    return JSON.parse(init.body);
  } catch {
    return init.body;
  }
}

function stubOcis(ocis: OcisState) {
  const handler = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const method = init?.method ?? "GET";
    const path = decodeURIComponent(url.pathname);
    const token = bearerOf(init);
    const body = bodyOf(init);
    ocis.calls.push({ method, path, token, body });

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
    if (method === "GET" && url.pathname === "/graph/v1beta1/me/drive/sharedByMe") {
      return json({ value: ocis.sharedByMe });
    }
    if (
      method === "GET" &&
      url.pathname === "/graph/v1beta1/roleManagement/permissions/roleDefinitions"
    ) {
      return json({ value: ocis.roleDefinitions });
    }
    if (method === "GET" && url.pathname.startsWith("/graph/v1.0/users/")) {
      const username = decodeURIComponent(url.pathname.slice("/graph/v1.0/users/".length));
      const found = ocis.users.get(username);
      return found === undefined ? new Response(null, { status: 404 }) : json({ id: found });
    }
    if (method === "POST" && url.pathname === "/graph/v1.0/users") {
      ocis.created.push({ body, token });
      const username = String((body as { onPremisesSamAccountName?: string })?.onPremisesSamAccountName);
      const id = `ocis-neu-${ocis.created.length}`;
      ocis.users.set(username, id);
      return json({ id });
    }

    const DRIVES = "/graph/v1beta1/drives/";
    if (path.startsWith(DRIVES)) {
      const rest = path.slice(DRIVES.length);
      const driveId = rest.slice(0, rest.indexOf("/items/"));
      const tail = rest.slice(driveId.length + "/items/".length).split("/");
      const [itemId, action, permissionId] = tail;
      if (method === "POST" && action === "invite") {
        ocis.invites.push({ driveId, itemId, body, token });
        return new Response(null, { status: 204 });
      }
      if (method === "GET" && action === "permissions") {
        return json({ value: ocis.permissions.get(itemId) ?? [] });
      }
      if (method === "DELETE" && action === "permissions") {
        const known = (ocis.permissions.get(itemId) ?? []).some(
          (permission) => permission.id === permissionId,
        );
        if (!known) return new Response(null, { status: 404 });
        ocis.removed.push({ itemId, permissionId, token });
        return new Response(null, { status: 204 });
      }
    }

    if (path.startsWith("/dav/spaces/") && method === "PROPFIND") {
      const rest = path.slice("/dav/spaces/".length);
      const driveId = rest.slice(0, rest.indexOf("/"));
      const relative = rest.slice(driveId.length + 1).replace(/\/+$/u, "");
      const xml = ocis.propfind.get(`${driveId}\u0000${relative}`);
      if (xml === undefined) return new Response(null, { status: 404 });
      return new Response(xml, { status: 207, headers: { "content-type": "application/xml" } });
    }

    throw new Error(`unerwarteter oCIS-Aufruf ${method} ${path}`);
  });
  vi.stubGlobal("fetch", handler);
  return handler;
}

/** Die Rollen aus dem Token, mit dem ein Aufruf gefuehrt wurde. */
function rolesOf(token: string): string[] {
  const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as {
    roles?: string[];
    sub?: string;
  };
  return payload.roles ?? [];
}

function subjectOf(token: string): string {
  const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as {
    sub?: string;
  };
  return payload.sub ?? "";
}

// --- Rahmen ---------------------------------------------------------------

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

type Handler = (request: Request) => Promise<Response>;

async function shareHandler(method: "GET" | "POST" | "DELETE"): Promise<Handler> {
  vi.resetModules();
  const mod = (await import("@/app/api/files/share/route")) as {
    GET: Handler;
    POST: Handler;
    DELETE: Handler;
  };
  return mod[method];
}

async function recipientsHandler(): Promise<() => Promise<Response>> {
  vi.resetModules();
  const mod = (await import("@/app/api/files/share/recipients/route")) as {
    GET: () => Promise<Response>;
  };
  return mod.GET;
}

async function sharesListHandler(): Promise<() => Promise<Response>> {
  vi.resetModules();
  const mod = (await import("@/app/api/files/shares/route")) as {
    GET: () => Promise<Response>;
  };
  return mod.GET;
}

const shareUrl = (query: string) => `https://erp.example/api/files/share${query}`;

const getRequest = (query: string) => new Request(shareUrl(query));

/**
 * `POST` traegt `driveId` und `path` im **Koerper**, nicht in der
 * Abfragezeichenkette: Verben mit Koerper adressieren im Koerper (die Regel
 * steht in `route-support.server.ts`).
 *
 * Die Tabellen unten nennen das Ziel weiter als Abfragezeichenkette, damit
 * dasselbe Ziel fuer alle drei Verben in einer Zeile steht -- dieser Bauer
 * uebersetzt es in die Form, die `POST` verlangt. Ein Feld, das die
 * Abfragezeichenkette nicht nennt, fehlt auch im Koerper: nur so pruefen die
 * Faelle "fehlende Kennung" und "leerer Pfad" weiter das, was sie pruefen
 * sollen.
 */
const postRequest = (query: string, body: Record<string, unknown>) => {
  const params = new URL(shareUrl(query)).searchParams;
  const target: Record<string, unknown> = {};
  for (const field of ["driveId", "path"] as const) {
    const value = params.get(field);
    if (value !== null) target[field] = value;
  }
  return new Request(shareUrl(""), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...target, ...body }),
  });
};

const deleteRequest = (query: string) => new Request(shareUrl(query), { method: "DELETE" });

const fileQuery = `?driveId=${PERSONAL_DRIVE_ID}&path=${encodeURIComponent(FILE_PATH)}`;

async function errorOf(response: Response): Promise<string> {
  return ((await response.json()) as { error?: string }).error ?? "(kein Code)";
}

beforeEach(() => {
  db = freshDb();
  clients.session = makeClient(db);
  clients.service = makeClient(db);
  runtime.files = configured();
  runtime.mtimeMs = 1;
  ocis = freshOcis();
  // Der Elternordner der Zieldatei und die Space-Wurzel mit dem Ordner darin.
  ocis.propfind.set(
    `${PERSONAL_DRIVE_ID}\u0000Ordner`,
    multistatus(PERSONAL_DRIVE_ID, "Ordner", [
      { name: "Angebot #1.pdf", folder: false, fileId: FILE_ITEM_ID },
    ]),
  );
  ocis.propfind.set(
    `${PERSONAL_DRIVE_ID}\u0000`,
    multistatus(PERSONAL_DRIVE_ID, "", [
      { name: "Ordner", folder: true, fileId: FOLDER_ITEM_ID },
    ]),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// --- Verweigerter Zugang, alle vier Aufrufe ------------------------------

const CALLS = [
  { name: "GET /share", run: () => shareHandler("GET").then((h) => h(getRequest(fileQuery))) },
  {
    name: "POST /share",
    run: () =>
      shareHandler("POST").then((h) =>
        h(postRequest(fileQuery, { profileId: TOM_PROFILE_ID, role: "viewer" })),
      ),
  },
  {
    name: "DELETE /share",
    run: () =>
      shareHandler("DELETE").then((h) => h(deleteRequest(`${fileQuery}&permissionId=perm-1`))),
  },
  {
    name: "GET /share/recipients",
    run: () => recipientsHandler().then((h) => h()),
  },
];

describe.each(CALLS)("$name weist ab", ({ run }) => {
  it("ohne Sitzung mit 401", async () => {
    db.user = null;
    const fetchSpy = stubOcis(ocis);
    const response = await run();
    expect(response.status).toBe(401);
    expect(await errorOf(response)).toBe("auth");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne files.read mit 403", async () => {
    db.permissions = new Set(["files.write", "files.share", "files.manage"]);
    const fetchSpy = stubOcis(ocis);
    const response = await run();
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("mit Schreibrecht, aber ohne Freigaberecht", async () => {
    // `files.share` ist bewusst von `files.write` getrennt: Schreiben aendert
    // Inhalt, Freigeben aendert, wer den Inhalt sieht.
    db.permissions = new Set(["files.read", "files.write", "files.manage"]);
    const fetchSpy = stubOcis(ocis);
    const response = await run();
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne wirksamen Mandanten", async () => {
    // Ohne Mandant in der Sitzung *und* ohne Heimatmandant im Profil: der
    // Zugriffskontext weicht sonst auf `profiles.tenant_id` aus.
    db.tenantId = null;
    db.profiles = db.profiles.map((row) =>
      row.id === PROFILE_ID ? { ...row, tenant_id: null, active_tenant_id: null } : row,
    );
    const fetchSpy = stubOcis(ocis);
    const response = await run();
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("tenant");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// --- Verweigerte Space-Kennung und Pfade ---------------------------------

const TARGETED = [
  { name: "GET", build: (query: string) => shareHandler("GET").then((h) => h(getRequest(query))) },
  {
    name: "POST",
    build: (query: string) =>
      shareHandler("POST").then((h) =>
        h(postRequest(query, { profileId: TOM_PROFILE_ID, role: "viewer" })),
      ),
  },
  {
    name: "DELETE",
    build: (query: string) =>
      shareHandler("DELETE").then((h) => h(deleteRequest(`${query}&permissionId=perm-1`))),
  },
];

describe.each(TARGETED)("$name /share und die Space-Kennung", ({ build }) => {
  it("weist eine fremde Kennung mit 404 ab, ohne das Element anzufassen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await build(
      `?driveId=${FOREIGN_DRIVE_ID}&path=${encodeURIComponent(FILE_PATH)}`,
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    // Kein Blick auf das Element und keine Freigabe: sonst waere die Antwort
    // ein Existenz-Orakel fuer fremde Spaces.
    expect(
      fetchSpy.mock.calls.some(([input]) => String(input).includes("/dav/spaces/")),
    ).toBe(false);
    expect(ocis.invites).toEqual([]);
  });

  it("weist eine fehlende Kennung mit 404 ab, ohne oCIS zu fragen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await build(`?path=${encodeURIComponent(FILE_PATH)}`);
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weist die Space-Wurzel ab -- sie ist kein Freigabeziel", async () => {
    // Auf die Wurzel einzuladen macht jemanden zum Mitglied des Space. Das ist
    // Space-Verwaltung und nicht Teilen (Sicherheitsauflage 5).
    const fetchSpy = stubOcis(ocis);
    const response = await build(`?driveId=${PERSONAL_DRIVE_ID}&path=`);
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe("invalid_path");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weist einen Pfad mit Verzeichnisverweis ab -- auch kodiert", async () => {
    const fetchSpy = stubOcis(ocis);
    for (const path of ["../geheim", "Projekte/%2e%2e/geheim"]) {
      const response = await build(
        `?driveId=${PERSONAL_DRIVE_ID}&path=${encodeURIComponent(path)}`,
      );
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_path");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// --- Die Mandantengrenze -------------------------------------------------

describe("POST /share und der Mandant der Zielperson", () => {
  it("weist ein Profil aus einem fremden Mandanten ab, bevor ein Aufruf rausgeht", async () => {
    const fetchSpy = stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: STRANGER_PROFILE_ID, role: "viewer" }),
    );
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("share_cross_tenant");
    // "serverseitig abgelehnt, bevor ein Aufruf rausgeht" (Spec,
    // "Fehlerverhalten"): gar kein oCIS-Aufruf, auch keine Space-Pruefung.
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(ocis.invites).toEqual([]);
    expect(ocis.created).toEqual([]);
  });

  it("weist es auch ab, wenn die Kennung nur in der Anfrage steht", async () => {
    // Die Auswahlliste zeigt dieses Profil nie. Der Nachweis muss deshalb ohne
    // sie auskommen: die Kennung kommt hier unmittelbar aus dem Koerper.
    const recipients = await (await recipientsHandler())();
    const { recipients: offered } = (await recipients.json()) as {
      recipients: Array<{ id: string }>;
    };
    expect(offered.map((entry) => entry.id)).not.toContain(STRANGER_PROFILE_ID);

    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: STRANGER_PROFILE_ID, role: "editor" }),
    );
    expect(await errorOf(response)).toBe("share_cross_tenant");
  });

  it("meldet ein unbekanntes Profil mit demselben Code wie ein fremdes", async () => {
    // Ein eigener Code fuer "gibt es nicht" waere ein Unterschied, an dem sich
    // Kennungen durchprobieren liessen.
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: UNKNOWN_PROFILE_ID, role: "viewer" }),
    );
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("share_cross_tenant");
  });

  it("teilt nicht mit der eigenen Person", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: PROFILE_ID, role: "viewer" }),
    );
    expect(await errorOf(response)).toBe("share_cross_tenant");
  });

  it("weist eine Rolle ab, die es nicht gibt", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    for (const role of ["manager", "", undefined]) {
      const response = await handler(postRequest(fileQuery, { profileId: TOM_PROFILE_ID, role }));
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_name");
    }
    expect(ocis.invites).toEqual([]);
  });
});

// --- Die Mandantengrenze am Space ----------------------------------------

/**
 * Eine Person, zwei Mandanten.
 *
 * `addSpaceMember` traegt sie beim ersten Oeffnen dauerhaft in den
 * Unternehmens-Space ihres damaligen Mandanten ein, und oCIS kennt keinen
 * Mandantenwechsel: der Space bleibt in ihrer `me/drives`. Wechselt sie zu
 * ihrem zweiten Mandanten, greifen beide Einzelpruefungen weiter richtig --
 * die Space-Kennung steht in ihrer Liste, und die Zielperson gehoert dem
 * wirksamen Mandanten an. Erst ihre Kombination fuehrt ueber die Grenze.
 */
function memberOfForeignCompanySpace(): void {
  // Die Zeile des fremden Mandanten. Die Lesepolitik zeigt sie dem wirksamen
  // Mandanten nicht -- die Attrappe filtert genauso.
  db.spaces.push({ tenant_id: FOREIGN_TENANT_ID, drive_id: FOREIGN_COMPANY_DRIVE_ID });
  ocis.myDrives.push({
    id: FOREIGN_COMPANY_DRIVE_ID,
    name: `EasyERP Unternehmen ${FOREIGN_TENANT_ID}`,
    driveType: "project",
    root: { id: `${FOREIGN_COMPANY_DRIVE_ID}!wurzel` },
  });
  ocis.propfind.set(
    `${FOREIGN_COMPANY_DRIVE_ID}\u0000Ordner`,
    multistatus(FOREIGN_COMPANY_DRIVE_ID, "Ordner", [
      { name: "Angebot #1.pdf", folder: false, fileId: `${FOREIGN_COMPANY_DRIVE_ID}!angebot` },
    ]),
  );
}

describe("Der Space gehoert dem wirksamen Mandanten", () => {
  it("teilt keine Datei aus dem Unternehmens-Space eines anderen Mandanten", async () => {
    memberOfForeignCompanySpace();
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(
        `?driveId=${FOREIGN_COMPANY_DRIVE_ID}&path=${encodeURIComponent(FILE_PATH)}`,
        { profileId: TOM_PROFILE_ID, role: "editor" },
      ),
    );
    // Dieselbe Antwort wie fuer eine voellig fremde Kennung: fehlender Zugriff
    // und fehlende Existenz sind ununterscheidbar.
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(ocis.invites).toEqual([]);
  });

  it("liest den Inhalt eines solchen Space auch nicht auf", async () => {
    memberOfForeignCompanySpace();
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(
      getRequest(`?driveId=${FOREIGN_COMPANY_DRIVE_ID}&path=${encodeURIComponent(FILE_PATH)}`),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
  });

  it("laesst den Unternehmens-Space des eigenen Mandanten zu", async () => {
    // Die Gegenprobe zur Klammer: sie darf nicht jeden Projekt-Space
    // aussperren, sondern genau die fremden.
    memberOfForeignCompanySpace();
    ocis.propfind.set(
      `${COMPANY_DRIVE_ID}\u0000Ordner`,
      multistatus(COMPANY_DRIVE_ID, "Ordner", [
        { name: "Angebot #1.pdf", folder: false, fileId: `${COMPANY_DRIVE_ID}!angebot` },
      ]),
    );
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(`?driveId=${COMPANY_DRIVE_ID}&path=${encodeURIComponent(FILE_PATH)}`, {
        profileId: TOM_PROFILE_ID,
        role: "viewer",
      }),
    );
    expect(response.status).toBe(200);
    expect(ocis.invites).toHaveLength(1);
  });
});

// --- POST /share: die Freigabe selbst ------------------------------------

describe("POST /share", () => {
  it("erteilt die Freigabe mit dem Token der freigebenden Person", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: TOM_PROFILE_ID, role: "editor" }),
    );
    expect(response.status).toBe(200);

    expect(ocis.invites).toHaveLength(1);
    const invite = ocis.invites[0];
    expect(invite.driveId).toBe(PERSONAL_DRIVE_ID);
    expect(invite.itemId).toBe(FILE_ITEM_ID);
    expect(invite.body).toEqual({
      recipients: [{ "@libre.graph.recipient.type": "user", objectId: TOM_OCIS_ID }],
      roles: ["datei-bearbeiten"],
    });
    // Sicherheitsauflage 4: die Verwaltungsidentitaet teilt nicht. Belegt am
    // Token des Aufrufs, nicht an der Absicht des Codes.
    expect(rolesOf(invite.token)).toEqual(["ocisUser"]);
    expect(subjectOf(invite.token)).toBe(PROFILE_ID);
  });

  it("teilt kein kaufmännisches Dokument aus einem Konto ohne Finanzrechte", async () => {
    // Dieselbe Antwort wie bei einem fehlenden Pfad, und kein Aufruf an oCIS.
    db.permissions = new Set(["files.read", "files.write", "files.share", "files.manage"]);
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: TOM_PROFILE_ID, role: "viewer" }),
    );
    expect(response.status).toBe(404);
    expect(ocis.invites).toHaveLength(0);
  });

  it("nimmt die Zielangabe nur aus dem Koerper, nicht aus der Abfragezeichenkette", async () => {
    // Die Regel des Moduls: Verben mit Koerper adressieren im Koerper. Eine
    // Route, die beides annimmt, haette zwei Vertraege -- und ein Pfad in der
    // Abfragezeichenkette stuende in den Protokollen jedes Proxy davor.
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      new Request(shareUrl(`?driveId=${FOREIGN_DRIVE_ID}&path=egal`), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          driveId: PERSONAL_DRIVE_ID,
          path: FILE_PATH,
          profileId: TOM_PROFILE_ID,
          role: "viewer",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(ocis.invites).toHaveLength(1);
    expect(ocis.invites[0].driveId).toBe(PERSONAL_DRIVE_ID);
    expect(ocis.invites[0].itemId).toBe(FILE_ITEM_ID);
  });

  it("liest die Zielangabe nicht aus der Abfragezeichenkette nach, wenn der Koerper sie auslaesst", async () => {
    const fetchSpy = stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      new Request(shareUrl(fileQuery), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ profileId: TOM_PROFILE_ID, role: "viewer" }),
      }),
    );

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("loest die Rolle fuer die tatsaechliche Art des Elements auf", async () => {
    // oCIS fuehrt fuer Datei und Ordner getrennte Rollen mit derselben
    // Bezeichnung. Eine geratene Art waere fuer die Haelfte der Faelle falsch.
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=${encodeURIComponent(FOLDER_PATH)}`, {
        profileId: TOM_PROFILE_ID,
        role: "editor",
      }),
    );
    expect(response.status).toBe(200);
    expect(ocis.invites[0].itemId).toBe(FOLDER_ITEM_ID);
    expect((ocis.invites[0].body as { roles: string[] }).roles).toEqual(["ordner-bearbeiten"]);
  });

  it("legt die Zielperson in oCIS an, wenn es sie dort noch nicht gibt", async () => {
    ocis.users.delete(TOM_PROFILE_ID);
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: TOM_PROFILE_ID, role: "viewer" }),
    );
    expect(response.status).toBe(200);

    expect(ocis.created).toHaveLength(1);
    // Nutzername = Profil-Kennung: genau der Wert, den die automatische Anlage
    // bei der ersten eigenen Anmeldung erwartet.
    expect(ocis.created[0].body).toEqual({
      onPremisesSamAccountName: TOM_PROFILE_ID,
      mail: "tom@example.org",
      displayName: "Tom Wolf",
    });
    // Angelegt mit der Verwaltungsidentitaet -- das ist der eine Schritt, den
    // sie darf.
    expect(rolesOf(ocis.created[0].token)).toEqual(["ocisAdmin"]);
    // Und die Freigabe danach wieder nicht mit ihr.
    expect(rolesOf(ocis.invites[0].token)).toEqual(["ocisUser"]);
  });

  it("merkt sich die oCIS-Kennung der Zielperson mit ihrem Mandanten", async () => {
    ocis.users.set(TOM_PROFILE_ID, "ocis-tom-neu");
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    await handler(postRequest(fileQuery, { profileId: TOM_PROFILE_ID, role: "viewer" }));

    expect(db.writes).toEqual([
      {
        table: "files.user_identities",
        values: {
          profile_id: TOM_PROFILE_ID,
          tenant_id: TENANT_ID,
          ocis_user_id: "ocis-tom-neu",
        },
      },
    ]);
  });

  it("teilt nicht, wenn die passende Rolle nicht auflösbar ist", async () => {
    // Eine falsche Rolle zu erteilen waere schlimmer als eine Freigabe, die
    // nicht zustande kommt.
    ocis.roleDefinitions = [roleDefinition("datei-ansehen", "Can view", "File", false)];
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(fileQuery, { profileId: TOM_PROFILE_ID, role: "editor" }),
    );
    expect(response.status).toBe(502);
    expect(await errorOf(response)).toBe("ocis_unavailable");
    expect(ocis.invites).toEqual([]);
  });

  it("meldet ein Element, das es nicht gibt, als not_found", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("POST");
    const response = await handler(
      postRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=Ordner/gibtsnicht.pdf`, {
        profileId: TOM_PROFILE_ID,
        role: "viewer",
      }),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(ocis.invites).toEqual([]);
  });
});

// --- GET /share ----------------------------------------------------------

describe("GET /share", () => {
  beforeEach(() => {
    ocis.permissions.set(FILE_ITEM_ID, [
      { id: "perm-tom", roles: ["datei-ansehen"], grantedToV2: { user: { id: TOM_OCIS_ID } } },
      {
        id: "perm-unbekannt",
        roles: ["datei-bearbeiten"],
        grantedToV2: { user: { id: "ocis-niemand" } },
      },
      { id: "perm-link", roles: ["datei-ansehen"] },
    ]);
  });

  it("nennt Berechtigung, Person und Rolle", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      shares: [
        { permissionId: "perm-tom", displayName: "Tom Wolf", role: "viewer" },
        // Ohne Zwischenspeicher-Zeile bleibt die Person namenlos -- die
        // Freigabe verschwindet dadurch nicht, sie ist ja da.
        { permissionId: "perm-unbekannt", displayName: "", role: "editor" },
      ],
    });
  });

  it("nennt eine bestehende Freigabe auch, wenn die Person in einem anderen Mandanten liegt", async () => {
    // Neue Freigaben ueber die Grenze bleiben verboten. Eine bereits
    // bestehende -- persoenlicher Space ist nicht mandantengebunden -- muss
    // der Verwalter trotzdem sehen koennen, sonst steht eine leere Zeile
    // neben Entziehen.
    db.identities = [
      { profile_id: STRANGER_PROFILE_ID, tenant_id: FOREIGN_TENANT_ID, ocis_user_id: TOM_OCIS_ID },
    ];
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    const { shares } = (await response.json()) as { shares: Array<{ displayName: string }> };
    expect(shares[0].displayName).toBe("Fremde Person");
  });

  it("nennt die Person, deren Zwischenspeicher-Zeile im fremden Mandanten liegt", async () => {
    db.identities = [
      { profile_id: TOM_PROFILE_ID, tenant_id: FOREIGN_TENANT_ID, ocis_user_id: TOM_OCIS_ID },
    ];
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    const { shares } = (await response.json()) as { shares: Array<{ displayName: string }> };
    expect(shares[0].displayName).toBe("Tom Wolf");
  });

  it("nennt die Person, deren Profil im fremden Mandanten liegt", async () => {
    db.identities = [
      { profile_id: STRANGER_PROFILE_ID, tenant_id: TENANT_ID, ocis_user_id: TOM_OCIS_ID },
    ];
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    const { shares } = (await response.json()) as { shares: Array<{ displayName: string }> };
    expect(shares[0].displayName).toBe("Fremde Person");
  });

  it("nimmt die eigene Berechtigung nicht in die Freigabeliste auf", async () => {
    // oCIS listet den Eigentuemer mit. Sich selbst einzuladen ist keine
    // Freigabe, und eine Zeile dafuer waere eine Einladung, sich das eigene
    // Recht zu entziehen.
    const ownOcisId = "ocis-mila";
    ocis.users.set(PROFILE_ID, ownOcisId);
    ocis.permissions.set(FILE_ITEM_ID, [
      { id: "perm-self", roles: ["datei-ansehen"], grantedToV2: { user: { id: ownOcisId } } },
      { id: "perm-tom", roles: ["datei-ansehen"], grantedToV2: { user: { id: TOM_OCIS_ID } } },
    ]);
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    expect(await response.json()).toEqual({
      shares: [{ permissionId: "perm-tom", displayName: "Tom Wolf", role: "viewer" }],
    });
  });

  it("liefert eine leere Liste, wenn niemand eingeladen ist", async () => {
    ocis.permissions.set(FILE_ITEM_ID, []);
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    expect(await response.json()).toEqual({ shares: [] });
  });

  it("traegt eine fremde Rolle als unbenannt, statt die Freigabe zu verstecken", async () => {
    ocis.permissions.set(FILE_ITEM_ID, [
      { id: "perm-fremd", roles: ["hochladen"], grantedToV2: { user: { id: TOM_OCIS_ID } } },
    ]);
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    expect(await response.json()).toEqual({
      shares: [{ permissionId: "perm-fremd", displayName: "Tom Wolf", role: null }],
    });
  });

  it("fragt die Berechtigungen mit dem Token der Person", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    await handler(getRequest(fileQuery));
    const permissionCall = ocis.calls.find(
      (call) => call.method === "GET" && call.path.endsWith("/permissions"),
    );
    expect(permissionCall).toBeDefined();
    expect(rolesOf(String(permissionCall?.token))).toEqual(["ocisUser"]);
  });
});

// --- DELETE /share -------------------------------------------------------

describe("DELETE /share", () => {
  beforeEach(() => {
    ocis.permissions.set(FILE_ITEM_ID, [
      { id: "perm-tom", roles: ["datei-ansehen"], grantedToV2: { user: { id: TOM_OCIS_ID } } },
    ]);
  });

  it("entzieht die Freigabe mit dem Token der Person", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("DELETE");
    const response = await handler(deleteRequest(`${fileQuery}&permissionId=perm-tom`));
    expect(response.status).toBe(200);
    expect(ocis.removed).toHaveLength(1);
    expect(ocis.removed[0]).toMatchObject({ itemId: FILE_ITEM_ID, permissionId: "perm-tom" });
    expect(rolesOf(ocis.removed[0].token)).toEqual(["ocisUser"]);
  });

  it("weist eine fehlende Kennung der Berechtigung ab, ohne oCIS zu fragen", async () => {
    const fetchSpy = stubOcis(ocis);
    const handler = await shareHandler("DELETE");
    const response = await handler(deleteRequest(fileQuery));
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("meldet eine fremde Kennung der Berechtigung als not_found", async () => {
    stubOcis(ocis);
    const handler = await shareHandler("DELETE");
    const response = await handler(deleteRequest(`${fileQuery}&permissionId=perm-fremd`));
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(ocis.removed).toEqual([]);
  });
});

// --- GET /share/recipients ----------------------------------------------

describe("GET /share/recipients", () => {
  it("nennt die Kolleginnen des eigenen Mandanten, nach Namen sortiert", async () => {
    db.profiles.push({
      id: "55555555-6666-7777-8888-999999999999",
      tenant_id: TENANT_ID,
      display_name: "Anna Ast",
      email: "anna@example.org",
    });
    stubOcis(ocis);
    const response = await (await recipientsHandler())();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      recipients: [
        { id: "55555555-6666-7777-8888-999999999999", displayName: "Anna Ast" },
        { id: TOM_PROFILE_ID, displayName: "Tom Wolf" },
      ],
    });
  });

  it("fragt oCIS nicht -- die Suche laeuft gegen die ERP-Daten", async () => {
    // Die Suche ueber die Verwaltungsidentitaet loest Personen
    // mandantenuebergreifend auf. Diese Route darf deshalb kein Adressbuch von
    // oCIS sein.
    const fetchSpy = stubOcis(ocis);
    await (await recipientsHandler())();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weicht auf die Mailadresse aus, wenn ein Anzeigename fehlt", async () => {
    db.profiles = [
      { id: PROFILE_ID, tenant_id: TENANT_ID, display_name: "Mila Bauer", email: "mila@example.org" },
      { id: TOM_PROFILE_ID, tenant_id: TENANT_ID, display_name: "  ", email: "tom@example.org" },
    ];
    stubOcis(ocis);
    const response = await (await recipientsHandler())();
    expect(await response.json()).toEqual({
      recipients: [{ id: TOM_PROFILE_ID, displayName: "tom@example.org" }],
    });
  });
});

// --- GET /api/files/shares -----------------------------------------------

describe("GET /api/files/shares", () => {
  it("ohne Sitzung mit 401, ohne oCIS-Aufruf", async () => {
    db.user = null;
    const fetchSpy = stubOcis(ocis);
    const response = await (await sharesListHandler())();
    expect(response.status).toBe(401);
    expect(await errorOf(response)).toBe("auth");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne files.read mit 403, ohne oCIS-Aufruf", async () => {
    db.permissions = new Set(["files.write", "files.share"]);
    const fetchSpy = stubOcis(ocis);
    const response = await (await sharesListHandler())();
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("liefert die eigenen Freigaben auch ohne files.share", async () => {
    db.permissions = new Set(["files.read"]);
    ocis.sharedByMe = [
      {
        id: FILE_ITEM_ID,
        name: "Angebot #1.pdf",
        file: {},
        parentReference: { driveId: PERSONAL_DRIVE_ID, path: "/Ordner" },
        permissions: [
          {
            id: "perm-tom",
            roles: ["datei-ansehen"],
            grantedToV2: { user: { id: TOM_OCIS_ID, displayName: "Tom Wolf" } },
          },
        ],
      },
    ];
    stubOcis(ocis);
    const response = await (await sharesListHandler())();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      shares: [
        {
          driveId: PERSONAL_DRIVE_ID,
          path: FILE_PATH,
          name: "Angebot #1.pdf",
          isFolder: false,
          spaceKind: "personal",
          recipients: [{ permissionId: "perm-tom", displayName: "Tom Wolf", role: "viewer" }],
        },
      ],
    });
    expect(ocis.calls.some((call) => call.path.includes("/dav/spaces/"))).toBe(false);
    expect(ocis.calls.some((call) => call.path.endsWith("/permissions"))).toBe(false);
  });

  it("holt Berechtigungen nach, wenn sharedByMe keine liefert", async () => {
    ocis.sharedByMe = [
      {
        id: FILE_ITEM_ID,
        name: "Angebot #1.pdf",
        file: {},
        parentReference: { driveId: PERSONAL_DRIVE_ID, path: "/Ordner" },
        permissions: [],
      },
    ];
    ocis.permissions.set(FILE_ITEM_ID, [
      { id: "perm-tom", roles: ["datei-ansehen"], grantedToV2: { user: { id: TOM_OCIS_ID } } },
    ]);
    stubOcis(ocis);
    const response = await (await sharesListHandler())();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      shares: [
        {
          driveId: PERSONAL_DRIVE_ID,
          path: FILE_PATH,
          name: "Angebot #1.pdf",
          isFolder: false,
          spaceKind: "personal",
          recipients: [{ permissionId: "perm-tom", displayName: "Tom Wolf", role: "viewer" }],
        },
      ],
    });
    expect(ocis.calls.some((call) => call.path.endsWith("/permissions"))).toBe(true);
  });

  it("liefert eine leere Liste, wenn niemand etwas von der Person sieht", async () => {
    stubOcis(ocis);
    const response = await (await sharesListHandler())();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ shares: [] });
  });
});

// --- Was eine Fehlerantwort nicht verraet --------------------------------

describe("Fehlerantworten", () => {
  it("tragen weder Token noch interne Adresse", async () => {
    ocis.propfind.clear();
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    const body = await response.text();
    expect(body).toBe(JSON.stringify({ error: "not_found" }));
    expect(body).not.toContain("files.example");
    expect(body).not.toContain("Bearer");
    expect(body).not.toContain("eyJ");
  });

  it("werden nicht zwischengespeichert", async () => {
    db.user = null;
    stubOcis(ocis);
    const handler = await shareHandler("GET");
    const response = await handler(getRequest(fileQuery));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
