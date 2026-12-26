/**
 * Die beiden Upload-Routen der Dateiablage.
 *
 * Geprueft wird vor allem der **verweigerte** Fall: ohne Sitzung, ohne
 * `files.read`, ohne `files.write`, mit abgeschaltetem Modul, ohne Mandant, mit
 * fremder Space-Kennung und mit **fremder Upload-Sitzung** darf keine der
 * beiden Routen etwas bewegen. Dazu der Nachweis, dass dabei kein Aufruf an
 * oCIS rausgeht -- eine Route, die erst hochlaedt und dann ablehnt, waere ein
 * Orakel und ein halb geschriebener Inhalt.
 *
 * Der Kern des Moduls ist aber der **wiederaufgenommene** Upload. Die oCIS-
 * Attrappe sammelt die Bytes deshalb wirklich ein und prueft den Versatz wie
 * ein TUS-Server: nur so laesst sich belegen, dass nach einem Abbruch genau die
 * urspruengliche Datei entsteht und nicht eine, in der Bytes doppelt oder gar
 * nicht stehen. Ein Durchlauf in einem Stueck wuerde das nicht zeigen.
 *
 * Die Attrappen sind dieselben wie in `read-routes.test.ts`, um dieselbe Grenze
 * herum: Datenbank, Laufzeitkonfiguration und oCIS.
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
const OTHER_PROFILE_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const TENANT_ID = "99999999-8888-7777-6666-555555555555";
const PERSONAL_DRIVE_ID = "storage-users-1$persoenlich";
const PERSONAL_DRIVE_ENCODED = "storage-users-1%24persoenlich";
const COMPANY_DRIVE_ID = "storage-users-1$unternehmen";
const FOREIGN_DRIVE_ID = "storage-users-1$fremd";
const BASE = "https://files.example";

/** Der interne Zeiger, den oCIS beim Anlegen meldet -- er darf nie nach aussen. */
const uploadLocation = (id: string) => `${BASE}/data/eyJhbGciOiJIUzI1NiJ9.${id}`;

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
    permissions: new Set(["files.read", "files.write", "files.share", "files.manage"]),
  };
}

/** Wechselt die angemeldete Person -- fuer den Fall der fremden Sitzung. */
function signInAs(db: DbState, profileId: string, email: string): void {
  db.user = { id: profileId, email };
  db.profile = { id: profileId, display_name: "Zweite Person", email };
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

// --- oCIS-Attrappe: ein TUS-Server, der die Bytes wirklich einsammelt ------

type FakeDrive = { id: string; name: string; driveType: string; root?: { id: string } };

/** Ein angelegter Upload: die angekuendigte Laenge und das, was bisher ankam. */
type FakeUpload = { length: number; bytes: number[] };

type OcisState = {
  myDrives: FakeDrive[];
  shares: Array<{ name: string; driveId: string }>;
  uploads: Map<string, FakeUpload>;
  /** Status, mit dem oCIS jeden TUS-Aufruf beantwortet -- 0 heisst "normal". */
  tusStatus: number;
  calls: Array<{ method: string; url: string; headers: Record<string, string> }>;
};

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
    shares: [],
    uploads: new Map(),
    tusStatus: 0,
    calls: [],
  };
}

function bodyBytes(body: unknown): number[] {
  if (body instanceof Uint8Array) return Array.from(body);
  if (body instanceof ArrayBuffer) return Array.from(new Uint8Array(body));
  throw new Error(`unerwarteter Koerper ${typeof body}`);
}

/**
 * Die Antwort, mit der oCIS einen Fehlschlag meldet: mit interner Adresse im
 * Koerper. Genau das darf in keiner unserer Antworten wieder auftauchen.
 */
function ocisFailure(status: number): Response {
  return new Response("<html>oCIS at http://ocis.internal:9200 sagt nein</html>", { status });
}

function stubOcis(ocis: OcisState) {
  let nextUploadId = 1;

  const handler = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const method = init?.method ?? "GET";
    const headers = (init?.headers ?? {}) as Record<string, string>;
    ocis.calls.push({ method, url: input, headers });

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

    // Schritt 1 von TUS: anlegen.
    if (method === "POST" && url.pathname.startsWith("/dav/spaces/")) {
      if (ocis.tusStatus !== 0) return ocisFailure(ocis.tusStatus);
      const id = `u${nextUploadId}`;
      nextUploadId += 1;
      ocis.uploads.set(id, { length: Number(headers["Upload-Length"]), bytes: [] });
      return new Response(null, { status: 201, headers: { Location: uploadLocation(id) } });
    }

    // Schritt 2 von TUS: uebertragen -- unter `/data/`, nicht unter `/dav/`.
    if (method === "PATCH" && url.pathname.startsWith("/data/")) {
      if (ocis.tusStatus !== 0) return ocisFailure(ocis.tusStatus);
      const id = url.pathname.slice(url.pathname.lastIndexOf(".") + 1);
      const upload = ocis.uploads.get(id);
      if (upload === undefined) return new Response(null, { status: 404 });

      const chunk = bodyBytes(init?.body);
      // Wie ein echter TUS-Server: ein Abschnitt am falschen Versatz wird
      // abgewiesen, nicht irgendwo hineingeschrieben.
      if (Number(headers["Upload-Offset"]) !== upload.bytes.length) {
        return new Response(null, { status: 409 });
      }
      if (upload.bytes.length + chunk.length > upload.length) {
        return new Response(null, { status: 413 });
      }
      upload.bytes.push(...chunk);
      return new Response(null, {
        status: 204,
        headers: { "Upload-Offset": String(upload.bytes.length) },
      });
    }

    throw new Error(`unerwarteter oCIS-Aufruf ${method} ${input}`);
  });

  vi.stubGlobal("fetch", handler);
  return handler;
}

/** Der einzige Upload der Attrappe -- die Tests legen nie zwei zugleich an. */
function onlyUpload(ocis: OcisState): FakeUpload {
  const uploads = [...ocis.uploads.values()];
  expect(uploads).toHaveLength(1);
  return uploads[0];
}

// --- Rahmen ---------------------------------------------------------------

const key = generateFilesSigningKey();

function configured(): StoredFilesConfig {
  return {
    enabled: true,
    externalUrl: BASE,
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
type SessionHandler = (
  request: Request,
  context: { params: Promise<{ sessionId: string }> },
) => Promise<Response>;

type UploadRoutes = { POST: Handler; PATCH: SessionHandler; GET: SessionHandler };

/**
 * Beide Routen aus **einem** Modulstand laden.
 *
 * Die Upload-Sitzungen liegen im Arbeitsspeicher von `ocis-tus`. Ein zweites
 * `vi.resetModules()` zwischen den Aufrufen gaebe der zweiten Route eine eigene
 * Karte -- die Sitzung aus dem POST waere im PATCH dann unbekannt, und der Test
 * pruefte nichts.
 */
async function loadUploadRoutes(): Promise<UploadRoutes> {
  vi.resetModules();
  const create = (await import("@/app/api/files/upload/route")) as { POST: Handler };
  const session = (await import("@/app/api/files/upload/[sessionId]/route")) as {
    GET: SessionHandler;
    PATCH: SessionHandler;
  };
  return { POST: create.POST, PATCH: session.PATCH, GET: session.GET };
}

const createRequest = (body: unknown) =>
  new Request("https://erp.example/api/files/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const chunkRequest = (sessionId: string, offset: string | null, chunk: Uint8Array) =>
  new Request(`https://erp.example/api/files/upload/${sessionId}`, {
    method: "PATCH",
    headers: offset === null ? {} : { "Upload-Offset": offset },
    // Wie in `ocis-tus`: `BodyInit` schliesst eine `Uint8Array` auf einem
    // `SharedArrayBuffer` aus. Die entsteht hier nicht.
    body: chunk as BodyInit,
  });

const progressRequest = (sessionId: string) =>
  new Request(`https://erp.example/api/files/upload/${sessionId}`);

const withSession = (sessionId: string) => ({ params: Promise.resolve({ sessionId }) });

/** Die Vorgabe-Anfrage: eine 10-Byte-Datei in einem Unterordner. */
const TOTAL = 10;
const FILE_BYTES = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
const defaultBody = {
  driveId: PERSONAL_DRIVE_ID,
  path: "Ordner",
  name: "Bericht Q3.pdf",
  sizeBytes: TOTAL,
};

async function errorOf(response: Response): Promise<string> {
  return ((await response.json()) as { error?: string }).error ?? "(kein Code)";
}

/** Eroeffnet eine Sitzung und liefert ihre Kennung. */
async function openSession(routes: UploadRoutes, body: unknown = defaultBody): Promise<string> {
  const response = await routes.POST(createRequest(body));
  expect(response.status).toBe(200);
  return ((await response.json()) as { sessionId: string }).sessionId;
}

const davCalls = (ocisState: OcisState) =>
  ocisState.calls.filter((call) => call.url.includes("/dav/spaces/"));

const dataCalls = (ocisState: OcisState) =>
  ocisState.calls.filter((call) => call.url.includes("/data/"));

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

// --- Verweigerter Zugang, beide Routen -----------------------------------

const ROUTES = [
  {
    name: "POST /api/files/upload",
    call: async (routes: UploadRoutes) => routes.POST(createRequest(defaultBody)),
  },
  {
    name: "PATCH /api/files/upload/{id}",
    call: async (routes: UploadRoutes) =>
      routes.PATCH(chunkRequest("egal", "0", FILE_BYTES), withSession("egal")),
  },
  {
    name: "GET /api/files/upload/{id}",
    call: async (routes: UploadRoutes) =>
      routes.GET(progressRequest("egal"), withSession("egal")),
  },
];

describe.each(ROUTES)("$name weist ab", ({ call }) => {
  it("ohne Sitzung mit 401", async () => {
    db.user = null;
    const fetchSpy = stubOcis(ocis);
    const response = await call(await loadUploadRoutes());
    expect(response.status).toBe(401);
    expect(await errorOf(response)).toBe("auth");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne files.read mit 403", async () => {
    db.permissions = new Set(["files.write", "files.share", "files.manage"]);
    const fetchSpy = stubOcis(ocis);
    const response = await call(await loadUploadRoutes());
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne files.write mit 403 -- Hochladen ist Schreiben", async () => {
    // `files.read` allein oeffnet keinen Upload: sonst duerfte jede Person, die
    // lesen darf, auch ablegen.
    db.permissions = new Set(["files.read", "files.share", "files.manage"]);
    const fetchSpy = stubOcis(ocis);
    const response = await call(await loadUploadRoutes());
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("forbidden");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ohne wirksamen Mandanten", async () => {
    db.tenantId = null;
    const fetchSpy = stubOcis(ocis);
    const response = await call(await loadUploadRoutes());
    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe("tenant");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("und antwortet dabei nie aus einem Zwischenspeicher", async () => {
    db.user = null;
    stubOcis(ocis);
    const response = await call(await loadUploadRoutes());
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});

// --- POST /api/files/upload ----------------------------------------------

describe("POST /api/files/upload", () => {
  it("gibt nur die eigene Sitzungskennung heraus, keinen oCIS-Zeiger", async () => {
    stubOcis(ocis);
    const response = await (await loadUploadRoutes()).POST(createRequest(defaultBody));

    expect(response.status).toBe(200);
    const body = (await response.clone().json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["offset", "sessionId"]);
    expect(body.offset).toBe(0);
    expect(String(body.sessionId)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
    );

    // Sicherheitsauflagen 1 und 6: weder die Location noch die interne Adresse
    // noch ein Token duerfen in der Antwort stehen.
    const raw = await response.text();
    expect(raw).not.toContain("/data/");
    expect(raw).not.toContain("files.example");
    expect(raw).not.toContain("Bearer");
    expect(raw).not.toContain("eyJ");
  });

  it("legt den Upload unter dem zusammengesetzten Pfad an, genau einmal kodiert", async () => {
    stubOcis(ocis);
    await (await loadUploadRoutes()).POST(createRequest(defaultBody));

    const call = davCalls(ocis)[0];
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/dav/spaces/${PERSONAL_DRIVE_ENCODED}/Ordner/`);
    expect(call.headers["Upload-Length"]).toBe(String(TOTAL));
    expect(call.headers["Tus-Resumable"]).toBe("1.0.0");
    // Der Name reist base64-kodiert und entkodiert in den Metadaten.
    const metadata = call.headers["Upload-Metadata"].split(" ")[1];
    expect(Buffer.from(metadata, "base64").toString("utf8")).toBe("Bericht Q3.pdf");
  });

  it("laedt in die Space-Wurzel, wenn kein Ordner angegeben ist", async () => {
    stubOcis(ocis);
    await (await loadUploadRoutes()).POST(
      createRequest({ ...defaultBody, path: "", name: "Direkt.txt" }),
    );
    expect(davCalls(ocis)[0].url).toBe(`${BASE}/dav/spaces/${PERSONAL_DRIVE_ENCODED}/`);
  });

  it("weist eine fremde Space-Kennung mit 404 ab, ohne sie anzufassen", async () => {
    stubOcis(ocis);
    const response = await (await loadUploadRoutes()).POST(
      createRequest({ ...defaultBody, driveId: FOREIGN_DRIVE_ID }),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(davCalls(ocis)).toHaveLength(0);
  });

  it("weist eine fehlende Kennung mit 404 ab, ohne oCIS zu fragen", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadUploadRoutes()).POST(
      createRequest({ path: "Ordner", name: "a.txt", sizeBytes: 1 }),
    );
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("behandelt einen unlesbaren Koerper wie eine fehlende Kennung", async () => {
    const fetchSpy = stubOcis(ocis);
    const response = await (await loadUploadRoutes()).POST(createRequest("{kein json"));
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weist einen Namen ab, der ein Pfad ist -- auch kodiert", async () => {
    const fetchSpy = stubOcis(ocis);
    const routes = await loadUploadRoutes();
    for (const name of ["..", "%2e%2e", "Unter/ordner.txt", ""]) {
      const response = await routes.POST(createRequest({ ...defaultBody, name }));
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_name");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("weist einen Ordnerpfad mit Verzeichnisverweis ab", async () => {
    const fetchSpy = stubOcis(ocis);
    const routes = await loadUploadRoutes();
    for (const path of ["../geheim", "Projekte/%2e%2e"]) {
      const response = await routes.POST(createRequest({ ...defaultBody, path }));
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe("invalid_path");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("verlangt eine Groesse und legt ohne sie nichts an", async () => {
    // oCIS kennt `creation-defer-length` nicht: ohne exakte Laenge gibt es
    // keinen Upload, und ein Rateversuch waere eine beschaedigte Datei.
    //
    // Der Fehler liegt beim Aufrufer und nicht beim Dienst: eine 502 schickte
    // jeden, der ihn sucht, zu oCIS statt zur Anfrage.
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    for (const sizeBytes of [undefined, null, "10", -1, 1.5, Number.NaN]) {
      const response = await routes.POST(createRequest({ ...defaultBody, sizeBytes }));
      expect(response.status).toBe(400);
      // Der Wortlaut der Antwort, nicht nur ihr Code: der neue Weg durch
      // `filesErrorResponse` traegt so wenig nach aussen wie jeder andere
      // (Sicherheitsauflagen 1 und 6).
      expect(await response.text()).toBe(JSON.stringify({ error: "invalid_size" }));
    }
    expect(davCalls(ocis)).toHaveLength(0);
  });

  it("meldet einen Kontingentfehler als uebersetzbaren Code, nicht im Wortlaut von oCIS", async () => {
    ocis.tusStatus = 507;
    stubOcis(ocis);
    const response = await (await loadUploadRoutes()).POST(createRequest(defaultBody));

    expect(response.status).toBe(507);
    const raw = await response.text();
    expect(raw).toBe(JSON.stringify({ error: "quota_exceeded" }));
    expect(raw).not.toContain("ocis.internal");
  });

  it("meldet einen Ausfall ohne Token und ohne interne Adresse", async () => {
    ocis.tusStatus = 500;
    stubOcis(ocis);
    const response = await (await loadUploadRoutes()).POST(createRequest(defaultBody));

    expect(response.status).toBe(502);
    const raw = await response.text();
    expect(raw).toBe(JSON.stringify({ error: "ocis_unavailable" }));
    expect(raw).not.toContain("ocis.internal");
    expect(raw).not.toContain("Bearer");
    expect(raw).not.toContain("eyJ");
  });
});

// --- PATCH /api/files/upload/{sessionId} ---------------------------------

describe("PATCH /api/files/upload/{sessionId}", () => {
  it("uebertraegt einen Abschnitt und meldet den bestaetigten Versatz", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);

    const response = await routes.PATCH(
      chunkRequest(sessionId, "0", FILE_BYTES.slice(0, 4)),
      withSession(sessionId),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ offset: 4 });
    expect(onlyUpload(ocis).bytes).toEqual([1, 2, 3, 4]);
  });

  it("setzt einen abgebrochenen Upload beim bestaetigten Versatz fort", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);

    // Erster Abschnitt kommt an.
    await routes.PATCH(chunkRequest(sessionId, "0", FILE_BYTES.slice(0, 4)), withSession(sessionId));

    // Jetzt bricht die Verbindung ab. Der Browser weiss nicht mehr, wo er war,
    // und fragt nach.
    const progress = await routes.GET(progressRequest(sessionId), withSession(sessionId));
    expect(await progress.json()).toEqual({ offset: 4, sizeBytes: TOTAL });

    // Er setzt beim gemeldeten Versatz fort -- in zwei weiteren Abschnitten.
    const second = await routes.PATCH(
      chunkRequest(sessionId, "4", FILE_BYTES.slice(4, 7)),
      withSession(sessionId),
    );
    expect(await second.json()).toEqual({ offset: 7 });

    const third = await routes.PATCH(
      chunkRequest(sessionId, "7", FILE_BYTES.slice(7)),
      withSession(sessionId),
    );
    expect(await third.json()).toEqual({ offset: TOTAL });

    // Und die Datei bei oCIS ist byte-genau die urspruengliche: kein Byte
    // doppelt, keines fehlt.
    expect(onlyUpload(ocis).bytes).toEqual([...FILE_BYTES]);
  });

  it("vergisst die Sitzung, sobald der Versatz die Gesamtlaenge erreicht", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);

    await routes.PATCH(chunkRequest(sessionId, "0", FILE_BYTES), withSession(sessionId));

    const progress = await routes.GET(progressRequest(sessionId), withSession(sessionId));
    expect(progress.status).toBe(404);
    expect(await errorOf(progress)).toBe("not_found");
  });

  it("meldet einen abweichenden Versatz mit 409 und dem erwarteten Wert", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);
    await routes.PATCH(chunkRequest(sessionId, "0", FILE_BYTES.slice(0, 4)), withSession(sessionId));

    const before = dataCalls(ocis).length;
    const response = await routes.PATCH(
      chunkRequest(sessionId, "0", FILE_BYTES.slice(0, 4)),
      withSession(sessionId),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "conflict", offset: 4 });
    // Kein Byte geht raus: der Abschnitt landete sonst an der falschen Stelle.
    expect(dataCalls(ocis)).toHaveLength(before);
    expect(onlyUpload(ocis).bytes).toEqual([1, 2, 3, 4]);
  });

  it("behandelt eine fehlende oder unsinnige Versatz-Kopfzeile wie einen Fehlversatz", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);

    for (const offset of [null, "", "abc", "0x4", "-1", "+0", "1e1", "4.0"]) {
      const response = await routes.PATCH(
        chunkRequest(sessionId, offset, FILE_BYTES.slice(0, 4)),
        withSession(sessionId),
      );
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: "conflict", offset: 0 });
    }
    expect(dataCalls(ocis)).toHaveLength(0);
  });

  it("weist einen Abschnitt ab, der ueber die angekuendigte Gesamtlaenge hinausreicht", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);

    const response = await routes.PATCH(
      chunkRequest(sessionId, "0", new Uint8Array(TOTAL + 1)),
      withSession(sessionId),
    );

    // Auch das ist ein Fehler des Aufrufers, und 413 ist dafuer der Status,
    // den TUS 1.0.0 vorsieht -- nicht 502.
    expect(response.status).toBe(413);
    expect(await response.text()).toBe(JSON.stringify({ error: "chunk_too_large" }));
    expect(dataCalls(ocis)).toHaveLength(0);
    expect(onlyUpload(ocis).bytes).toEqual([]);
  });

  it("kennt eine unbekannte Sitzung nicht und faellt oCIS damit nicht zur Last", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const response = await routes.PATCH(
      chunkRequest("6f1c1b7e-0000-4000-8000-000000000000", "0", FILE_BYTES),
      withSession("6f1c1b7e-0000-4000-8000-000000000000"),
    );

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe("not_found");
    expect(dataCalls(ocis)).toHaveLength(0);
  });

  it("laesst niemanden in die Upload-Sitzung einer anderen Person schreiben", async () => {
    // Die Kennung ist zufaellig, aber sie allein berechtigt nicht: ohne diese
    // Bindung koennte jemand mit geratener Kennung den Upload einer anderen
    // Person veraendern.
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);
    await routes.PATCH(chunkRequest(sessionId, "0", FILE_BYTES.slice(0, 4)), withSession(sessionId));

    signInAs(db, OTHER_PROFILE_ID, "jan@example.org");

    const written = await routes.PATCH(
      chunkRequest(sessionId, "4", FILE_BYTES.slice(4)),
      withSession(sessionId),
    );
    expect(written.status).toBe(404);
    expect(await errorOf(written)).toBe("not_found");

    // Und die fremde Sitzung ist auch nicht auslesbar -- sonst waere die
    // Kennung ein Orakel.
    const peeked = await routes.GET(progressRequest(sessionId), withSession(sessionId));
    expect(peeked.status).toBe(404);

    // Der Upload der Eigentuemerin steht unveraendert da und laeuft weiter.
    expect(onlyUpload(ocis).bytes).toEqual([1, 2, 3, 4]);
    signInAs(db, PROFILE_ID, "mila@example.org");
    const resumed = await routes.PATCH(
      chunkRequest(sessionId, "4", FILE_BYTES.slice(4)),
      withSession(sessionId),
    );
    expect(resumed.status).toBe(200);
    expect(onlyUpload(ocis).bytes).toEqual([...FILE_BYTES]);
  });

  it("laesst den Fortschritt stehen, wenn das Kontingent mitten im Upload endet", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);
    await routes.PATCH(chunkRequest(sessionId, "0", FILE_BYTES.slice(0, 4)), withSession(sessionId));

    ocis.tusStatus = 507;
    const response = await routes.PATCH(
      chunkRequest(sessionId, "4", FILE_BYTES.slice(4)),
      withSession(sessionId),
    );
    expect(response.status).toBe(507);
    expect(await errorOf(response)).toBe("quota_exceeded");

    // Der Versatz darf davon nicht weiterlaufen: sonst uebersprungene Bytes.
    ocis.tusStatus = 0;
    const progress = await routes.GET(progressRequest(sessionId), withSession(sessionId));
    expect(await progress.json()).toEqual({ offset: 4, sizeBytes: TOTAL });
  });

  it("traegt in der Fehlerantwort weder Token noch interne Adresse", async () => {
    stubOcis(ocis);
    const routes = await loadUploadRoutes();
    const sessionId = await openSession(routes);

    ocis.tusStatus = 500;
    const response = await routes.PATCH(
      chunkRequest(sessionId, "0", FILE_BYTES),
      withSession(sessionId),
    );

    expect(response.status).toBe(502);
    const raw = await response.text();
    expect(raw).toBe(JSON.stringify({ error: "ocis_unavailable" }));
    expect(raw).not.toContain("ocis.internal");
    expect(raw).not.toContain("Bearer");
    expect(raw).not.toContain("eyJ");
  });
});
