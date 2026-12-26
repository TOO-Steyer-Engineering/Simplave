import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createProjectDrive,
  createUser,
  findUserByUsername,
  inviteToDriveRoot,
  inviteToItem,
  listItemPermissions,
  listMyDrives,
  listSharedByMe,
  listSharedWithMe,
  OcisRequestError,
  removeItemPermission,
  resolveShareRoles,
} from "../ocis-graph";

const BASE = "https://files.example";
const TOKEN = "tok";

const DRIVE = "storage-users-1$4c510ada-c86b-4815-8820-42cdf82c3d51";
const ENCODED_DRIVE = "storage-users-1%244c510ada-c86b-4815-8820-42cdf82c3d51";
const ITEM = `${DRIVE}!119ffb99-c559-4bad-acc0-b406d6c9a396`;
const ENCODED_ITEM = `${ENCODED_DRIVE}%21119ffb99-c559-4bad-acc0-b406d6c9a396`;

/** Der Behaelter, in dem oCIS eingehende Freigaben einhaengt (Shares-Jail). */
const SHARES_DRIVE = "a0ca6a90-a365-4782-871e-d44447bbc668$a0ca6a90-a365-4782-871e-d44447bbc668";

function stubFetch(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  const spy = vi.fn(handler);
  vi.stubGlobal("fetch", spy);
  return spy;
}

function mockFetch(status: number, body: unknown) {
  return stubFetch(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      }),
  );
}

function mockRawBody(status: number, body: string | null, contentType = "application/json") {
  return stubFetch(
    async () => new Response(body, { status, headers: { "content-type": contentType } }),
  );
}

function mockNetworkFailure(error: unknown) {
  return stubFetch(async () => {
    throw error;
  });
}

function firstCall(spy: ReturnType<typeof stubFetch>) {
  const call = spy.mock.calls[0];
  expect(call).toBeDefined();
  const init = call[1] ?? {};
  return {
    url: call[0],
    init,
    method: init.method ?? "GET",
    headers: (init.headers ?? {}) as Record<string, string>,
    body: typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : undefined,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("Anfrageform", () => {
  it("stellt eine GET-Anfrage ohne Koerper und ohne Content-Type", async () => {
    const spy = mockFetch(200, { value: [] });
    await listMyDrives(BASE, TOKEN);
    const call = firstCall(spy);
    expect(call.method).toBe("GET");
    expect(call.headers).toEqual({
      Authorization: "Bearer tok",
      Accept: "application/json",
      "Accept-Language": "en-US, en;q=0.9",
    });
    expect(call.init.body).toBeUndefined();
  });

  it("verlangt die Sprache der Antwort ausdruecklich", async () => {
    // oCIS uebersetzt die Bezeichnungen der Rollendefinitionen und waehlt die
    // Sprache ohne diese Kopfzeile selbst.
    const spy = mockFetch(200, { value: [] });
    await resolveShareRoles(BASE, TOKEN, "file");
    expect(firstCall(spy).headers["Accept-Language"]).toBe("en-US, en;q=0.9");
  });

  it("haengt den Pfad an eine Basis-URL mit Schraegstrich sauber an", async () => {
    const spy = mockFetch(200, { value: [] });
    await listMyDrives("https://files.example//", TOKEN);
    expect(firstCall(spy).url).toBe("https://files.example/graph/v1.0/me/drives");
  });

  it.each([
    [401, "ocis_unauthorized"],
    [403, "forbidden"],
    [404, "not_found"],
    [409, "conflict"],
    // Kein Konflikt: dieser Client sendet kein `If-Match` und keine andere
    // Bedingung, auf die eine 412 antworten koennte.
    [412, "ocis_unavailable"],
    [423, "locked"],
    [507, "quota_exceeded"],
    [500, "ocis_unavailable"],
    [502, "ocis_unavailable"],
  ])("bildet Status %i auf den Code %s ab", async (status, code) => {
    mockFetch(status, { error: "egal" });
    await expect(listMyDrives(BASE, TOKEN)).rejects.toMatchObject({ status, code });
  });

  it("meldet einen nicht erreichbaren Dienst als ocis_unavailable", async () => {
    // Beim Netzwerkfehler gibt es keinen Status -- entscheidend ist, dass die
    // Oberflaeche "Dienst nicht erreichbar" von "keine Berechtigung"
    // unterscheiden kann.
    mockNetworkFailure(new TypeError("fetch failed"));
    await expect(listMyDrives(BASE, TOKEN)).rejects.toMatchObject({
      code: "ocis_unavailable",
      status: 0,
    });
    await expect(listMyDrives(BASE, TOKEN)).rejects.toBeInstanceOf(OcisRequestError);
  });

  it("meldet einen Erfolgsstatus mit fremdem Koerper als ocis_unavailable", async () => {
    // Eine HTML-Seite mit Status 200 kommt vom Reverse-Proxy, nicht von oCIS.
    mockRawBody(200, "<html>502 Bad Gateway</html>", "text/html");
    await expect(listMyDrives(BASE, TOKEN)).rejects.toMatchObject({ code: "ocis_unavailable" });
  });

  it("vertraegt eine leere Antwort ohne Koerper", async () => {
    mockRawBody(204, null);
    await expect(
      removeItemPermission(BASE, TOKEN, DRIVE, ITEM, "perm-1"),
    ).resolves.toBeUndefined();
  });

  it("vertraegt Status 200 mit leerem Koerper", async () => {
    mockRawBody(200, "");
    await expect(inviteToItem(BASE, TOKEN, DRIVE, ITEM, "user-1", "role-1")).resolves.toBeUndefined();
  });
});

describe("OcisRequestError", () => {
  it("nimmt den Antwortkoerper nicht in die Meldung auf", async () => {
    mockFetch(500, { detail: "interner Pfad /var/lib/ocis/geheim" });
    await expect(listMyDrives(BASE, TOKEN)).rejects.toSatisfy(
      (error: OcisRequestError) => !error.message.includes("geheim"),
    );
  });

  it("traegt weder Token noch Anfrage weiter", async () => {
    // Sicherheitsauflage 6: ein Fehlerobjekt, das die Anfrage samt Kopfzeilen
    // mitfuehrt, schleppt das Bearer-Token in jedes Protokoll. undici haengt
    // genau das an fetch-Fehler an, deshalb wird der Grund nicht uebernommen.
    mockNetworkFailure(
      Object.assign(new TypeError("fetch failed"), {
        cause: { headers: { Authorization: `Bearer ${TOKEN}` } },
      }),
    );
    const error = await listMyDrives(BASE, TOKEN).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(OcisRequestError);
    const thrown = error as OcisRequestError & { cause?: unknown };
    expect(thrown.cause).toBeUndefined();
    const exposed = JSON.stringify({
      message: thrown.message,
      ...(thrown as unknown as Record<string, unknown>),
    });
    expect(exposed).not.toContain(TOKEN);
    expect(thrown.stack ?? "").not.toContain(TOKEN);
  });
});

describe("listMyDrives", () => {
  it("ruft /graph/v1.0/me/drives mit Bearer-Token auf", async () => {
    const spy = mockFetch(200, {
      value: [{ id: "d1", name: "Persönlich", driveType: "personal", root: { id: "d1" } }],
    });
    const drives = await listMyDrives(BASE, TOKEN);
    expect(spy).toHaveBeenCalledWith(
      "https://files.example/graph/v1.0/me/drives",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer tok" }),
      }),
    );
    expect(drives).toEqual([
      { id: "d1", name: "Persönlich", driveType: "personal", rootId: "d1" },
    ]);
  });

  it("liefert eine leere Liste, wenn value fehlt", async () => {
    mockFetch(200, {});
    expect(await listMyDrives(BASE, TOKEN)).toEqual([]);
  });

  it("wirft bei 401 einen Fehler mit Status und Code", async () => {
    mockFetch(401, { error: "nope" });
    await expect(listMyDrives(BASE, TOKEN)).rejects.toMatchObject({
      status: 401,
      code: "ocis_unauthorized",
    });
  });

  it("wirft bei 507 den Quota-Code", async () => {
    mockFetch(507, {});
    await expect(listMyDrives(BASE, TOKEN)).rejects.toMatchObject({ code: "quota_exceeded" });
  });

  it("filtert den virtuellen Shares-Eintrag heraus", async () => {
    // Am laufenden Dienst gemessen: me/drives liefert neben dem persoenlichen
    // Space einen Eintrag mit driveType "virtual" und driveAlias
    // "virtual/shares". Er ist kein Space, sondern der Behaelter fuer
    // "Geteilt mit mir" -- als Bereich waere er eine Ablage, die es nicht gibt.
    mockFetch(200, {
      value: [
        {
          id: DRIVE,
          name: "Persönlich",
          driveType: "personal",
          driveAlias: "personal/4c510ada",
          root: { id: DRIVE },
        },
        {
          id: SHARES_DRIVE,
          name: "Shares Jail",
          driveType: "virtual",
          driveAlias: "virtual/shares",
          root: { id: SHARES_DRIVE },
        },
      ],
    });
    expect(await listMyDrives(BASE, TOKEN)).toEqual([
      { id: DRIVE, name: "Persönlich", driveType: "personal", rootId: DRIVE },
    ]);
  });

  it("traegt die Wurzelkennung jedes Space mit", async () => {
    // Sie ist das Element, auf das eingeladen wird, um jemanden Mitglied werden
    // zu lassen. Ohne sie waere ein vorhandener Unternehmens-Space nur fuer die
    // Person nutzbar, die ihn angelegt hat -- die Antwort auf das Anlegen ist
    // dann die einzige Stelle, an der die Kennung je auftaucht.
    const rootId = `${DRIVE}!11111111-1111-4111-8111-111111111111`;
    mockFetch(200, {
      value: [
        {
          id: DRIVE,
          name: "EasyERP Unternehmen 1",
          driveType: "project",
          root: {
            eTag: '"910af0061161c42d8d1224df6c4a2527"',
            id: rootId,
            permissions: [{ roles: ["manager"] }],
            webDavUrl: `https://files.example/dav/spaces/${DRIVE}`,
          },
        },
      ],
    });
    expect((await listMyDrives(BASE, TOKEN))[0]?.rootId).toBe(rootId);
  });

  it("laesst einen Eintrag ohne brauchbare Wurzel stehen, aber ohne Wurzelkennung", async () => {
    // Die fehlende Wurzel kostet nur die Moeglichkeit einzuladen. Den Eintrag
    // wegzulassen sperrte die Person aus einem Space aus, den sie sehen darf --
    // die Space-Pruefung kennt nur diese Liste.
    mockFetch(200, {
      value: [
        { id: "ohne-wurzel", name: "A", driveType: "project" },
        { id: "leere-wurzel", name: "B", driveType: "project", root: { id: "" } },
        { id: "wurzel-kein-objekt", name: "C", driveType: "project", root: "nein" },
      ],
    });
    expect(await listMyDrives(BASE, TOKEN)).toEqual([
      { id: "ohne-wurzel", name: "A", driveType: "project", rootId: null },
      { id: "leere-wurzel", name: "B", driveType: "project", rootId: null },
      { id: "wurzel-kein-objekt", name: "C", driveType: "project", rootId: null },
    ]);
  });

  it("verwirft Eintraege ohne brauchbare Kennung", async () => {
    // Sicherheitsauflage 2: diese Liste ist die Grundlage der spaeteren
    // Space-Pruefung. Eine leere Kennung darin liesse eine leere Kennung aus
    // dem Browser durch.
    mockFetch(200, {
      value: [
        { id: "", name: "Ohne Kennung", driveType: "project" },
        { name: "Gar keine Kennung", driveType: "project" },
        { id: 42, name: "Zahl", driveType: "project" },
        { id: DRIVE, name: "Echt", driveType: "project", root: { id: DRIVE } },
      ],
    });
    expect(await listMyDrives(BASE, TOKEN)).toEqual([
      { id: DRIVE, name: "Echt", driveType: "project", rootId: DRIVE },
    ]);
  });

  it("verwirft eine Antwort, deren value keine Liste ist", async () => {
    mockFetch(200, { value: { id: DRIVE } });
    expect(await listMyDrives(BASE, TOKEN)).toEqual([]);
  });
});

describe("listSharedWithMe", () => {
  /**
   * Aufbau nach der LibreGraph-Beschreibung des Endpunkts: die Antwort besteht
   * aus driveItems (Einhaengepunkten), nicht aus Drives. Der Space, ueber den
   * die Freigabe erreichbar ist, steht in parentReference.driveId.
   */
  const sharedWithMeBody = {
    value: [
      {
        "@UI.Hidden": false,
        "@client.synchronize": true,
        id: `${SHARES_DRIVE}!fd0ef83b-87d2-436d-8951-24dc7f57dc29`,
        name: "Angebote 2026",
        parentReference: {
          driveId: SHARES_DRIVE,
          driveType: "virtual",
          id: `${SHARES_DRIVE}!a0ca6a90-a365-4782-871e-d44447bbc668`,
        },
        remoteItem: {
          id: "fd0ef83b-87d2-436d-8951-24dc7f57dc29$4c510ada-c86b-4815-8820-42cdf82c3d51!119ffb99",
          name: "Angebote 2026",
          folder: {},
          parentReference: {
            driveId: "fd0ef83b-87d2-436d-8951-24dc7f57dc29$4c510ada-c86b-4815-8820-42cdf82c3d51",
          },
        },
      },
    ],
  };

  it("ruft den sharedWithMe-Endpunkt auf", async () => {
    const spy = mockFetch(200, { value: [] });
    await listSharedWithMe(BASE, TOKEN);
    const call = firstCall(spy);
    expect(call.url).toBe("https://files.example/graph/v1beta1/me/drive/sharedWithMe");
    expect(call.method).toBe("GET");
  });

  it("bildet jede Freigabe auf den Space ab, ueber den sie erreichbar ist", async () => {
    // Ohne Wurzelkennung: der Eintrag ist ein Einhaengepunkt im
    // Shares-Behaelter und kein Space, in den sich jemand einladen liesse.
    mockFetch(200, sharedWithMeBody);
    expect(await listSharedWithMe(BASE, TOKEN)).toEqual([
      { id: SHARES_DRIVE, name: "Angebote 2026", driveType: "mountpoint", rootId: null },
    ]);
  });

  it("uebernimmt nicht die Kennung des Einhaengepunkts als Space-Kennung", async () => {
    // Der driveItem-Ausweis waere als Space-Kennung unbrauchbar: die spaetere
    // Pruefung vergleicht driveIds, und eine WebDAV-Adresse daraus zeigte
    // nirgendwohin.
    mockFetch(200, sharedWithMeBody);
    const shares = await listSharedWithMe(BASE, TOKEN);
    expect(shares[0]?.id).not.toContain("fd0ef83b");
  });

  it("ueberspringt Eintraege ohne erreichbaren Space", async () => {
    mockFetch(200, {
      value: [
        { id: "x", name: "Ohne Elternbezug" },
        { id: "y", parentReference: { driveId: SHARES_DRIVE } },
        { id: "z", name: "", parentReference: { driveId: SHARES_DRIVE } },
        { id: "gut", name: "Gut", parentReference: { driveId: SHARES_DRIVE } },
      ],
    });
    expect(await listSharedWithMe(BASE, TOKEN)).toEqual([
      { id: SHARES_DRIVE, name: "Gut", driveType: "mountpoint", rootId: null },
    ]);
  });
});

describe("listSharedByMe", () => {
  const sharedByMeBody = {
    value: [
      {
        id: `${DRIVE}!ordner-1`,
        name: "Testordner",
        folder: {},
        parentReference: { driveId: DRIVE, path: "/" },
        permissions: [
          {
            id: "perm-erika",
            roles: ["datei-ansehen"],
            grantedToV2: {
              user: { id: "28d99ba5-6238-467a-b3c7-2c9040bb8ac0", displayName: "Erika Musterfrau" },
            },
          },
        ],
      },
      {
        id: `${DRIVE}!datei-1`,
        name: "Angebot.pdf",
        file: {},
        parentReference: { driveId: DRIVE, path: "/Projekte" },
        permissions: [
          {
            id: "perm-bea",
            roles: ["datei-bearbeiten"],
            grantedToV2: { user: { id: "bea-ocis", displayName: "Bea Berg" } },
          },
        ],
      },
    ],
  };

  it("ruft den sharedByMe-Endpunkt auf", async () => {
    const spy = mockFetch(200, { value: [] });
    await listSharedByMe(BASE, TOKEN);
    const call = firstCall(spy);
    expect(call.url).toBe("https://files.example/graph/v1beta1/me/drive/sharedByMe");
    expect(call.method).toBe("GET");
  });

  it("liest Name, Pfad, Space und Empfaenger der eigenen Freigaben", async () => {
    mockFetch(200, sharedByMeBody);
    expect(await listSharedByMe(BASE, TOKEN)).toEqual([
      {
        name: "Testordner",
        path: "Testordner",
        driveId: DRIVE,
        itemId: `${DRIVE}!ordner-1`,
        isFolder: true,
        permissions: [
          {
            id: "perm-erika",
            userId: "28d99ba5-6238-467a-b3c7-2c9040bb8ac0",
            roleId: "datei-ansehen",
            displayName: "Erika Musterfrau",
          },
        ],
      },
      {
        name: "Angebot.pdf",
        path: "Projekte/Angebot.pdf",
        driveId: DRIVE,
        itemId: `${DRIVE}!datei-1`,
        isFolder: false,
        permissions: [
          {
            id: "perm-bea",
            userId: "bea-ocis",
            roleId: "datei-bearbeiten",
            displayName: "Bea Berg",
          },
        ],
      },
    ]);
  });

  it("ueberspringt Eintraege ohne Space oder Namen", async () => {
    mockFetch(200, {
      value: [
        { id: "x", name: "Ohne Eltern" },
        { id: "y", parentReference: { driveId: DRIVE } },
        { name: "Gut", parentReference: { driveId: DRIVE, path: "/" }, id: `${DRIVE}!gut` },
      ],
    });
    expect(await listSharedByMe(BASE, TOKEN)).toEqual([
      {
        name: "Gut",
        path: "Gut",
        driveId: DRIVE,
        itemId: `${DRIVE}!gut`,
        isFolder: false,
        permissions: [],
      },
    ]);
  });
});

describe("createProjectDrive", () => {
  /**
   * Aufbau nach der Messung im Design: die Antwort auf `POST /drives` traegt
   * einen `root`-Eintrag, in dem die anlegende Identitaet mit
   * `roles: ["manager"]` steht.
   */
  const createdDrive = {
    id: "d2",
    name: "Nordbau",
    driveType: "project",
    root: {
      id: `${DRIVE}!11111111-1111-4111-8111-111111111111`,
      permissions: [{ roles: ["manager"], grantedToV2: { user: { id: "verwaltung" } } }],
    },
  };

  it("legt einen Projekt-Space mit Namen an", async () => {
    const spy = mockFetch(201, createdDrive);
    const drive = await createProjectDrive(BASE, TOKEN, "Nordbau");
    const call = firstCall(spy);
    expect(call.url).toBe("https://files.example/graph/v1.0/drives");
    expect(call.method).toBe("POST");
    expect(call.body).toMatchObject({ name: "Nordbau", driveType: "project" });
    expect(call.headers["Content-Type"]).toBe("application/json");
    expect(drive.id).toBe("d2");
  });

  it("behaelt die Kennung der Space-Wurzel, damit man in den Space einladen kann", async () => {
    mockFetch(201, createdDrive);
    expect((await createProjectDrive(BASE, TOKEN, "Nordbau")).rootId).toBe(createdDrive.root.id);
  });

  it.each([
    ["ohne Space-Kennung", { name: "Nordbau", driveType: "project", root: { id: "r1" } }],
    ["ohne Wurzel", { id: "d2", name: "Nordbau", driveType: "project" }],
    ["mit leerer Wurzelkennung", { id: "d2", name: "Nordbau", root: { id: "" } }],
    ["mit unbrauchbarer Wurzel", { id: "d2", name: "Nordbau", root: "keine Wurzel" }],
  ])("weist eine Antwort %s ab, statt einen leeren Space zu liefern", async (_name, body) => {
    // Ohne die Wurzel kaeme niemand ausser der Verwaltungsidentitaet hinein --
    // die Zeile in files.tenant_spaces zeigte auf einen unbetretbaren Space.
    mockFetch(201, body);
    await expect(createProjectDrive(BASE, TOKEN, "Nordbau")).rejects.toMatchObject({
      code: "ocis_unavailable",
    });
  });
});

describe("findUserByUsername", () => {
  it("sucht ueber den Nutzernamen und liefert die Kennung", async () => {
    const spy = mockFetch(200, { id: "u1", onPremisesSamAccountName: "profil-1" });
    expect(await findUserByUsername(BASE, TOKEN, "profil-1")).toBe("u1");
    expect(firstCall(spy).url).toBe("https://files.example/graph/v1.0/users/profil-1");
  });

  it("liefert null, wenn der Dienst die Suche mit 404 beantwortet", async () => {
    mockFetch(404, {});
    expect(await findUserByUsername(BASE, TOKEN, "profil-1")).toBeNull();
  });

  it("reicht einen Fehler weiter, der keine Antwort auf die Suche ist", async () => {
    mockFetch(403, {});
    await expect(findUserByUsername(BASE, TOKEN, "profil-1")).rejects.toMatchObject({
      code: "forbidden",
    });
  });

  it("kodiert den Nutzernamen als Pfadsegment, statt ihn in einen Filter zu setzen", async () => {
    const spy = mockFetch(404, {});
    await findUserByUsername(BASE, TOKEN, "a' or id ne '");
    expect(firstCall(spy).url).toBe(
      "https://files.example/graph/v1.0/users/a%27%20or%20id%20ne%20%27",
    );
  });
});

describe("createUser", () => {
  it("legt den Nutzer mit dem Profilnamen an", async () => {
    const spy = mockFetch(201, { id: "u2", onPremisesSamAccountName: "profil-2" });
    expect(
      await createUser(BASE, TOKEN, {
        username: "profil-2",
        email: "mila@nordbau.example",
        displayName: "Mila Meier",
      }),
    ).toBe("u2");
    const call = firstCall(spy);
    expect(call.url).toBe("https://files.example/graph/v1.0/users");
    expect(call.method).toBe("POST");
    expect(call.body).toEqual({
      onPremisesSamAccountName: "profil-2",
      mail: "mila@nordbau.example",
      displayName: "Mila Meier",
    });
  });

  it.each([{ id: "" }, {}, { id: 7 }])(
    "weist eine Antwort ohne brauchbare Kennung ab (%j)",
    async (body) => {
      mockFetch(201, body);
      await expect(
        createUser(BASE, TOKEN, { username: "p", email: "p@x.example", displayName: "P" }),
      ).rejects.toMatchObject({ code: "ocis_unavailable" });
    },
  );
});

describe("resolveShareRoles", () => {
  /** Kurzform fuer einen Berechtigungsblock einer Rollendefinition. */
  function block(kind: "File" | "Folder" | "Root", ...actions: string[]) {
    return {
      allowedResourceActions: actions.map((action) => `libre.graph/driveItem/${action}`),
      condition: `exists @Resource.${kind}`,
    };
  }

  /**
   * Aufbau der Rollendefinitionen nach der LibreGraph-Beschreibung (Bedingungen
   * `exists @Resource.File|Folder|Root`, Aktionen `libre.graph/driveItem/...`).
   * oCIS 8.2 liefert dieselbe Liste als nacktes Array, nicht als
   * `{ value: [...] }` -- siehe Test darunter.
   *
   * Drei "Can edit" mit derselben Bezeichnung und drei verschiedenen Arten sind
   * der Kern: genau daran entscheidet sich, ob die Auflösung die Art braucht.
   */
  const roleDefinitions = {
    value: [
      {
        id: "role-space-viewer",
        displayName: "Can view",
        rolePermissions: [block("Root", "content/read", "children/read")],
        "@libre.graph.weight": 0,
      },
      {
        id: "role-space-editor",
        displayName: "Can edit",
        rolePermissions: [block("Root", "content/read", "children/create", "upload/create")],
        "@libre.graph.weight": 0,
      },
      {
        id: "role-secure-viewer",
        displayName: "Can view (secure)",
        rolePermissions: [block("Folder", "basic/read")],
        "@libre.graph.weight": 0,
      },
      {
        id: "role-viewer",
        displayName: "Can view",
        rolePermissions: [
          block("File", "standard/read", "content/read"),
          block("Folder", "children/read", "content/read"),
        ],
        "@libre.graph.weight": 1,
      },
      {
        id: "role-folder-editor",
        displayName: "Can edit",
        rolePermissions: [
          block("Folder", "content/read", "children/create", "standard/delete"),
        ],
        "@libre.graph.weight": 2,
      },
      {
        id: "role-file-editor",
        displayName: "Can edit",
        rolePermissions: [block("File", "content/read", "upload/create", "versions/update")],
        "@libre.graph.weight": 2,
      },
      {
        id: "role-uploader",
        displayName: "Can upload",
        rolePermissions: [block("Folder", "children/create", "upload/create")],
        "@libre.graph.weight": 2,
      },
      {
        id: "role-manager",
        displayName: "Can manage",
        rolePermissions: [
          block("Folder", "content/read", "children/create", "permissions/create"),
        ],
        "@libre.graph.weight": 3,
      },
    ],
  };

  it("fragt die Rollendefinitionen am dafuer vorgesehenen Endpunkt ab", async () => {
    const spy = mockFetch(200, roleDefinitions);
    await resolveShareRoles(BASE, TOKEN, "file");
    expect(firstCall(spy).url).toBe(
      "https://files.example/graph/v1beta1/roleManagement/permissions/roleDefinitions",
    );
  });

  it("nimmt die nackte Array-Antwort von oCIS 8.2, nicht nur { value }", async () => {
    mockFetch(200, roleDefinitions.value);
    expect(await resolveShareRoles(BASE, TOKEN, "file")).toEqual([
      { id: "role-viewer", kind: "viewer" },
      { id: "role-file-editor", kind: "editor" },
    ]);
  });

  it.each([
    ["file", "role-viewer", "role-file-editor"],
    ["folder", "role-viewer", "role-folder-editor"],
    ["root", "role-space-viewer", "role-space-editor"],
  ] as const)("waehlt fuer %s je Rolle genau eine Kennung", async (kind, viewer, editor) => {
    mockFetch(200, roleDefinitions);
    expect(await resolveShareRoles(BASE, TOKEN, kind)).toEqual([
      { id: viewer, kind: "viewer" },
      { id: editor, kind: "editor" },
    ]);
  });

  it("trennt zwei gleich bezeichnete Editor-Rollen nach der Art des Elements", async () => {
    // Der Kern des Vertrags: beide heissen "Can edit", nur die Bedingung
    // unterscheidet sie. Ohne die Art waere die Haelfte der Antworten die
    // falsche Kennung, und oCIS wiese das Einladen ab.
    const spy = mockFetch(200, {
      value: [
        {
          id: "role-file-editor",
          displayName: "Can edit",
          rolePermissions: [block("File", "content/read", "upload/create")],
        },
        {
          id: "role-folder-editor",
          displayName: "Can edit",
          rolePermissions: [block("Folder", "content/read", "children/create")],
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "file")).toEqual([
      { id: "role-file-editor", kind: "editor" },
    ]);
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([
      { id: "role-folder-editor", kind: "editor" },
    ]);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("laesst eine reine Ordner-Rolle nicht als Datei-Rolle durch", async () => {
    // Eine Rolle mit einem Block fuer Ordner sagt nichts darueber, was sie an
    // einer Datei darf -- es genuegt nicht, dass irgendein Block eine Art nennt.
    mockFetch(200, {
      value: [
        {
          id: "role-folder-only",
          displayName: "Can edit",
          rolePermissions: [block("Folder", "content/read", "children/create")],
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "file")).toEqual([]);
  });

  it("laesst eine reine Space-Rolle nicht als Datei- oder Ordner-Rolle durch", async () => {
    mockFetch(200, {
      value: [
        {
          id: "role-space-editor",
          displayName: "Can edit",
          rolePermissions: [block("Root", "content/read", "children/create")],
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "file")).toEqual([]);
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([]);
  });

  it("waehlt unabhaengig von der Reihenfolge der Antwort", async () => {
    mockFetch(200, { value: [...roleDefinitions.value].reverse() });
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([
      { id: "role-viewer", kind: "viewer" },
      { id: "role-folder-editor", kind: "editor" },
    ]);
  });

  it("zieht die genaue Bezeichnung einer nur aehnlichen vor", async () => {
    // "Can edit without versions" traegt Lese- und Schreibaktionen und ist
    // damit an der Aktionsliste allein nicht von "Can edit" zu trennen. Das
    // niedrigere Gewicht der aehnlichen Rolle darf sie nicht nach vorn bringen.
    mockFetch(200, {
      value: [
        {
          id: "role-editor-lite",
          displayName: "Can edit without versions",
          rolePermissions: [block("Folder", "content/read", "children/create")],
          "@libre.graph.weight": 1,
        },
        {
          id: "role-editor",
          displayName: "Can edit",
          rolePermissions: [
            block("Folder", "content/read", "children/create", "versions/update"),
          ],
          "@libre.graph.weight": 9,
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([
      { id: "role-editor", kind: "editor" },
    ]);
  });

  it("faellt bei einer anderssprachigen Antwort nicht stillschweigend aus", async () => {
    // Antwortet oCIS trotz Accept-Language uebersetzt, traegt die Aktionsliste
    // die Zuordnung -- sonst blieben die Rollen leer und Teilen fiele
    // vollstaendig aus, ohne dass es auffiele.
    mockFetch(200, {
      value: [
        {
          id: "rolle-leser",
          displayName: "Kann anzeigen",
          rolePermissions: [block("Folder", "children/read", "content/read")],
          "@libre.graph.weight": 1,
        },
        {
          id: "rolle-bearbeiter",
          displayName: "Kann bearbeiten",
          rolePermissions: [
            block("Folder", "content/read", "children/create", "standard/delete"),
          ],
          "@libre.graph.weight": 2,
        },
        {
          id: "rolle-verwalter",
          displayName: "Kann verwalten",
          rolePermissions: [
            block("Folder", "content/read", "children/create", "permissions/create"),
          ],
          "@libre.graph.weight": 3,
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([
      { id: "rolle-leser", kind: "viewer" },
      { id: "rolle-bearbeiter", kind: "editor" },
    ]);
  });

  it("verwirft eine Leserolle, die den Inhalt nicht herausgeben darf", async () => {
    mockFetch(200, {
      value: [
        {
          id: "role-blind",
          displayName: "Can view",
          rolePermissions: [block("Folder", "basic/read")],
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([]);
  });

  it("verwirft eine Rolle, die schreiben aber nicht lesen darf", async () => {
    mockFetch(200, {
      value: [
        {
          id: "role-uploader",
          displayName: "Can edit",
          rolePermissions: [block("Folder", "children/create", "upload/create")],
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([]);
  });

  it("verwirft eine Rolle, die Berechtigungen setzen darf", async () => {
    mockFetch(200, {
      value: [
        {
          id: "role-manager",
          displayName: "Can view",
          rolePermissions: [block("Folder", "content/read", "permissions/update")],
        },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([]);
  });

  it("verwirft eine Rolle ohne Aktionsliste, auch wenn die Bezeichnung passt", async () => {
    // Eine Rollendefinition ohne rolePermissions sagt nichts darueber, was die
    // Rolle kann. Aus Schweigen eine Freigabe abzuleiten waere die falsche
    // Richtung -- oCIS liefert die Liste immer mit.
    mockFetch(200, {
      value: [
        { id: "role-viewer", displayName: "Can view", "@libre.graph.weight": 1 },
        { id: "role-editor", displayName: "Can edit", rolePermissions: [], "@libre.graph.weight": 2 },
      ],
    });
    expect(await resolveShareRoles(BASE, TOKEN, "folder")).toEqual([]);
  });

  it("liefert eine leere Liste, wenn keine Rollen kommen", async () => {
    mockFetch(200, {});
    expect(await resolveShareRoles(BASE, TOKEN, "file")).toEqual([]);
  });
});

describe("inviteToDriveRoot", () => {
  it("laedt auf /root/invite ein, nicht auf items/{driveId}", async () => {
    const spy = mockFetch(200, { value: [{ id: "perm-root" }] });
    await inviteToDriveRoot(BASE, TOKEN, DRIVE, "u1", "role-space-editor");
    const call = firstCall(spy);
    expect(call.url).toBe(
      `https://files.example/graph/v1beta1/drives/${ENCODED_DRIVE}/root/invite`,
    );
    expect(call.method).toBe("POST");
    expect(call.body).toEqual({
      recipients: [{ "@libre.graph.recipient.type": "user", objectId: "u1" }],
      roles: ["role-space-editor"],
    });
  });

  it("kodiert das Dollarzeichen der Space-Kennung", async () => {
    const spy = mockFetch(200, {});
    await inviteToDriveRoot(BASE, TOKEN, DRIVE, "u1", "role-space-editor");
    const path = new URL(firstCall(spy).url).pathname;
    expect(path).not.toContain("$");
    expect(path).toContain("%24");
    expect(path).toContain("/root/invite");
  });
});

describe("inviteToItem", () => {
  it("erteilt die Freigabe an genau eine Person mit genau einer Rolle", async () => {
    const spy = mockFetch(200, { value: [{ id: "perm-1" }] });
    await inviteToItem(BASE, TOKEN, DRIVE, ITEM, "u1", "role-editor");
    const call = firstCall(spy);
    expect(call.url).toBe(
      `https://files.example/graph/v1beta1/drives/${ENCODED_DRIVE}/items/${ENCODED_ITEM}/invite`,
    );
    expect(call.method).toBe("POST");
    expect(call.body).toEqual({
      recipients: [{ "@libre.graph.recipient.type": "user", objectId: "u1" }],
      roles: ["role-editor"],
    });
  });

  it("kodiert Dollar und Ausrufezeichen in den Kennungen", async () => {
    const spy = mockFetch(200, {});
    await inviteToItem(BASE, TOKEN, DRIVE, ITEM, "u1", "role-editor");
    const path = new URL(firstCall(spy).url).pathname;
    expect(path).not.toContain("$");
    expect(path).not.toContain("!");
    expect(path).toContain("%24");
    expect(path).toContain("%21");
  });

  it("haelt eine boesartige Kennung in einem Pfadsegment", async () => {
    const spy = mockFetch(200, {});
    await inviteToItem(BASE, TOKEN, "../../evil", ITEM, "u1", "role-editor");
    expect(new URL(firstCall(spy).url).pathname).toBe(
      `/graph/v1beta1/drives/..%2F..%2Fevil/items/${ENCODED_ITEM}/invite`,
    );
  });

  it("traegt eine Person mit derselben Schnittstelle als Space-Mitglied ein", async () => {
    // Die Space-Wurzel ist selbst ein Element: `rootId` aus createProjectDrive
    // plus eine Rolle aus resolveShareRoles(..., "root") ergibt die
    // Mitgliedschaft, ohne die niemand ausser der Verwaltungsidentitaet in den
    // Unternehmens-Space kaeme.
    const rootId = `${DRIVE}!11111111-1111-4111-8111-111111111111`;
    const spy = mockFetch(200, { value: [{ id: "perm-root" }] });
    await inviteToItem(BASE, TOKEN, DRIVE, rootId, "u1", "role-space-editor");
    const call = firstCall(spy);
    expect(call.url).toBe(
      `https://files.example/graph/v1beta1/drives/${ENCODED_DRIVE}/items/` +
        `${ENCODED_DRIVE}%2111111111-1111-4111-8111-111111111111/invite`,
    );
    expect(call.body).toEqual({
      recipients: [{ "@libre.graph.recipient.type": "user", objectId: "u1" }],
      roles: ["role-space-editor"],
    });
  });

  it("reicht die Fehlercodes von oCIS durch", async () => {
    mockFetch(403, {});
    await expect(inviteToItem(BASE, TOKEN, DRIVE, ITEM, "u1", "role-x")).rejects.toMatchObject({
      code: "forbidden",
    });
  });
});

describe("listItemPermissions", () => {
  it("liest Kennung, Person und Rolle aus der Antwort", async () => {
    const spy = mockFetch(200, {
      value: [
        {
          id: "perm-1",
          roles: ["role-editor"],
          grantedToV2: { user: { id: "u1", displayName: "" } },
        },
        {
          id: "perm-2",
          roles: [],
          grantedToV2: { group: { id: "g1" } },
        },
        { roles: ["role-viewer"], grantedToV2: { user: { id: "u2" } } },
      ],
    });
    expect(await listItemPermissions(BASE, TOKEN, DRIVE, ITEM)).toEqual([
      { id: "perm-1", userId: "u1", roleId: "role-editor" },
      { id: "perm-2", userId: null, roleId: null },
    ]);
    expect(firstCall(spy).url).toBe(
      `https://files.example/graph/v1beta1/drives/${ENCODED_DRIVE}/items/${ENCODED_ITEM}/permissions`,
    );
  });

  it("liefert eine leere Liste, wenn value fehlt", async () => {
    mockFetch(200, {});
    expect(await listItemPermissions(BASE, TOKEN, DRIVE, ITEM)).toEqual([]);
  });
});

describe("removeItemPermission", () => {
  it("entzieht die Freigabe ueber ihre Kennung", async () => {
    const spy = mockRawBody(204, null);
    await removeItemPermission(BASE, TOKEN, DRIVE, ITEM, "perm-1!x");
    const call = firstCall(spy);
    expect(call.url).toBe(
      `https://files.example/graph/v1beta1/drives/${ENCODED_DRIVE}/items/${ENCODED_ITEM}/permissions/perm-1%21x`,
    );
    expect(call.method).toBe("DELETE");
    expect(call.init.body).toBeUndefined();
  });

  it("meldet eine unbekannte Freigabe als not_found", async () => {
    mockFetch(404, {});
    await expect(
      removeItemPermission(BASE, TOKEN, DRIVE, ITEM, "perm-1"),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
