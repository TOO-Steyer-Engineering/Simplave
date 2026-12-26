/**
 * Der Zugriffskontext ist die Stelle, an der die Sicherheitsauflagen
 * durchgesetzt werden. Geprueft wird deshalb vor allem, dass der **verbotene**
 * Fall scheitert: ohne Sitzung, ohne Mandant und ohne `files.read` gibt es
 * keinen Kontext. Der frühere Modulschalter gilt nicht mehr.
 *
 * Der Modulzustand (Konfigurations- und Token-Zwischenspeicher) wird je Test
 * neu geladen, damit kein Test vom vorigen erbt.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StoredFilesConfig } from "@/lib/database/runtime.server";
import { generateFilesSigningKey } from "../signing-key";

const runtime = vi.hoisted(() => ({
  files: null as unknown,
  /** Die mtime der Konfigurationsdatei: der Zwischenspeicher verwirft an ihr. */
  mtimeMs: 1,
}));

vi.mock("@/lib/database/runtime.server", () => ({
  getRuntimeConfigPath: () => "/nicht/vorhanden/runtime-config.json",
  getRuntimeFilesConfig: async () => runtime.files,
}));

vi.mock("node:fs/promises", () => ({
  stat: async () => ({ mtimeMs: runtime.mtimeMs }),
}));

const clients = vi.hoisted(() => ({
  session: null as unknown,
  service: null as unknown,
}));

vi.mock("@/lib/database/server", () => ({
  createClient: async () => clients.session,
  createServiceRoleClient: async () => clients.service,
}));

// --- Datenbank-Attrappe ---------------------------------------------------

type Row = Record<string, unknown> | null;

type DbState = {
  user: { id: string; email: string | null } | null;
  tenantId: string | null;
  profile: Row;
  settings: Row;
  space: Row;
  spaceError: boolean;
  permissions: Set<string>;
  upserts: Array<Record<string, unknown>>;
};

function freshDb(): DbState {
  return {
    user: { id: PROFILE_ID, email: "mila@example.org" },
    tenantId: TENANT_ID,
    profile: { id: PROFILE_ID, display_name: "Mila Bauer", email: "mila@example.org" },
    settings: { files_module_enabled: true },
    space: null,
    spaceError: false,
    permissions: new Set([
      "files.read",
      "files.write",
      "files.share",
      "files.manage",
    ]),
    upserts: [],
  };
}

function resultFor(db: DbState, schema: string, table: string): { data: Row; error: unknown } {
  if (schema === "public" && table === "profiles") return { data: db.profile, error: null };
  if (schema === "public" && table === "tenant_settings") {
    return { data: db.settings, error: null };
  }
  if (schema === "files" && table === "tenant_spaces") {
    return { data: db.space, error: db.spaceError ? { message: "kaputt" } : null };
  }
  throw new Error(`unerwartete Tabelle ${schema}.${table}`);
}

function table(db: DbState, schema: string, name: string) {
  const builder = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: async () => resultFor(db, schema, name),
    single: async () => resultFor(db, schema, name),
    upsert: async (values: Record<string, unknown>) => {
      db.upserts.push(values);
      if (db.space === null) db.space = { drive_id: values.drive_id };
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

const ROOT_EDITOR = {
  id: "rolle-editor",
  displayName: "Can edit",
  "@libre.graph.weight": 2,
  rolePermissions: [
    {
      condition: "exists @Resource.Root",
      allowedResourceActions: [
        "libre.graph/driveItem/content/read",
        "libre.graph/driveItem/content/update",
      ],
    },
  ],
};

const ROOT_VIEWER = {
  id: "rolle-viewer",
  displayName: "Can view",
  "@libre.graph.weight": 1,
  rolePermissions: [
    {
      condition: "exists @Resource.Root",
      allowedResourceActions: ["libre.graph/driveItem/content/read"],
    },
  ],
};

/** Ein Space, wie oCIS ihn in `me/drives` beschreibt -- samt seiner Wurzel. */
type FakeDrive = { id: string; name: string; driveType: string; root?: { id: string } };

type OcisState = {
  /** Die Space-Liste der Verwaltungsidentitaet: was sie selbst angelegt hat. */
  drives: FakeDrive[];
  /** Die Space-Liste der Person -- also genau ihre Mitgliedschaften. */
  myDrives: FakeDrive[];
  knownUserId: string | null;
  calls: Array<{ method: string; path: string; body?: unknown; identity: Identity }>;
};

type Identity = "service" | "user";

/**
 * Wessen Liste kommt zurueck, haengt am vorgelegten Token.
 *
 * `me/drives` ist fuer beide Identitaeten derselbe Pfad, liefert aber
 * Verschiedenes. Eine Attrappe, die beiden dasselbe gibt, koennte nicht
 * bemerken, wenn die Mitgliedschaft der Person an der Liste der
 * Verwaltungsidentitaet abgelesen wuerde -- und die enthaelt den
 * Unternehmens-Space immer.
 */
function identityOf(init?: RequestInit): Identity {
  const header = new Headers(init?.headers).get("authorization") ?? "";
  const payload = header.split(".")[1] ?? "";
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as { roles?: string[] };
  return claims.roles?.includes("ocisAdmin") ? "service" : "user";
}

function stubOcis(ocis: OcisState) {
  const handler = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const identity = identityOf(init);
    ocis.calls.push({ method, path: url.pathname, body, identity });

    const json = (value: unknown, status = 200) =>
      new Response(JSON.stringify(value), {
        status,
        headers: { "content-type": "application/json" },
      });

    if (method === "GET" && url.pathname === "/graph/v1.0/me/drives") {
      return json({ value: identity === "service" ? ocis.drives : ocis.myDrives });
    }
    if (
      method === "GET" &&
      url.pathname === "/graph/v1beta1/roleManagement/permissions/roleDefinitions"
    ) {
      return json({ value: [ROOT_VIEWER, ROOT_EDITOR] });
    }
    if (method === "GET" && url.pathname.startsWith("/graph/v1.0/users/")) {
      return ocis.knownUserId === null
        ? new Response(null, { status: 404 })
        : json({ id: ocis.knownUserId });
    }
    if (method === "POST" && url.pathname === "/graph/v1.0/users") {
      return json({ id: "neu-angelegt" }, 201);
    }
    if (method === "POST" && url.pathname === "/graph/v1.0/drives") {
      const name = String((body as { name?: string } | undefined)?.name ?? "");
      const drive: FakeDrive = {
        id: NEW_DRIVE_ID,
        name,
        driveType: "project",
        root: { id: `${NEW_DRIVE_ID}!wurzel` },
      };
      ocis.drives.push(drive);
      return json(drive, 201);
    }
    if (method === "POST" && url.pathname.endsWith("/invite")) {
      // Wer eingeladen wurde, sieht den Space danach in seiner eigenen Liste.
      // Ohne diesen Schritt liesse sich nicht belegen, dass beim zweiten
      // Oeffnen nicht erneut eingeladen wird.
      const driveId = decodeURIComponent(url.pathname.split("/")[4] ?? "");
      const invited = ocis.drives.find((drive) => drive.id === driveId);
      if (invited !== undefined && !ocis.myDrives.includes(invited)) ocis.myDrives.push(invited);
      return new Response(null, { status: 204 });
    }
    throw new Error(`unerwarteter oCIS-Aufruf ${method} ${url.pathname}`);
  });
  vi.stubGlobal("fetch", handler);
  return handler;
}

// --- Rahmen ---------------------------------------------------------------

const PROFILE_ID = "11111111-2222-3333-4444-555555555555";
const TENANT_ID = "99999999-8888-7777-6666-555555555555";
const NEW_DRIVE_ID = "storage-users-1$neu";
const COMPANY_SPACE_NAME = `EasyERP Unternehmen ${TENANT_ID}`;

/** Der Unternehmens-Space, den eine erste Person schon angelegt hat. */
const COMPANY_DRIVE_ID = "storage-users-1$unternehmen";
const COMPANY_ROOT_ID = `${COMPANY_DRIVE_ID}!wurzel`;
const companySpace = (): FakeDrive => ({
  id: COMPANY_DRIVE_ID,
  name: COMPANY_SPACE_NAME,
  driveType: "project",
  root: { id: COMPANY_ROOT_ID },
});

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

type AccessModule = typeof import("../access.server");

async function loadAccess(): Promise<AccessModule> {
  vi.resetModules();
  return import("../access.server");
}

beforeEach(() => {
  db = freshDb();
  clients.session = makeClient(db);
  clients.service = makeClient(db);
  runtime.files = configured();
  runtime.mtimeMs = 1;
  ocis = { drives: [], myDrives: [], knownUserId: null, calls: [] };
});

afterEach(() => vi.unstubAllGlobals());

function claimsOf(token: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
}

async function codeOf(action: () => Promise<unknown>): Promise<string> {
  try {
    await action();
  } catch (error) {
    return (error as { code?: string }).code ?? "(kein Code)";
  }
  return "(kein Fehler)";
}

// --- requireFilesAccess: verweigerte Faelle -------------------------------

describe("requireFilesAccess weist ab", () => {
  it("ohne Sitzung", async () => {
    db.user = null;
    const { requireFilesAccess } = await loadAccess();
    expect(await codeOf(requireFilesAccess)).toBe("auth");
  });

  it("ohne wirksamen Mandanten", async () => {
    db.tenantId = null;
    db.profile = { id: PROFILE_ID, tenant_id: null, active_tenant_id: null };
    const { requireFilesAccess } = await loadAccess();
    expect(await codeOf(requireFilesAccess)).toBe("tenant");
  });

  it("ohne Profil im ERP", async () => {
    db.profile = null;
    const { requireFilesAccess } = await loadAccess();
    expect(await codeOf(requireFilesAccess)).toBe("tenant");
  });

  it("laesst den Zugriff auch bei abgeschaltetem Modulschalter zu", async () => {
    db.settings = { files_module_enabled: false };
    const { requireFilesAccess } = await loadAccess();
    await expect(requireFilesAccess()).resolves.toMatchObject({ tenantId: TENANT_ID });
  });

  it("laesst den Zugriff auch ohne Einstellungszeile zu", async () => {
    db.settings = null;
    const { requireFilesAccess } = await loadAccess();
    await expect(requireFilesAccess()).resolves.toMatchObject({ tenantId: TENANT_ID });
  });

  it("wenn files.read fehlt -- auch mit allen anderen drei Rechten", async () => {
    db.permissions = new Set(["files.write", "files.share", "files.manage"]);
    const { requireFilesAccess } = await loadAccess();
    expect(await codeOf(requireFilesAccess)).toBe("forbidden");
  });

  it("ohne jede Berechtigung", async () => {
    db.permissions = new Set();
    const { requireFilesAccess } = await loadAccess();
    expect(await codeOf(requireFilesAccess)).toBe("forbidden");
  });

  it("ohne Mailadresse -- oCIS legte sonst ein Konto ohne Adresse an", async () => {
    db.user = { id: PROFILE_ID, email: null };
    db.profile = { id: PROFILE_ID, display_name: "Mila Bauer", email: null };
    const { requireFilesAccess } = await loadAccess();
    expect(await codeOf(requireFilesAccess)).toBe("auth");
  });
});

// --- requireFilesAccess: Erfolgsfall -------------------------------------

describe("requireFilesAccess", () => {
  it("spiegelt die drei uebrigen Rechte einzeln", async () => {
    db.permissions = new Set(["files.read", "files.share"]);
    const { requireFilesAccess } = await loadAccess();
    const access = await requireFilesAccess();
    expect(access).toMatchObject({
      profileId: PROFILE_ID,
      tenantId: TENANT_ID,
      email: "mila@example.org",
      displayName: "Mila Bauer",
      canWrite: false,
      canShare: true,
      canManage: false,
    });
  });

  it("nimmt den Anzeigenamen aus dem Profil, nicht aus oCIS", async () => {
    const { requireFilesAccess } = await loadAccess();
    expect((await requireFilesAccess()).displayName).toBe("Mila Bauer");
  });

  it("faellt ohne Anzeigenamen auf die Mailadresse zurueck", async () => {
    db.profile = { id: PROFILE_ID, display_name: "   ", email: "mila@example.org" };
    const { requireFilesAccess } = await loadAccess();
    expect((await requireFilesAccess()).displayName).toBe("mila@example.org");
  });
});

// --- Tokens und Kontexte -------------------------------------------------

const access = {
  profileId: PROFILE_ID,
  tenantId: TENANT_ID,
  email: "mila@example.org",
  displayName: "Mila Bauer",
  canWrite: true,
  canShare: true,
  canManage: true,
};

describe("withUserToken", () => {
  it("stellt das Token auf die Person aus und liefert die oCIS-Adresse", async () => {
    const { withUserToken } = await loadAccess();
    const ctx = await withUserToken(access, async (c) => c);
    expect(ctx.base).toBe("https://files.example");
    expect(claimsOf(ctx.token)).toMatchObject({
      sub: PROFILE_ID,
      email: "mila@example.org",
      name: "Mila Bauer",
      roles: ["ocisUser"],
      iss: "https://erp.example",
    });
  });

  it("gibt denselben Token wieder heraus, statt bei jedem Aufruf neu zu signieren", async () => {
    // Die Uhr muss dabei weiterlaufen: das Signieren ist bestimmt, innerhalb
    // derselben Sekunde entsteht auch ohne Zwischenspeicher dieselbe
    // Zeichenkette -- ein Vergleich ohne Zeitsprung belegte gar nichts.
    vi.useFakeTimers();
    try {
      const { withUserToken } = await loadAccess();
      const first = await withUserToken(access, async (c) => c.token);
      vi.advanceTimersByTime(60_000);
      const second = await withUserToken(access, async (c) => c.token);
      expect(second).toBe(first);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stellt kurz vor Ablauf neu aus", async () => {
    // 300 Sekunden Laufzeit, 30 Sekunden Vorlauf: bei 280 Sekunden bleiben 20
    // uebrig. Ein Token, das waehrend des naechsten Aufrufs ablaeuft, waere die
    // Ursache eines 401 ohne erkennbaren Grund.
    vi.useFakeTimers();
    try {
      const { withUserToken } = await loadAccess();
      const first = await withUserToken(access, async (c) => c.token);
      vi.advanceTimersByTime(280_000);
      const second = await withUserToken(access, async (c) => c.token);
      expect(second).not.toBe(first);
      expect(Number(claimsOf(second).iat) - Number(claimsOf(first).iat)).toBe(280);
    } finally {
      vi.useRealTimers();
    }
  });

  it("haelt Tokens je Person getrennt", async () => {
    const { withUserToken } = await loadAccess();
    const mine = await withUserToken(access, async (c) => c.token);
    const other = await withUserToken(
      { ...access, profileId: "andere-person", email: "tom@example.org" },
      async (c) => c.token,
    );
    expect(claimsOf(other).sub).toBe("andere-person");
    expect(other).not.toBe(mine);
  });

  it("stellt nach einem Schluesselwechsel neu aus", async () => {
    // oCIS ordnet ein Token ueber die kid dem Schluessel aus der JWKS zu. Ein
    // weiterverwendetes Token waere nach dem Wechsel nicht mehr zuordenbar.
    const { withUserToken } = await loadAccess();
    const before = await withUserToken(access, async (c) => c.token);
    const other = generateFilesSigningKey();
    runtime.files = {
      ...configured(),
      signingKeyPrivatePem: other.privateKeyPem,
      signingKeyId: other.kid,
    };
    runtime.mtimeMs = 2;
    const after = await withUserToken(access, async (c) => c.token);
    expect(after).not.toBe(before);
  });

  it("gibt weder Schluessel noch Konfigurationsblock an den Aufrufer", async () => {
    const { withUserToken } = await loadAccess();
    const ctx = await withUserToken(access, async (c) => c);
    expect(Object.keys(ctx).sort()).toEqual(["base", "token"]);
    expect(JSON.stringify(ctx)).not.toContain("PRIVATE KEY");
  });
});

describe("withServiceToken", () => {
  it("stellt das Token auf die Verwaltungsidentitaet aus", async () => {
    const { withServiceToken } = await loadAccess();
    const ctx = await withServiceToken(async (c) => c);
    expect(claimsOf(ctx.serviceToken)).toMatchObject({
      sub: "easyerp-files-service",
      roles: ["ocisAdmin"],
    });
  });

  it("liefert kein Feld `token` -- der Kontext passt nicht an die Stelle des anderen", async () => {
    // Sicherheitsauflage 4: die Verwaltungsidentitaet fasst keine Dateiinhalte
    // an. Waeren beide Kontexte gleich geformt, trennte sie nur Disziplin.
    const { withServiceToken } = await loadAccess();
    const ctx = await withServiceToken(async (c) => c);
    expect(Object.keys(ctx).sort()).toEqual(["base", "serviceToken"]);
  });

  it("traegt eine andere Identitaet als das Personen-Token", async () => {
    const { withServiceToken, withUserToken } = await loadAccess();
    const person = await withUserToken(access, async (c) => c.token);
    const service = await withServiceToken(async (c) => c.serviceToken);
    expect(service).not.toBe(person);
    expect(claimsOf(service).roles).toEqual(["ocisAdmin"]);
    expect(claimsOf(person).roles).toEqual(["ocisUser"]);
  });
});

describe("unvollstaendige Konfiguration", () => {
  const luecken: Array<[string, Partial<StoredFilesConfig>]> = [
    ["ohne externe Adresse", { externalUrl: null }],
    ["ohne Issuer", { issuerUrl: null }],
    ["ohne Audience", { audience: null }],
    ["ohne privaten Schluessel", { signingKeyPrivatePem: null }],
    ["ohne kid", { signingKeyId: null }],
  ];

  for (const [name, luecke] of luecken) {
    it(`stellt ${name} kein Token aus`, async () => {
      runtime.files = { ...configured(), ...luecke };
      const { withUserToken, withServiceToken } = await loadAccess();
      expect(await codeOf(() => withUserToken(access, async (c) => c))).toBe("ocis_unavailable");
      expect(await codeOf(() => withServiceToken(async (c) => c))).toBe("ocis_unavailable");
    });
  }

  it("stellt ohne files-Block kein Token aus", async () => {
    runtime.files = null;
    const { withUserToken } = await loadAccess();
    expect(await codeOf(() => withUserToken(access, async (c) => c))).toBe("ocis_unavailable");
  });

  it("traegt im Fehler nur den Code, keinen Schluessel", async () => {
    // Sicherheitsauflage 6: kein Schluessel und kein Token in Fehlerpfaden.
    runtime.files = { ...configured(), issuerUrl: null };
    const { withUserToken } = await loadAccess();
    let raised: unknown;
    try {
      await withUserToken(access, async (c) => c);
    } catch (error) {
      raised = error;
    }
    const text = `${String(raised)}${(raised as Error).stack ?? ""}`;
    expect(text).not.toContain("PRIVATE KEY");
    expect((raised as Error).message).toBe("ocis_unavailable");
  });
});

// --- Unternehmens-Space --------------------------------------------------

describe("ensureTenantSpace", () => {
  it("nutzt die eingetragene Kennung und laedt eine vorhandene Mitgliedschaft nicht erneut ein", async () => {
    // Ist die Person schon Mitglied, bleibt es bei der einen Frage nach ihrer
    // eigenen Space-Liste: kein Anlegen, kein Einladen, kein Eintrag. Die
    // Mitgliedschaft laesst sich nicht ohne oCIS feststellen -- es gibt dafuer
    // bewusst keine ERP-Spalte.
    db.space = { drive_id: COMPANY_DRIVE_ID };
    ocis.drives = [companySpace()];
    ocis.myDrives = [companySpace()];
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await ensureTenantSpace(access)).toBe(COMPANY_DRIVE_ID);
    expect(ocis.calls).toEqual([
      { method: "GET", path: "/graph/v1.0/me/drives", body: undefined, identity: "user" },
    ]);
    expect(db.upserts).toEqual([]);
  });

  it("fragt die Mitgliedschaft mit dem Token der Person, nicht mit dem der Verwaltung", async () => {
    // In der Liste der Verwaltungsidentitaet steht der Unternehmens-Space
    // immer -- sie hat ihn angelegt. Wer sie fragt, bekommt fuer jede Person
    // "ist Mitglied" und laedt niemanden mehr ein.
    db.space = { drive_id: COMPANY_DRIVE_ID };
    ocis.drives = [companySpace()];
    ocis.myDrives = [];
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    await ensureTenantSpace(access);
    expect(ocis.calls[0]).toMatchObject({ path: "/graph/v1.0/me/drives", identity: "user" });
    expect(ocis.calls.some((call) => call.path.endsWith("/invite"))).toBe(true);
  });

  it("macht eine zweite Person zum Mitglied, obwohl der Space schon eingetragen ist", async () => {
    // Die Spec: "Alle weiteren Personen des Mandanten werden bei ihrem ersten
    // Oeffnen als Mitglied ergaenzt." Die Zeile in files.tenant_spaces gibt es
    // dann laengst -- angelegt hat sie die erste Person. Wer allein an ihr
    // entscheidet, ob noch etwas zu tun ist, laesst den Unternehmens-Bereich
    // fuer jede weitere Person leer: ohne Mitgliedschaft steht der Space nicht
    // in ihrer Space-Liste, und die Space-Pruefung weist die Kennung ab.
    db.space = { drive_id: COMPANY_DRIVE_ID };
    ocis.drives = [companySpace()];
    ocis.myDrives = [];
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await ensureTenantSpace(access)).toBe(COMPANY_DRIVE_ID);

    const invite = ocis.calls.find((call) => call.path.endsWith("/invite"));
    expect(invite).toBeDefined();
    // Eingeladen wird auf die Wurzel, die me/drives mitliefert -- ohne sie gibt
    // es keinen Weg, jemanden Mitglied werden zu lassen.
    expect(decodeURIComponent(invite?.path ?? "")).toContain(`/drives/${COMPANY_DRIVE_ID}/root/invite`);
    expect(invite?.body).toMatchObject({ roles: ["rolle-editor"] });
    // Weder ein zweiter Space noch ein zweiter Eintrag.
    expect(
      ocis.calls.some((call) => call.method === "POST" && call.path === "/graph/v1.0/drives"),
    ).toBe(false);
    expect(db.upserts).toEqual([]);
  });

  it("legt an, macht die Person zum Mitglied und traegt die Zuordnung ein", async () => {
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await ensureTenantSpace(access)).toBe(NEW_DRIVE_ID);

    expect(db.upserts).toEqual([{ tenant_id: TENANT_ID, drive_id: NEW_DRIVE_ID }]);

    const invite = ocis.calls.find((call) => call.path.endsWith("/invite"));
    expect(invite).toBeDefined();
    // Die Rollen-Kennung ist zur Laufzeit aufgeloest, nicht fest verdrahtet.
    expect(invite?.body).toMatchObject({ roles: ["rolle-editor"] });
    // Eingeladen wird die neu angelegte oCIS-Identitaet der Person.
    expect(invite?.body).toMatchObject({
      recipients: [{ "@libre.graph.recipient.type": "user", objectId: "neu-angelegt" }],
    });
    // Der angelegte Nutzer traegt die Profil-Kennung als Nutzernamen, damit die
    // spaetere eigene Anmeldung keinen zweiten Datensatz erzeugt.
    const created = ocis.calls.find(
      (call) => call.method === "POST" && call.path === "/graph/v1.0/users",
    );
    expect(created?.body).toMatchObject({ onPremisesSamAccountName: PROFILE_ID });
  });

  it("laedt eine bereits bekannte oCIS-Identitaet ein, statt sie erneut anzulegen", async () => {
    ocis.knownUserId = "schon-da";
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    await ensureTenantSpace(access);
    expect(
      ocis.calls.some((call) => call.method === "POST" && call.path === "/graph/v1.0/users"),
    ).toBe(false);
    const invite = ocis.calls.find((call) => call.path.endsWith("/invite"));
    expect(invite?.body).toMatchObject({ recipients: [{ objectId: "schon-da" }] });
  });

  it("uebernimmt einen vorhandenen Space statt einen zweiten anzulegen", async () => {
    // Das Anlegen scheitert laut, wenn oCIS keine Wurzelkennung liefert -- der
    // Space kann dann in oCIS bestehen, ohne dass eine Zeile davon weiss. Ohne
    // die Suche entstuende beim zweiten Versuch ein zweiter Space.
    ocis.drives = [
      {
        id: "storage-users-1$persoenlich",
        name: "Mila Bauer",
        driveType: "personal",
        root: { id: "storage-users-1$persoenlich!wurzel" },
      },
      {
        id: "storage-users-1$waise",
        name: COMPANY_SPACE_NAME,
        driveType: "project",
        root: { id: "storage-users-1$waise!wurzel" },
      },
    ];
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await ensureTenantSpace(access)).toBe("storage-users-1$waise");
    expect(
      ocis.calls.some((call) => call.method === "POST" && call.path === "/graph/v1.0/drives"),
    ).toBe(false);
    // Auch der uebernommene Space bekommt sein Mitglied -- sonst waere er fuer
    // die Person genauso leer wie vorher.
    const invite = ocis.calls.find((call) => call.path.endsWith("/invite"));
    expect(decodeURIComponent(invite?.path ?? "")).toContain("/drives/storage-users-1$waise/root/invite");
    expect(db.upserts).toEqual([{ tenant_id: TENANT_ID, drive_id: "storage-users-1$waise" }]);
  });

  it("weist einen Space ohne Wurzelkennung laut ab, statt ihn ohne Mitglied zu lassen", async () => {
    // Das Anlegen scheitert bei fehlender Wurzelkennung laut. Hier still
    // weiterzumachen waere der umgekehrte Umgang mit derselben Lage: die Zeile
    // stuende, die Person waere kein Mitglied, und der naechste Aufruf faende
    // die Zeile und liesse das Einladen wieder aus.
    db.space = { drive_id: COMPANY_DRIVE_ID };
    ocis.drives = [{ id: COMPANY_DRIVE_ID, name: COMPANY_SPACE_NAME, driveType: "project" }];
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await codeOf(() => ensureTenantSpace(access))).toBe("ocis_unavailable");
    expect(ocis.calls.some((call) => call.path.endsWith("/invite"))).toBe(false);
  });

  it("legt keinen zweiten Space an, wenn die eingetragene Kennung in oCIS fehlt", async () => {
    // Die Zeile bleibt beim `upsert` stehen, ein neuer Space bekaeme sie also
    // nie. Er waere eine Waise mit Mitglied, waehrend die Zeile weiter auf den
    // verschwundenen Space zeigt -- eine Abweichung, die kein Aufruf mehr heilt.
    db.space = { drive_id: COMPANY_DRIVE_ID };
    ocis.drives = [];
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await codeOf(() => ensureTenantSpace(access))).toBe("ocis_unavailable");
    expect(
      ocis.calls.some((call) => call.method === "POST" && call.path === "/graph/v1.0/drives"),
    ).toBe(false);
  });

  it("verwechselt den Space eines anderen Mandanten nicht mit dem eigenen", async () => {
    ocis.drives = [
      {
        id: "storage-users-1$fremd",
        name: "EasyERP Unternehmen 00000000-0000-0000-0000-000000000000",
        driveType: "project",
      },
    ];
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await ensureTenantSpace(access)).toBe(NEW_DRIVE_ID);
  });

  it("legt keinen Space an, wenn die Zuordnung nicht lesbar ist", async () => {
    db.spaceError = true;
    const fetchSpy = stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    expect(await codeOf(() => ensureTenantSpace(access))).toBe("ocis_unavailable");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("traegt die Zuordnung ausdruecklich mit tenant_id ein", async () => {
    // Der Vorgabewert leitet sich aus der Sitzung ab und liefert ohne
    // Personensitzung NULL -- der Service-Role-Client schreibt ohne Sitzung.
    stubOcis(ocis);
    const { ensureTenantSpace } = await loadAccess();
    await ensureTenantSpace(access);
    expect(db.upserts[0]).toHaveProperty("tenant_id", TENANT_ID);
  });
});
