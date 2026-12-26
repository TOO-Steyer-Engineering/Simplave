/**
 * Die Schreib-Routen der Dateiablage: Ordner anlegen, umbenennen, loeschen.
 *
 * Diese Routen sind die ersten, die etwas **veraendern**. Daraus folgen zwei
 * Pruefungen, die es bei den Lese-Routen nicht zu machen gab, und beide sind
 * hier die eigentliche Aussage:
 *
 * 1. **Schreiben verlangt `files.write`.** Eine Person mit ausschliesslich
 *    `files.read` darf keine der drei Aktionen ausloesen -- und die Abweisung
 *    faellt vor jeder Pfadpruefung, sonst waere die Fehlermeldung ein Hinweis
 *    darauf, was mit dem Recht moeglich gewesen waere.
 * 2. **Die Wurzel eines Space ist kein Eintrag.** Ein Loeschpfad, der die Wurzel
 *    raeumt, ist praktisch dasselbe wie den Space zu loeschen
 *    (Sicherheitsauflage 5).
 *
 * Die oCIS-Attrappe ist hier absichtlich mehr als ein Rueckgabewert: sie fuehrt
 * einen kleinen Dateibaum, den MKCOL, MOVE und DELETE wirklich veraendern. Ein
 * Test, der nur den abgesetzten Aufruf zaehlt, bliebe gruen, wenn die Route auf
 * den falschen Pfad zeigt; so faellt genau das auf. Der Baum antwortet auch auf
 * PROPFIND -- damit laesst sich der Rundlauf pruefen, den der Plan von Hand
 * verlangt: anlegen, dann in der Liste wiederfinden.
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

// --- Kennungen ------------------------------------------------------------

const PROFILE_ID = "11111111-2222-3333-4444-555555555555";
const TENANT_ID = "99999999-8888-7777-6666-555555555555";
const PERSONAL_DRIVE_ID = "storage-users-1$persoenlich";
const COMPANY_DRIVE_ID = "storage-users-1$unternehmen";
/** Der Unternehmens-Space eines **anderen** Mandanten derselben Installation. */
const FOREIGN_COMPANY_DRIVE_ID = "storage-users-1$unternehmen-fremd";
const SHARES_DRIVE_ID = "a0ca6a90$shares";
const FOREIGN_DRIVE_ID = "storage-users-1$fremd";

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

// --- oCIS-Attrappe mit Dateibaum -----------------------------------------

type FakeDrive = { id: string; name: string; driveType: string; root?: { id: string } };

type DavCall = { method: string; url: string; headers: Record<string, string> };

type OcisState = {
  myDrives: FakeDrive[];
  shares: Array<{ name: string; driveId: string }>;
  /** Vorhandene Eintraege je `driveId\u0000pfad`; der Wert sagt "ist Ordner". */
  entries: Map<string, boolean>;
  /** Status, mit dem oCIS jede WebDAV-Anfrage beantwortet -- 0 heisst "normal". */
  davStatus: number;
  dav: DavCall[];
};

const entryKey = (driveId: string, path: string) => `${driveId}\u0000${path}`;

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
    shares: [{ name: "Angebote", driveId: SHARES_DRIVE_ID }],
    entries: new Map([
      [entryKey(PERSONAL_DRIVE_ID, "Projekte"), true],
      [entryKey(PERSONAL_DRIVE_ID, "Projekte/Angebot.pdf"), false],
      [entryKey(PERSONAL_DRIVE_ID, "Notiz.txt"), false],
      [entryKey(COMPANY_DRIVE_ID, "Vertraege"), true],
    ]),
    davStatus: 0,
    dav: [],
  };
}

/**
 * Zerlegt eine WebDAV-Adresse in Space und Pfad -- Segment fuer Segment
 * dekodiert.
 *
 * Segmentweise und nicht in einem Zug: ein `%2F` im Namen wuerde sonst zu einem
 * Trenner und der Baum saehe einen Pfad, den die Adresse nicht meint. Genau
 * diese Verwechslung soll die Attrappe nicht mitmachen.
 */
function davTarget(rawUrl: string): { driveId: string; path: string } {
  const segments = new URL(rawUrl).pathname.split("/").map(decodeURIComponent);
  const [, , , driveId = "", ...rest] = segments;
  return { driveId, path: rest.join("/").replace(/\/+$/u, "") };
}

const parentOf = (path: string) => {
  const index = path.lastIndexOf("/");
  return index === -1 ? "" : path.slice(0, index);
};

/** Der Eintrag selbst und alles darunter -- ein Ordner zieht seinen Inhalt mit. */
function subtreeOf(ocis: OcisState, driveId: string, path: string): string[] {
  const prefix = `${path}/`;
  return [...ocis.entries.keys()].filter((key) => {
    if (!key.startsWith(`${driveId}\u0000`)) return false;
    const rest = key.slice(driveId.length + 1);
    return rest === path || rest.startsWith(prefix);
  });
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

/** Der Inhalt eines Ordners aus dem Baum, als `d:multistatus` mit `Depth: 1`. */
function propfindBody(ocis: OcisState, driveId: string, path: string): string {
  const prefix = `/dav/spaces/${driveId}/`;
  const own = path === "" ? prefix : `${prefix}${path}/`;
  const children = subtreeOf(ocis, driveId, path)
    .map((key) => key.slice(driveId.length + 1))
    .filter((entry) => entry !== path && parentOf(entry) === path)
    .map((entry) => {
      const folder = ocis.entries.get(entryKey(driveId, entry)) === true;
      const name = entry.slice(entry.lastIndexOf("/") + 1);
      return davResponse(`${prefix}${entry}${folder ? "/" : ""}`, name, folder);
    })
    .join("\n");
  return `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${davResponse(own, path === "" ? "Persoenlich" : path.slice(path.lastIndexOf("/") + 1), true)}
${children}
</d:multistatus>`;
}

function stubOcis(ocis: OcisState) {
  const handler = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const method = init?.method ?? "GET";

    const json = (value: unknown) =>
      new Response(JSON.stringify(value), {
        status: 200,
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
    if (!url.pathname.startsWith("/dav/spaces/")) {
      throw new Error(`unerwarteter oCIS-Aufruf ${method} ${url.pathname}`);
    }

    const headers = Object.fromEntries(
      Object.entries((init?.headers ?? {}) as Record<string, string>).map(([key, value]) => [
        key.toLowerCase(),
        value,
      ]),
    );
    ocis.dav.push({ method, url: input, headers });

    if (ocis.davStatus !== 0) {
      return new Response(
        "<html>oCIS at http://ocis.internal:9200 lehnt Bearer eyJhbGciOiJSUzI1NiJ9 ab</html>",
        { status: ocis.davStatus },
      );
    }

    const { driveId, path } = davTarget(input);
    const key = entryKey(driveId, path);
    const status = (code: number) => new Response(null, { status: code });
    const parentMissing = (targetDrive: string, targetPath: string) => {
      const parent = parentOf(targetPath);
      return parent !== "" && !ocis.entries.has(entryKey(targetDrive, parent));
    };

    if (method === "PROPFIND") {
      if (path !== "" && !ocis.entries.has(key)) return status(404);
      return new Response(propfindBody(ocis, driveId, path), {
        status: 207,
        headers: { "content-type": "application/xml" },
      });
    }
    if (method === "MKCOL") {
      if (ocis.entries.has(key)) return status(405);
      if (parentMissing(driveId, path)) return status(409);
      ocis.entries.set(key, true);
      return status(201);
    }
    if (method === "MOVE") {
      if (!ocis.entries.has(key)) return status(404);
      const to = davTarget(headers.destination ?? "");
      if (to.driveId !== driveId) {
        throw new Error(`MOVE verlaesst den Space: ${driveId} -> ${to.driveId}`);
      }
      if (ocis.entries.has(entryKey(to.driveId, to.path))) return status(412);
      if (parentMissing(to.driveId, to.path)) return status(409);
      for (const moved of subtreeOf(ocis, driveId, path)) {
        const relative = moved.slice(driveId.length + 1);
        const isFolder = ocis.entries.get(moved) === true;
        ocis.entries.delete(moved);
        ocis.entries.set(entryKey(driveId, to.path + relative.slice(path.length)), isFolder);
      }
      return status(201);
    }
    if (method === "DELETE") {
      if (!ocis.entries.has(key)) return status(404);
      for (const removed of subtreeOf(ocis, driveId, path)) ocis.entries.delete(removed);
      return status(204);
    }
    throw new Error(`unerwartete WebDAV-Methode ${method}`);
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
  folder: () => import("@/app/api/files/folder/route"),
  entry: () => import("@/app/api/files/entry/route"),
} as const;

async function loadRoute(name: keyof typeof ROUTE_MODULES): Promise<Record<string, Handler>> {
  vi.resetModules();
  return (await ROUTE_MODULES[name]()) as unknown as Record<string, Handler>;
}

async function send(
  name: "folder" | "entry",
  method: "POST" | "PATCH",
  body: unknown,
): Promise<Response> {
  const handlers = await loadRoute(name);
  return handlers[method](
    new Request(`https://erp.example/api/files/${name}`, {
      method,
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const postFolder = (body: unknown) => send("folder", "POST", body);
const patchEntry = (body: unknown) => send("entry", "PATCH", body);

async function deleteEntry(query: string): Promise<Response> {
  const handlers = await loadRoute("entry");
  return handlers.DELETE(
    new Request(`https://erp.example/api/files/entry${query}`, { method: "DELETE" }),
  );
}

async function listFolder(query: string): Promise<Response> {
  vi.resetModules();
  const mod = (await import("@/app/api/files/list/route")) as { GET: Handler };
  return mod.GET(new Request(`https://erp.example/api/files/list${query}`));
}

async function errorOf(response: Response): Promise<string> {
  return ((await response.json()) as { error?: string }).error ?? "(kein Code)";
}

const query = (target: { driveId?: string; path?: string }) => {
  const params = new URLSearchParams();
  if (target.driveId !== undefined) params.set("driveId", target.driveId);
  if (target.path !== undefined) params.set("path", target.path);
  return `?${params.toString()}`;
};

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

/**
 * Dieselbe Aktion in drei Gestalten. `target` traegt Space und Pfad, damit
 * derselbe Test alle drei Routen mit einer fremden Kennung oder einem
 * unzulaessigen Pfad treffen kann.
 */
type WriteTarget = { driveId?: string; path?: string };

const ACTIONS: Array<{ name: string; run: (target: WriteTarget) => Promise<Response> }> = [
  {
    name: "POST /api/files/folder",
    run: (target) => postFolder({ ...target, name: "Neuer Ordner" }),
  },
  {
    name: "PATCH /api/files/entry",
    run: (target) => patchEntry({ ...target, newName: "Umbenannt.txt" }),
  },
  { name: "DELETE /api/files/entry", run: (target) => deleteEntry(query(target)) },
];

const VALID: WriteTarget = { driveId: PERSONAL_DRIVE_ID, path: "Notiz.txt" };

// --- Verweigerter Zugang, alle drei Aktionen -----------------------------

describe.each(ACTIONS)("$name weist ab", ({ run }) => {
  it("ohne Sitzung mit 401", async () => {
    db.user = null;
    const fetchSpy = stubOcis(ocis);
    const response = await run(VALID);
    expect(response.status).toBe(401);
    expect(await errorOf(response)).toBe("auth");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne files.read mit 403", async () => {
    db.permissions = new Set(["files.write"]);
    const fetchSpy = stubOcis(ocis);
    const response = await run(VALID);
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne files.write mit 403 -- Lesen genuegt zum Schreiben nicht", async () => {
    db.permissions = new Set(["files.read", "files.share", "files.manage"]);
    const fetchSpy = stubOcis(ocis);
    const response = await run(VALID);
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Notiz.txt"))).toBe(true);
  });

  it("ohne files.write auch dann, wenn schon der Pfad unzulaessig ist", async () => {
    // Die Rechtepruefung kommt vor der Pfadpruefung: sonst waere die
    // Fehlermeldung ein Hinweis darauf, was mit dem Recht moeglich waere.
    db.permissions = new Set(["files.read"]);
    stubOcis(ocis);
    const response = await run({ driveId: PERSONAL_DRIVE_ID, path: "../geheim" });
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
  });

  it("ohne wirksamen Mandanten", async () => {
    db.tenantId = null;
    db.profile = { id: PROFILE_ID, tenant_id: null, active_tenant_id: null };
    const fetchSpy = stubOcis(ocis);
    const response = await run(VALID);
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("tenant");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("eine fremde Space-Kennung mit 404, ohne sie anzufassen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await run({ driveId: FOREIGN_DRIVE_ID, path: "Notiz.txt" });
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(ocis.dav).toEqual([]);
    // Die Kennung selbst darf in keinem Aufruf auftauchen -- sonst waere die
    // Antwortzeit ein Existenz-Orakel (Sicherheitsauflage 2).
    expect(fetchSpy.mock.calls.some(([input]) => String(input).includes("fremd"))).toBe(false);
  });

  it("den Unternehmens-Space eines anderen Mandanten mit 404", async () => {
    // Die Mitgliedschaft aus dem frueheren Mandanten steht weiter in
    // `me/drives`; erlaubt ist der Space trotzdem nur dort, wo er laut
    // `files.tenant_spaces` hingehoert.
    ocis.myDrives.push({
      id: FOREIGN_COMPANY_DRIVE_ID,
      name: "EasyERP Unternehmen anderer-mandant",
      driveType: "project",
      root: { id: `${FOREIGN_COMPANY_DRIVE_ID}!wurzel` },
    });
    ocis.entries.set(entryKey(FOREIGN_COMPANY_DRIVE_ID, "Notiz.txt"), false);
    stubOcis(ocis);
    const response = await run({ driveId: FOREIGN_COMPANY_DRIVE_ID, path: "Notiz.txt" });
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(ocis.dav).toEqual([]);
    expect(ocis.entries.has(entryKey(FOREIGN_COMPANY_DRIVE_ID, "Notiz.txt"))).toBe(true);
  });

  it("eine fehlende Space-Kennung mit 404, ohne oCIS zu fragen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await run({ path: "Notiz.txt" });
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("einen Pfad mit Verzeichnisverweis -- auch kodiert", async () => {
    // Ein einzelner fuehrender Schraegstrich ist bewusst kein Fehler: er wird
    // entschaerft und der Pfad bleibt relativ zum Space. Jeder weitere erzeugt
    // ein leeres Segment und faellt damit durch.
    const fetchSpy = stubOcis(ocis);
    for (const path of [
      "../geheim",
      "Projekte/%2e%2e/geheim",
      "Projekte/../../geheim",
      "//etc/passwd",
    ]) {
      const response = await run({ driveId: PERSONAL_DRIVE_ID, path });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_path");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// --- POST /api/files/folder ----------------------------------------------

describe("POST /api/files/folder", () => {
  it("legt den Ordner im angegebenen Elternordner an und meldet dessen Pfad", async () => {
    stubOcis(ocis);
    const response = await postFolder({
      driveId: PERSONAL_DRIVE_ID,
      path: "Projekte",
      name: "Angebote",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ path: "Projekte/Angebote" });
    expect(ocis.entries.get(entryKey(PERSONAL_DRIVE_ID, "Projekte/Angebote"))).toBe(true);
    expect(ocis.dav.map((call) => call.method)).toEqual(["MKCOL"]);
  });

  it("legt ihn ohne Pfadangabe in der Wurzel des Space an", async () => {
    stubOcis(ocis);
    const response = await postFolder({ driveId: PERSONAL_DRIVE_ID, name: "Ablage" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ path: "Ablage" });
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Ablage"))).toBe(true);
  });

  it("kodiert den Namen genau einmal fuer die WebDAV-Adresse", async () => {
    // Der Pfadvertrag: im Inneren dekodiert, an der WebDAV-Grenze einmal
    // kodiert. Ein zweites Mal kodiert zeigte die Adresse auf keinen Ordner.
    stubOcis(ocis);
    const response = await postFolder({
      driveId: PERSONAL_DRIVE_ID,
      path: "Projekte",
      name: "Angebot #1 (neu)",
    });
    expect(await response.json()).toEqual({ path: "Projekte/Angebot #1 (neu)" });
    expect(ocis.dav[0]?.url).toBe(
      "https://files.example/dav/spaces/storage-users-1%24persoenlich/Projekte/Angebot%20%231%20%28neu%29",
    );
  });

  it("findet den neuen Ordner danach in der Liste wieder", async () => {
    // Der Rundlauf, den der Plan von Hand verlangt: anlegen, dann auflisten.
    // Er belegt, dass der zurueckgegebene Pfad derselbe ist, mit dem die
    // Leseroute den Eintrag wiederfindet.
    stubOcis(ocis);
    await postFolder({ driveId: PERSONAL_DRIVE_ID, path: "Projekte", name: "Angebot #1" });
    const response = await listFolder(query({ driveId: PERSONAL_DRIVE_ID, path: "Projekte" }));
    const { entries } = (await response.json()) as { entries: Array<{ path: string }> };
    expect(entries.map((entry) => entry.path)).toContain("Projekte/Angebot #1");
  });

  it("weist einen Namen mit Schraegstrich ab", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await postFolder({
      driveId: PERSONAL_DRIVE_ID,
      path: "",
      name: "Projekte/Untergeschoben",
    });
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe("invalid_name");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weist einen Verzeichnisverweis als Namen ab -- auch kodiert", async () => {
    stubOcis(ocis);
    for (const name of ["..", ".", "%2e%2e", "%252e%252e"]) {
      const response = await postFolder({ driveId: PERSONAL_DRIVE_ID, path: "Projekte", name });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_name");
    }
    expect(ocis.dav).toEqual([]);
  });

  it("weist einen leeren oder fehlenden Namen ab", async () => {
    stubOcis(ocis);
    for (const name of ["", "   ", undefined, 42]) {
      const response = await postFolder({ driveId: PERSONAL_DRIVE_ID, path: "", name });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_name");
    }
  });

  it("laesst 255 Zeichen zu und weist 256 ab", async () => {
    stubOcis(ocis);
    const erlaubt = "a".repeat(255);
    expect((await postFolder({ driveId: PERSONAL_DRIVE_ID, name: erlaubt })).status).toBe(200);

    const response = await postFolder({ driveId: PERSONAL_DRIVE_ID, name: "a".repeat(256) });
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe("invalid_name");
    expect(ocis.dav.map((call) => call.method)).toEqual(["MKCOL"]);
  });

  it("meldet einen vorhandenen Ordner als conflict", async () => {
    stubOcis(ocis);
    const response = await postFolder({ driveId: PERSONAL_DRIVE_ID, name: "Projekte" });
    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe("conflict");
  });

  it("meldet einen fehlenden Elternordner als conflict", async () => {
    stubOcis(ocis);
    const response = await postFolder({
      driveId: PERSONAL_DRIVE_ID,
      path: "GibtsNicht",
      name: "Neu",
    });
    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe("conflict");
  });

  it("nimmt einen unlesbaren Koerper als fehlende Kennung", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await postFolder("{kein json");
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

// --- PATCH /api/files/entry ----------------------------------------------

describe("PATCH /api/files/entry", () => {
  it("benennt im selben Ordner um und meldet den neuen Pfad", async () => {
    stubOcis(ocis);
    const response = await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "Projekte/Angebot.pdf",
      newName: "Angebot 2026.pdf",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ path: "Projekte/Angebot 2026.pdf" });
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Projekte/Angebot.pdf"))).toBe(false);
    expect(ocis.entries.get(entryKey(PERSONAL_DRIVE_ID, "Projekte/Angebot 2026.pdf"))).toBe(false);
  });

  it("nennt das Ziel im selben Space und ersetzt nichts stillschweigend", async () => {
    stubOcis(ocis);
    await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "Notiz.txt",
      newName: "Merkzettel.txt",
    });
    const [move] = ocis.dav;
    expect(move?.method).toBe("MOVE");
    expect(move?.headers.destination).toBe(
      "https://files.example/dav/spaces/storage-users-1%24persoenlich/Merkzettel.txt",
    );
    expect(move?.headers.overwrite).toBe("F");
  });

  it("zieht einen Ordner samt Inhalt mit", async () => {
    stubOcis(ocis);
    const response = await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "Projekte",
      newName: "Archiv",
    });
    expect(response.status).toBe(200);
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Archiv/Angebot.pdf"))).toBe(true);
  });

  it("verschiebt in einen anderen Ordner und behält den Namen", async () => {
    stubOcis(ocis);
    const response = await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "Projekte/Angebot.pdf",
      targetFolder: "",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ path: "Angebot.pdf" });
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Projekte/Angebot.pdf"))).toBe(false);
    expect(ocis.entries.get(entryKey(PERSONAL_DRIVE_ID, "Angebot.pdf"))).toBe(false);
  });

  it("weist newName und targetFolder zusammen ab", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "Notiz.txt",
      newName: "X.txt",
      targetFolder: "Projekte",
    });
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe("invalid_path");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weist einen Schraegstrich im neuen Namen ab -- Verschieben laeuft ueber targetFolder", async () => {
    // Mit einem Schraegstrich waere der neue Name ein Pfad, und ein `..` darin
    // waere der Weg aus dem Ordner heraus. Das bleibt `invalid_name`; ein
    // Ordnerwechsel gehoert in `targetFolder`, nicht in `newName`.
    stubOcis(ocis);
    for (const newName of ["Projekte/Angebot.pdf", "../Angebot.pdf", "%2e%2e"]) {
      const response = await patchEntry({
        driveId: PERSONAL_DRIVE_ID,
        path: "Notiz.txt",
        newName,
      });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_name");
    }
    expect(ocis.dav).toEqual([]);
  });

  it("weist die Wurzel des Space ab -- sie ist kein Eintrag", async () => {
    const fetchSpy = stubOcis(ocis);
    for (const driveId of [PERSONAL_DRIVE_ID, COMPANY_DRIVE_ID]) {
      const response = await patchEntry({ driveId, path: "", newName: "Neu" });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_path");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("meldet ein belegtes Ziel als conflict", async () => {
    stubOcis(ocis);
    const response = await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "Notiz.txt",
      newName: "Projekte",
    });
    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe("conflict");
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Notiz.txt"))).toBe(true);
  });

  it("meldet einen fehlenden Eintrag als not_found", async () => {
    stubOcis(ocis);
    const response = await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "GibtsNicht.txt",
      newName: "Neu.txt",
    });
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
  });

  it("weist Verschieben aus dem reservierten ERP-Pfad ab, ohne oCIS MOVE", async () => {
    ocis.entries.set(entryKey(COMPANY_DRIVE_ID, "ERP/order/A-1042/Scan.pdf"), false);
    ocis.entries.set(entryKey(COMPANY_DRIVE_ID, "Vertraege"), true);
    const fetchSpy = stubOcis(ocis);
    const response = await patchEntry({
      driveId: COMPANY_DRIVE_ID,
      path: "ERP/order/A-1042/Scan.pdf",
      targetFolder: "Vertraege",
    });
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy.mock.calls.some(([, init]) => init?.method === "MOVE")).toBe(false);
    expect(ocis.entries.has(entryKey(COMPANY_DRIVE_ID, "ERP/order/A-1042/Scan.pdf"))).toBe(true);
  });

  it("weist Umbenennen im reservierten ERP-Pfad ab, ohne oCIS MOVE", async () => {
    ocis.entries.set(entryKey(COMPANY_DRIVE_ID, "ERP/order/A-1042/Scan.pdf"), false);
    const fetchSpy = stubOcis(ocis);
    const response = await patchEntry({
      driveId: COMPANY_DRIVE_ID,
      path: "ERP/order/A-1042/Scan.pdf",
      newName: "Neu.pdf",
    });
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy.mock.calls.some(([, init]) => init?.method === "MOVE")).toBe(false);
  });

  it("laesst eine eingehende Freigabe zu, obwohl sie nicht in me/drives steht", async () => {
    ocis.entries.set(entryKey(SHARES_DRIVE_ID, "Angebote"), true);
    stubOcis(ocis);
    const response = await patchEntry({
      driveId: SHARES_DRIVE_ID,
      path: "Angebote",
      newName: "Angebote 2026",
    });
    expect(response.status).toBe(200);
  });
});

// --- DELETE /api/files/entry ---------------------------------------------

describe("DELETE /api/files/entry", () => {
  it("loescht den Eintrag und meldet dessen Pfad", async () => {
    stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: PERSONAL_DRIVE_ID, path: "Notiz.txt" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ path: "Notiz.txt" });
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Notiz.txt"))).toBe(false);
  });

  it("loescht einen Ordner samt Inhalt", async () => {
    stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: PERSONAL_DRIVE_ID, path: "Projekte" }));
    expect(response.status).toBe(200);
    expect(ocis.entries.has(entryKey(PERSONAL_DRIVE_ID, "Projekte/Angebot.pdf"))).toBe(false);
  });

  it("weist die Wurzel des Unternehmens-Space eigens ab", async () => {
    // Sicherheitsauflage 5: der Unternehmens-Space laesst sich nicht loeschen.
    // Seine Wurzel zu raeumen waere praktisch dasselbe.
    const fetchSpy = stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: COMPANY_DRIVE_ID, path: "" }));
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("company_space_undeletable");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(ocis.entries.has(entryKey(COMPANY_DRIVE_ID, "Vertraege"))).toBe(true);
  });

  it("weist die Wurzel auch ohne Pfadangabe ab", async () => {
    stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: COMPANY_DRIVE_ID }));
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("company_space_undeletable");
  });

  it("weist die Wurzel jedes anderen Space als unzulaessigen Pfad ab", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: PERSONAL_DRIVE_ID, path: "" }));
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe("invalid_path");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("loescht im Unternehmens-Space alles ausser der Wurzel", async () => {
    stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: COMPANY_DRIVE_ID, path: "Vertraege" }));
    expect(response.status).toBe(200);
    expect(ocis.entries.has(entryKey(COMPANY_DRIVE_ID, "Vertraege"))).toBe(false);
  });

  it("meldet einen fehlenden Eintrag als not_found", async () => {
    stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: PERSONAL_DRIVE_ID, path: "GibtsNicht" }));
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
  });
});

// --- Was eine Fehlerantwort nicht verraet --------------------------------

describe("Fehlerantworten der Schreib-Routen", () => {
  it("tragen weder Token noch interne Adresse", async () => {
    ocis.davStatus = 500;
    stubOcis(ocis);
    const response = await postFolder({ driveId: PERSONAL_DRIVE_ID, name: "Neu" });
    expect(response.status).toBe(502);
    const body = await response.text();
    expect(body).toBe(JSON.stringify({ error: "ocis_unavailable" }));
    expect(body).not.toContain("ocis.internal");
    expect(body).not.toContain("Bearer");
    expect(body).not.toContain("eyJ");
  });

  it("melden einen abgewiesenen Zugriff auf oCIS nicht als eigene Anmeldung", async () => {
    ocis.davStatus = 401;
    stubOcis(ocis);
    const response = await deleteEntry(query({ driveId: PERSONAL_DRIVE_ID, path: "Notiz.txt" }));
    expect(response.status).toBe(502);
    expect(await errorOf(response)).toBe("ocis_unauthorized");
  });

  it("werden nicht zwischengespeichert -- und die Erfolgsantwort auch nicht", async () => {
    stubOcis(ocis);
    const ok = await patchEntry({
      driveId: PERSONAL_DRIVE_ID,
      path: "Notiz.txt",
      newName: "Neu.txt",
    });
    expect(ok.headers.get("cache-control")).toBe("no-store");

    db.user = null;
    const denied = await postFolder({ driveId: PERSONAL_DRIVE_ID, name: "Neu" });
    expect(denied.headers.get("cache-control")).toBe("no-store");
  });
});
