/**
 * Die drei Lese-Routen der Dateiablage.
 *
 * Geprueft wird vor allem der **verweigerte** Fall: ohne Sitzung, ohne
 * `files.read`, mit abgeschaltetem Modul, ohne Mandant und mit einer fremden
 * Space-Kennung darf keine der drei Routen etwas herausgeben. Der Nachweis, dass
 * dabei auch kein Aufruf an oCIS rausgeht, gehoert dazu: eine Route, die erst
 * fragt und dann ablehnt, waere ein Existenz-Orakel fuer fremde Spaces
 * (Sicherheitsauflage 2).
 *
 * Die Attrappen sind dieselben wie in `access.test.ts`, um dieselbe Grenze
 * herum: Datenbank, Laufzeitkonfiguration und oCIS. Uebersetzt wird mit einem
 * Uebersetzer, der den Schluessel in Klammern zurueckgibt -- so laesst sich
 * belegen, dass die Beschriftung aus dem i18n-Zweig kommt und nicht aus dem
 * Space-Namen in oCIS.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StoredFilesConfig } from "@/lib/database/runtime.server";
import { FILES_CASES_SPACE_ID } from "../cases-space";
import { FILES_OUTGOING_SPACE_ID } from "../outgoing-space";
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

/**
 * Der Uebersetzer gibt den Schluessel geklammert zurueck. Ein Test, der den
 * echten deutschen Text erwartete, wuerde gruen bleiben, wenn die Route den
 * Text fest verdrahtet -- so muss sie den Schluessel wirklich nachschlagen.
 */
vi.mock("@/i18n/server", () => ({
  getServerTranslator: async () => ({
    t: (key: string) => `[${key}]`,
    locale: "de",
    messages: {},
  }),
}));

// --- Datenbank-Attrappe ---------------------------------------------------

type Row = Record<string, unknown> | null;

type DbState = {
  user: { id: string; email: string | null } | null;
  tenantId: string | null;
  profile: Row;
  settings: Row;
  space: Row;
  permissions: Set<string>;
};

function freshDb(): DbState {
  return {
    user: { id: PROFILE_ID, email: "mila@example.org" },
    tenantId: TENANT_ID,
    profile: { id: PROFILE_ID, display_name: "Mila Bauer", email: "mila@example.org" },
    settings: { files_module_enabled: true },
    space: { drive_id: COMPANY_DRIVE_ID },
    // Büro-Konto: finance.read macht kaufmännische Namen wie „Angebot“ sichtbar
    // (site-document-guard); die Baustellen-Sperre prüft ein eigener Fall.
    permissions: new Set(["files.read", "files.write", "files.share", "files.manage", "finance.read"]),
  };
}

function resultFor(db: DbState, schema: string, table: string): { data: Row; error: unknown } {
  if (schema === "public" && table === "profiles") return { data: db.profile, error: null };
  if (schema === "public" && table === "tenant_settings") return { data: db.settings, error: null };
  if (schema === "files" && table === "tenant_spaces") return { data: db.space, error: null };
  throw new Error(`unerwartete Tabelle ${schema}.${table}`);
}

function table(db: DbState, schema: string, name: string) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: async () => resultFor(db, schema, name),
    single: async () => resultFor(db, schema, name),
    upsert: async (values: Record<string, unknown>) => {
      db.space = { drive_id: values.drive_id };
      return { error: null };
    },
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

const PROFILE_ID = "11111111-2222-3333-4444-555555555555";
const TENANT_ID = "99999999-8888-7777-6666-555555555555";
const PERSONAL_DRIVE_ID = "storage-users-1$persoenlich";
const COMPANY_DRIVE_ID = "storage-users-1$unternehmen";
/** Der Unternehmens-Space eines **anderen** Mandanten derselben Installation. */
const FOREIGN_COMPANY_DRIVE_ID = "storage-users-1$unternehmen-fremd";
const SHARES_DRIVE_ID = "a0ca6a90$shares";
const FOREIGN_DRIVE_ID = "storage-users-1$fremd";
const COMPANY_SPACE_NAME = `EasyERP Unternehmen ${TENANT_ID}`;

type FakeDrive = { id: string; name: string; driveType: string; root?: { id: string } };

type OcisState = {
  /** Die Space-Liste der Person -- genau ihre Mitgliedschaften. */
  myDrives: FakeDrive[];
  /** Eingehende Freigaben, wie `sharedWithMe` sie beschreibt. */
  shares: Array<{ name: string; driveId: string }>;
  /** Antwort auf ein PROPFIND, je Space-Kennung. */
  propfind: Map<string, string>;
  /** Inhalt einer Datei, je `driveId\u0000pfad`. */
  content: Map<string, { body: string; contentType: string }>;
  /** Status, mit dem oCIS jede WebDAV-Anfrage beantwortet -- 0 heisst "normal". */
  davStatus: number;
  calls: Array<{ method: string; path: string }>;
};

function freshOcis(): OcisState {
  return {
    myDrives: [
      { id: PERSONAL_DRIVE_ID, name: "Mila Bauer", driveType: "personal" },
      {
        id: COMPANY_DRIVE_ID,
        name: COMPANY_SPACE_NAME,
        driveType: "project",
        root: { id: `${COMPANY_DRIVE_ID}!wurzel` },
      },
    ],
    shares: [{ name: "Angebote", driveId: SHARES_DRIVE_ID }],
    propfind: new Map(),
    content: new Map(),
    davStatus: 0,
    calls: [],
  };
}

/** Eine `d:response`, wie oCIS sie liefert: zwei propstat-Bloecke, 200 und 404. */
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
  <d:propstat>
    <d:status>HTTP/1.1 404 Not Found</d:status>
    <d:prop><oc:audio/></d:prop>
  </d:propstat>
</d:response>`;
}

function multistatus(driveId: string, children: Array<{ name: string; folder: boolean }>): string {
  const prefix = `/dav/spaces/${driveId}/`;
  const body = children
    .map(({ name, folder }) =>
      davResponse(`${prefix}${name}${folder ? "/" : ""}`, name, folder),
    )
    .join("\n");
  return `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${davResponse(prefix, "Persoenlich", true)}
${body}
</d:multistatus>`;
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
      return json({
        value: ocis.shares.map((share) => ({
          name: share.name,
          parentReference: { driveId: share.driveId },
        })),
      });
    }

    if (path.startsWith("/dav/spaces/")) {
      if (ocis.davStatus !== 0) {
        return new Response("<html>oCIS at http://ocis.internal:9200 sagt nein</html>", {
          status: ocis.davStatus,
        });
      }
      const rest = path.slice("/dav/spaces/".length);
      const driveId = rest.slice(0, rest.indexOf("/"));
      const relative = rest.slice(driveId.length + 1);
      if (method === "PROPFIND") {
        const xml = ocis.propfind.get(driveId);
        if (xml === undefined) return new Response(null, { status: 404 });
        return new Response(xml, { status: 207, headers: { "content-type": "application/xml" } });
      }
      if (method === "GET") {
        const entry = ocis.content.get(`${driveId}\u0000${relative}`);
        if (entry === undefined) return new Response(null, { status: 404 });
        return new Response(entry.body, {
          status: 200,
          headers: { "content-type": entry.contentType, "content-length": String(entry.body.length) },
        });
      }
    }
    throw new Error(`unerwarteter oCIS-Aufruf ${method} ${path}`);
  });
  vi.stubGlobal("fetch", handler);
  return handler;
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

/**
 * Der Pfad steht je Route ausgeschrieben da: eine Zeichenkettenschablone im
 * Import laesst Vite bei jedem Lauf eine Warnung ausgeben, und eine Warnung,
 * die immer da ist, verdeckt die auffaelligen.
 */
const ROUTE_MODULES = {
  spaces: () => import("@/app/api/files/spaces/route"),
  list: () => import("@/app/api/files/list/route"),
  download: () => import("@/app/api/files/download/route"),
} as const;

async function loadRoute(name: keyof typeof ROUTE_MODULES): Promise<Handler> {
  vi.resetModules();
  const mod = (await ROUTE_MODULES[name]()) as { GET: Handler };
  return mod.GET;
}

const spacesRequest = () => new Request("https://erp.example/api/files/spaces");

const listRequest = (query: string) =>
  new Request(`https://erp.example/api/files/list${query}`);

const downloadRequest = (query: string) =>
  new Request(`https://erp.example/api/files/download${query}`);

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
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// --- Verweigerter Zugang, alle drei Routen -------------------------------

const ROUTES = [
  { name: "spaces" as const, request: spacesRequest },
  { name: "list" as const, request: () => listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=`) },
  {
    name: "download" as const,
    request: () => downloadRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=Notiz.txt`),
  },
];

describe.each(ROUTES)("$name weist ab", ({ name, request }) => {
  it("ohne Sitzung mit 401", async () => {
    db.user = null;
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute(name))(request());
    expect(response.status).toBe(401);
    expect(await errorOf(response)).toBe("auth");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne files.read mit 403", async () => {
    db.permissions = new Set(["files.write", "files.share", "files.manage"]);
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute(name))(request());
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne wirksamen Mandanten", async () => {
    db.tenantId = null;
    db.profile = { id: PROFILE_ID, tenant_id: null, active_tenant_id: null };
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute(name))(request());
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("tenant");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// --- Verweigerte Space-Kennung -------------------------------------------

const TARGETED = [
  { name: "list" as const, build: listRequest },
  { name: "download" as const, build: downloadRequest },
];

describe.each(TARGETED)("$name und die Space-Kennung", ({ name, build }) => {
  it("weist eine fremde Kennung mit 404 ab, ohne sie anzufassen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute(name))(
      build(`?driveId=${FOREIGN_DRIVE_ID}&path=Notiz.txt`),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    // Kein WebDAV-Aufruf: sonst waere die Antwortzeit ein Existenz-Orakel.
    expect(
      fetchSpy.mock.calls.some(([input]) => String(input).includes("/dav/spaces/")),
    ).toBe(false);
  });

  it("laesst eine eingehende Freigabe zu, obwohl sie nicht in me/drives steht", async () => {
    // `listMyDrives` filtert den virtuellen Shares-Behaelter heraus. Wer die
    // Erlaubnisliste darauf verkuerzt, sperrt jede eingehende Freigabe aus.
    ocis.propfind.set(SHARES_DRIVE_ID, multistatus(SHARES_DRIVE_ID, []));
    ocis.content.set(`${SHARES_DRIVE_ID}\u0000Notiz.txt`, {
      body: "geteilt",
      contentType: "text/plain",
    });
    stubOcis(ocis);
    const response = await (await loadRoute(name))(
      build(`?driveId=${SHARES_DRIVE_ID}&path=Notiz.txt`),
    );
    expect(response.status).toBe(200);
  });

  it("sperrt den Unternehmens-Space eines anderen Mandanten aus", async () => {
    // Eine Mitgliedschaft in oCIS endet nicht beim Mandantenwechsel: der Space
    // steht weiter in `me/drives` der Person. Erlaubt ist er trotzdem nur im
    // Mandanten, dem er laut `files.tenant_spaces` gehoert.
    ocis.myDrives.push({
      id: FOREIGN_COMPANY_DRIVE_ID,
      name: "EasyERP Unternehmen anderer-mandant",
      driveType: "project",
      root: { id: `${FOREIGN_COMPANY_DRIVE_ID}!wurzel` },
    });
    ocis.propfind.set(FOREIGN_COMPANY_DRIVE_ID, multistatus(FOREIGN_COMPANY_DRIVE_ID, []));
    ocis.content.set(`${FOREIGN_COMPANY_DRIVE_ID}\u0000Notiz.txt`, {
      body: "fremd",
      contentType: "text/plain",
    });
    stubOcis(ocis);
    const response = await (await loadRoute(name))(
      build(`?driveId=${FOREIGN_COMPANY_DRIVE_ID}&path=Notiz.txt`),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
  });

  it("laesst den Unternehmens-Space des eigenen Mandanten zu", async () => {
    // Die Gegenprobe: die Mandantenklammer sperrt nicht jeden Projekt-Space
    // aus, sondern genau die, die einem anderen Mandanten gehoeren.
    ocis.propfind.set(COMPANY_DRIVE_ID, multistatus(COMPANY_DRIVE_ID, []));
    ocis.content.set(`${COMPANY_DRIVE_ID}\u0000Notiz.txt`, {
      body: "eigen",
      contentType: "text/plain",
    });
    stubOcis(ocis);
    const response = await (await loadRoute(name))(
      build(`?driveId=${COMPANY_DRIVE_ID}&path=Notiz.txt`),
    );
    expect(response.status).toBe(200);
  });

  it("weist eine fehlende Kennung mit 404 ab, ohne oCIS zu fragen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute(name))(build("?path=Notiz.txt"));
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weist einen Pfad mit Verzeichnisverweis ab -- auch kodiert", async () => {
    const fetchSpy = stubOcis(ocis);
    for (const path of ["../geheim", "Projekte/%2e%2e/geheim"]) {
      const response = await (await loadRoute(name))(
        build(`?driveId=${PERSONAL_DRIVE_ID}&path=${encodeURIComponent(path)}`),
      );
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_path");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// --- GET /api/files/spaces -----------------------------------------------

describe("GET /api/files/spaces", () => {
  it("liefert Persoenlich, Unternehmen, Vorgaenge, eingehende Freigaben und Meine Freigaben", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("spaces"))(spacesRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      spaces: [
        { id: PERSONAL_DRIVE_ID, name: "[files.spaces.personal]", kind: "personal" },
        { id: COMPANY_DRIVE_ID, name: "[files.spaces.company]", kind: "company" },
        { id: FILES_CASES_SPACE_ID, name: "[files.spaces.cases]", kind: "cases" },
        { id: SHARES_DRIVE_ID, name: "[files.spaces.shared]", kind: "shared" },
        { id: FILES_OUTGOING_SPACE_ID, name: "[files.spaces.outgoing]", kind: "outgoing" },
      ],
    });
  });

  it("beschriftet den Unternehmens-Bereich nicht mit dem Space-Namen aus oCIS", async () => {
    // Der Name in oCIS traegt die Mandanten-Kennung -- die gehoert nicht in die
    // Oberflaeche.
    stubOcis(ocis);
    const response = await (await loadRoute("spaces"))(spacesRequest());
    const body = JSON.stringify(await response.json());
    expect(body).not.toContain(COMPANY_SPACE_NAME);
    expect(body).not.toContain(TENANT_ID);
  });

  it("holt die Space-Liste der Person nur einmal", async () => {
    // Die Bereitstellung des Unternehmens-Space braucht dieselbe Liste. Ein
    // zweiter Abruf waere ein zweiter Weg zu oCIS je Oeffnen des Moduls
    // (Auflage aus Task 12).
    const fetchSpy = stubOcis(ocis);
    await (await loadRoute("spaces"))(spacesRequest());
    const driveCalls = fetchSpy.mock.calls.filter(([input]) =>
      String(input).endsWith("/graph/v1.0/me/drives"),
    );
    expect(driveCalls).toHaveLength(1);
  });

  it("fuehrt einen Space nur einmal auf, auch bei mehreren Freigaben", async () => {
    // Alle eingehenden Freigaben haengen im selben Shares-Behaelter und tragen
    // deshalb dieselbe Kennung. Zwei Eintraege mit derselben Kennung waeren
    // zwei Bereiche, die auf dasselbe zeigen.
    ocis.shares = [
      { name: "Angebote", driveId: SHARES_DRIVE_ID },
      { name: "Vertraege", driveId: SHARES_DRIVE_ID },
    ];
    stubOcis(ocis);
    const response = await (await loadRoute("spaces"))(spacesRequest());
    const { spaces } = (await response.json()) as { spaces: Array<{ id: string }> };
    expect(spaces.map((space) => space.id)).toEqual([
      PERSONAL_DRIVE_ID,
      COMPANY_DRIVE_ID,
      FILES_CASES_SPACE_ID,
      SHARES_DRIVE_ID,
      FILES_OUTGOING_SPACE_ID,
    ]);
  });

  it("laesst den Bereich weg, wenn es keine eingehende Freigabe gibt", async () => {
    ocis.shares = [];
    stubOcis(ocis);
    const response = await (await loadRoute("spaces"))(spacesRequest());
    const { spaces } = (await response.json()) as { spaces: Array<{ kind: string }> };
    expect(spaces.map((space) => space.kind)).toEqual([
      "personal",
      "company",
      "cases",
      "outgoing",
    ]);
  });
});

// --- GET /api/files/list -------------------------------------------------

describe("GET /api/files/list", () => {
  beforeEach(() => {
    ocis.propfind.set(
      PERSONAL_DRIVE_ID,
      multistatus(PERSONAL_DRIVE_ID, [
        { name: "Projekte", folder: true },
        { name: "Notiz.txt", folder: false },
      ]),
    );
  });

  it("liefert den Inhalt des Ordners", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=`),
    );
    expect(response.status).toBe(200);
    const { entries } = (await response.json()) as { entries: Array<Record<string, unknown>> };
    expect(entries).toEqual([
      {
        name: "Projekte",
        path: "Projekte",
        isFolder: true,
        sizeBytes: 12,
        modifiedAt: "2026-08-21T10:00:00.000Z",
        itemId: "Projekte-id",
        shared: false,
        childCount: 0,
      },
      {
        name: "Notiz.txt",
        path: "Notiz.txt",
        isFolder: false,
        sizeBytes: 7,
        modifiedAt: "2026-08-21T10:00:00.000Z",
        itemId: "Notiz.txt-id",
        shared: false,
      },
    ]);
  });

  it("haelt uebersprungene Eintraege im Serverprotokoll fest, nicht im Antwortvertrag", async () => {
    // Ein Name, den die Pfadpruefung abweist, kostet seinen Eintrag. Wer die
    // Datei im Explorer sucht, findet sie nicht -- und ohne diese Zeile im
    // Protokoll gaebe es keinen Anhaltspunkt, warum.
    ocis.propfind.set(
      PERSONAL_DRIVE_ID,
      multistatus(PERSONAL_DRIVE_ID, [
        { name: "Notiz.txt", folder: false },
        { name: "..", folder: false },
        { name: ".", folder: true },
      ]),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=`),
    );
    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body)).toEqual(["entries"]);
    expect((body.entries as unknown[]).length).toBe(1);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("2 Eintrag");
    // Ohne Pfad: Dateinamen koennen personenbezogen sein, und das Serverprotokoll
    // hat andere Leser als die Ablage. Der Space genuegt, um die Stelle zu finden.
    expect(warn.mock.calls[0]?.[1]).toEqual({ driveId: PERSONAL_DRIVE_ID });
  });

  it("schreibt den Pfad nicht ins Protokoll", async () => {
    ocis.propfind.set(
      PERSONAL_DRIVE_ID,
      `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${davResponse(`/dav/spaces/${PERSONAL_DRIVE_ID}/Kuendigung/`, "Kuendigung", true)}
${davResponse(`/dav/spaces/${PERSONAL_DRIVE_ID}/Kuendigung/..`, "..", false)}
</d:multistatus>`,
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stubOcis(ocis);
    await (await loadRoute("list"))(listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=Kuendigung`));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls[0])).not.toContain("Kuendigung");
  });

  it("schweigt, wenn nichts uebersprungen wurde", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stubOcis(ocis);
    await (await loadRoute("list"))(listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=`));
    expect(warn).not.toHaveBeenCalled();
  });

  it("nimmt einen Unterordner als Pfad an", async () => {
    ocis.propfind.set(
      PERSONAL_DRIVE_ID,
      `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${davResponse(`/dav/spaces/${PERSONAL_DRIVE_ID}/Projekte/`, "Projekte", true)}
${davResponse(`/dav/spaces/${PERSONAL_DRIVE_ID}/Projekte/Angebot.pdf`, "Angebot.pdf", false)}
</d:multistatus>`,
    );
    stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=Projekte`),
    );
    const { entries } = (await response.json()) as { entries: Array<{ path: string }> };
    expect(entries.map((entry) => entry.path)).toEqual(["Projekte/Angebot.pdf"]);
  });

  it("blendet kaufmännische Dokumente für ein Konto ohne Finanzrechte aus", async () => {
    db.permissions = new Set(["files.read", "files.write", "files.share", "files.manage"]);
    ocis.propfind.set(
      PERSONAL_DRIVE_ID,
      `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${davResponse(`/dav/spaces/${PERSONAL_DRIVE_ID}/Projekte/`, "Projekte", true)}
${davResponse(`/dav/spaces/${PERSONAL_DRIVE_ID}/Projekte/Angebot.pdf`, "Angebot.pdf", false)}
</d:multistatus>`,
    );
    stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=Projekte`),
    );
    const { entries } = (await response.json()) as { entries: Array<{ path: string }> };
    expect(entries).toEqual([]);
  });

  it("weist den reservierten Unternehmenspfad ERP ab, ohne oCIS nach Inhalt zu fragen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${COMPANY_DRIVE_ID}&path=ERP`),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy.mock.calls.some(([input]) => String(input).includes("/dav/spaces/"))).toBe(
      false,
    );
  });

  it("blendet den Eintrag ERP in der Unternehmenswurzel aus", async () => {
    ocis.propfind.set(
      COMPANY_DRIVE_ID,
      multistatus(COMPANY_DRIVE_ID, [
        { name: "Projekte", folder: true },
        { name: "ERP", folder: true },
      ]),
    );
    stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${COMPANY_DRIVE_ID}&path=`),
    );
    expect(response.status).toBe(200);
    const { entries } = (await response.json()) as { entries: Array<{ name: string }> };
    expect(entries.map((entry) => entry.name)).toEqual(["Projekte"]);
  });
});

// --- GET /api/files/download ---------------------------------------------

describe("GET /api/files/download", () => {
  beforeEach(() => {
    ocis.content.set(`${PERSONAL_DRIVE_ID}\u0000Ordner/Übersicht (2).pdf`, {
      body: "inhalt",
      contentType: "application/pdf",
    });
  });

  it("reicht den Inhalt durch und setzt die Kopfzeilen des Browsers", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(
        `?driveId=${PERSONAL_DRIVE_ID}&path=${encodeURIComponent("Ordner/Übersicht (2).pdf")}`,
      ),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("private, max-age=0, must-revalidate");
    // RFC 8187: Klammern gehoeren nicht zu attr-char und muessen kodiert sein.
    expect(response.headers.get("content-disposition")).toBe(
      "attachment; filename*=UTF-8''%C3%9Cbersicht%20%282%29.pdf",
    );
    expect(await response.text()).toBe("inhalt");
  });

  it("liefert mit inline=1 nur sichere Typen als Vorschau", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(
        `?driveId=${PERSONAL_DRIVE_ID}&path=${encodeURIComponent("Ordner/Übersicht (2).pdf")}&inline=1`,
      ),
    );
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe(
      "inline; filename*=UTF-8''%C3%9Cbersicht%20%282%29.pdf",
    );
  });

  it("liefert Markdown mit inline=1 als Textvorschau, nicht als Anhang", async () => {
    ocis.content.set(`${PERSONAL_DRIVE_ID}\u0000Protokoll.md`, {
      body: "# Titel\n\nAbsatz",
      contentType: "text/markdown",
    });
    stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=Protokoll.md&inline=1`),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/markdown");
    expect(response.headers.get("content-disposition")).toMatch(/^inline;/);
    expect(await response.text()).toBe("# Titel\n\nAbsatz");
  });

  it("gibt den Inhalt als Datenstrom weiter, statt ihn zu sammeln", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(
        `?driveId=${PERSONAL_DRIVE_ID}&path=${encodeURIComponent("Ordner/Übersicht (2).pdf")}`,
      ),
    );
    expect(response.body).toBeInstanceOf(ReadableStream);
  });

  it("klemmt einen nicht zugelassenen Inhaltstyp auf application/octet-stream", async () => {
    // Der Typ kommt aus einer fremden Quelle. Ungeprueft uebernommen waere er
    // der Weg zu gespeichertem XSS.
    ocis.content.set(`${PERSONAL_DRIVE_ID}\u0000boese.html`, {
      body: "<script>alert(1)</script>",
      contentType: "text/html",
    });
    stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=boese.html`),
    );
    expect(response.headers.get("content-type")).toBe("application/octet-stream");
    expect(response.headers.get("content-disposition")).toContain("attachment;");
  });

  it("liefert HTML auch mit inline=1 nicht als Vorschau", async () => {
    ocis.content.set(`${PERSONAL_DRIVE_ID}\u0000boese.html`, {
      body: "<script>alert(1)</script>",
      contentType: "text/html",
    });
    stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=boese.html&inline=1`),
    );
    expect(response.headers.get("content-type")).toBe("application/octet-stream");
    expect(response.headers.get("content-disposition")).toContain("attachment;");
  });

  it("weist die Space-Wurzel ab -- sie ist keine Datei", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=`),
    );
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe("invalid_path");
    // Gar kein Aufruf: eine Anfrage, die schon an der Form scheitert, darf oCIS
    // nicht erreichen -- auch nicht fuer die Space-Pruefung.
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("meldet eine fehlende Datei als not_found", async () => {
    stubOcis(ocis);
    const response = await (await loadRoute("download"))(
      downloadRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=gibtsnicht.pdf`),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
  });
});

// --- Was eine Fehlerantwort nicht verraet --------------------------------

describe("Fehlerantworten", () => {
  it("tragen weder Token noch interne Adresse", async () => {
    ocis.davStatus = 500;
    stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=`),
    );
    expect(response.status).toBe(502);
    const body = await response.text();
    expect(body).toBe(JSON.stringify({ error: "ocis_unavailable" }));
    expect(body).not.toContain("ocis.internal");
    expect(body).not.toContain("Bearer");
    expect(body).not.toContain("eyJ");
  });

  it("melden einen abgewiesenen Zugriff auf oCIS nicht als eigene Anmeldung", async () => {
    // 401 heisst: unser Token wurde abgewiesen. Ein 401 an den Browser hiesse
    // fuer ihn "melde dich neu an" -- er kann daran aber nichts aendern.
    ocis.davStatus = 401;
    stubOcis(ocis);
    const response = await (await loadRoute("list"))(
      listRequest(`?driveId=${PERSONAL_DRIVE_ID}&path=`),
    );
    expect(response.status).toBe(502);
    expect(await errorOf(response)).toBe("ocis_unauthorized");
  });

  it("werden nicht zwischengespeichert", async () => {
    db.user = null;
    stubOcis(ocis);
    const response = await (await loadRoute("spaces"))(spacesRequest());
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
