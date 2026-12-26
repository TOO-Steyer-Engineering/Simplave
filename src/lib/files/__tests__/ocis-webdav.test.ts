import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { OcisRequestError } from "../ocis-graph";
import { FilesPathError, joinRelativePath, webdavUrl } from "../ocis-paths";
import {
  createFolder,
  deleteEntry,
  downloadFile,
  listFolder,
  moveEntry,
  parsePropfind,
} from "../ocis-webdav";

const BASE = "https://files.example";
const TOKEN = "geheimes-zugriffstoken-4711";

/** Space-Kennung der Aufzeichnung -- enthaelt ein `$`, wie jede oCIS-Kennung. */
const DRIVE = "a3e1d39f-6ed8-453f-a86c-f9882991b286$77d5988d-9d0d-4cc5-8154-e17462784c78";
const ENCODED_DRIVE =
  "a3e1d39f-6ed8-453f-a86c-f9882991b286%2477d5988d-9d0d-4cc5-8154-e17462784c78";

const FOLDER_ITEM = `${DRIVE}!3fe8bb14-5750-496e-b4d8-15ea0cf1c9e3`;
const FILE_ITEM = `${DRIVE}!6e3bf003-2740-4dd4-8b17-0361a4f6e50a`;

/**
 * Die aufgezeichnete Antwort des Spikes traegt zwei Antwortkoerper
 * hintereinander und ist deshalb absichtlich kein einzelnes wohlgeformtes
 * Dokument. Der jeweilige Block wird herausgeloest.
 */
function bodiesIn(path: string, expected: number): string[] {
  const raw = readFileSync(join(process.cwd(), path), "utf8");
  const bodies = raw.match(/<d:multistatus[\s\S]*?<\/d:multistatus>/gu) ?? [];
  if (bodies.length !== expected) {
    throw new Error(`${path}: ${expected} Antwortkoerper erwartet, gefunden: ${bodies.length}`);
  }
  return bodies;
}

const [FILLED, EMPTY_SPACE] = bodiesIn(
  "src/lib/files/__tests__/fixtures/ocis-drive-propfind.xml",
  2,
);

/**
 * **Konstruiert, nicht gemessen.** Die Aufzeichnung ist Messmaterial und wird
 * nicht veraendert; sie enthaelt aber keinen Namen, in dem ein Zeichen kodiert
 * werden muesste. Diese Vorlage liefert zwei solche Namen -- Begruendung und
 * Aufbau stehen im Kopf der Datei.
 */
const [ENCODED_NAMES] = bodiesIn("src/lib/files/__tests__/propfind-kodierte-namen-fixture.xml", 1);

/**
 * Die `href`-Werte einer Antwort in ihrer rohen Form.
 *
 * Sie sind der Anker der erwarteten Seite beim Rundlauf: die gebaute Adresse
 * gegen die Parser-Ausgabe zu pruefen waere zur Haelfte zirkulaer.
 */
function hrefsOf(xml: string): string[] {
  return [...xml.matchAll(/<d:href>([^<]+)<\/d:href>/gu)].map((match) => match[1]);
}

/**
 * Der `href` in der Form, die `webdavUrl` daraus bilden muss.
 *
 * Zwei Abweichungen sind zugesichert und deshalb hier erlaubt: `$` steht im
 * `href` unkodiert und in der Adresse kodiert, und der Schraegstrich am Ende
 * kennzeichnet in WebDAV eine Sammlung -- der Pfadvertrag kennt ihn nicht.
 * Ersetzt wird mit der handgeschriebenen Konstante und nicht mit
 * `encodeSegment`, sonst pruefte der Test die Kodierung gegen sich selbst.
 */
function expectedPath(href: string): string {
  return href.replace(DRIVE, ENCODED_DRIVE).replace(/\/$/u, "");
}

/**
 * Dieselbe Aufzeichnung mit umgedrehter Reihenfolge der `d:propstat`-Bloecke:
 * der Block mit Status 404 steht dann vorn. WebDAV sichert die Reihenfolge
 * nicht zu, und ein Parser, der einfach den ersten Block nimmt, liest hier
 * leere Werte.
 */
const SWAPPED_PROPSTAT = FILLED.replace(
  /(<d:propstat><d:prop>.*?<\/d:prop><d:status>HTTP\/1\.1 200 OK<\/d:status><\/d:propstat>)(<d:propstat><d:prop>.*?<\/d:prop><d:status>HTTP\/1\.1 404 Not Found<\/d:status><\/d:propstat>)/gu,
  "$2$1",
);

/** Dieselben Eintraege, aber als Inhalt eines Unterordners. */
const IN_SUBFOLDER = FILLED.split(`${DRIVE}/`).join(`${DRIVE}/Projekte/`);

/** Dieselbe Antwort mit fremden Namensraum-Praefixen. */
const FOREIGN_PREFIXES = FILLED.split("d:").join("D:").split("oc:").join("owncloud:");

const EXPECTED_FOLDER = {
  name: "Unterordner",
  path: "Unterordner",
  isFolder: true,
  sizeBytes: 0,
  modifiedAt: "2026-08-21T05:29:56.000Z",
  itemId: FOLDER_ITEM,
  shared: false,
  childCount: 0,
};

const EXPECTED_FILE = {
  name: "notiz.txt",
  path: "notiz.txt",
  isFolder: false,
  sizeBytes: 12,
  modifiedAt: "2026-08-21T05:29:56.000Z",
  itemId: FILE_ITEM,
  shared: false,
};

function stubFetch(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  const spy = vi.fn(handler);
  vi.stubGlobal("fetch", spy);
  return spy;
}

function mockResponse(status: number, body: string | null, contentType = "application/xml") {
  return stubFetch(
    async () => new Response(body, { status, headers: { "content-type": contentType } }),
  );
}

function firstCall(spy: ReturnType<typeof stubFetch>) {
  const call = spy.mock.calls[0];
  expect(call).toBeDefined();
  const init = call[1] ?? {};
  return {
    url: call[0],
    method: init.method ?? "GET",
    headers: (init.headers ?? {}) as Record<string, string>,
    body: typeof init.body === "string" ? init.body : undefined,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("Die Aufzeichnung ist die erwartete Vorlage", () => {
  it("traegt je Antwort zwei propstat-Bloecke mit verschiedenem Status", () => {
    expect(FILLED.match(/<d:response>/gu)).toHaveLength(3);
    expect(FILLED.match(/<d:propstat>/gu)).toHaveLength(6);
    expect(FILLED.match(/HTTP\/1\.1 404 Not Found/gu)).toHaveLength(3);
  });

  it("traegt `$` und `!` unkodiert im href und in der Kennung", () => {
    expect(FILLED).toContain(`<d:href>/dav/spaces/${DRIVE}/notiz.txt</d:href>`);
    expect(FILLED).toContain(`<oc:fileid>${FILE_ITEM}</oc:fileid>`);
  });

  it("nennt am Wurzeleintrag die Summe des Inhalts, nicht 0", () => {
    // Damit taugt oc:size nicht als Merkmal fuer einen leeren Ordner.
    expect(FILLED).toContain("<oc:name>Spike</oc:name><d:displayname>Spike</d:displayname>");
    expect(FILLED.slice(0, FILLED.indexOf("Unterordner"))).toContain("<oc:size>12</oc:size>");
  });

  it("hat die propstat-Bloecke fuer die Gegenprobe wirklich getauscht", () => {
    expect(SWAPPED_PROPSTAT).not.toBe(FILLED);
    expect(SWAPPED_PROPSTAT).toContain(
      "<d:status>HTTP/1.1 404 Not Found</d:status></d:propstat><d:propstat>",
    );
  });

  it("traegt in der Aufzeichnung keinen Namen, der Kodierung braucht", () => {
    // Der Grund fuer die zusaetzliche, konstruierte Vorlage: mit diesen Namen
    // bestuende ein Rundlauf auch bei doppelter Kodierung oder Dekodierung.
    for (const name of ["Spike", "Unterordner", "notiz.txt"]) {
      expect(encodeURIComponent(name)).toBe(name);
    }
  });

  it("traegt in der konstruierten Vorlage Namen, die Kodierung brauchen", () => {
    expect(ENCODED_NAMES).toContain("<oc:name>Übersicht #1 50%.pdf</oc:name>");
    const href = hrefsOf(ENCODED_NAMES)[2];
    // Leerzeichen, Rautezeichen, Prozentzeichen und Umlaut, jedes kodiert.
    for (const encoded of ["%20", "%23", "%25", "%C3%9C"]) {
      expect(href).toContain(encoded);
    }
  });
});

describe("parsePropfind gegen die aufgezeichnete Antwort", () => {
  it("liest Ordner und Datei mit allen Feldern", () => {
    expect(parsePropfind(FILLED, DRIVE, "")).toEqual([EXPECTED_FOLDER, EXPECTED_FILE]);
  });

  it("laesst den Wurzeleintrag aus der Liste", () => {
    const entries = parsePropfind(FILLED, DRIVE, "");
    // Der Wurzeleintrag traegt den Space-Namen, nicht den Ordnernamen.
    expect(entries.map((entry) => entry.name)).not.toContain("Spike");
    expect(entries).toHaveLength(2);
  });

  it("wertet den propstat-Block mit Status 200 aus, egal an welcher Stelle er steht", () => {
    expect(parsePropfind(SWAPPED_PROPSTAT, DRIVE, "")).toEqual([EXPECTED_FOLDER, EXPECTED_FILE]);
  });

  it("unterscheidet Ordner und Datei am d:resourcetype", () => {
    const entries = parsePropfind(FILLED, DRIVE, "");
    expect(entries.find((entry) => entry.name === "Unterordner")?.isFolder).toBe(true);
    // Die Datei traegt ein leeres <d:resourcetype></d:resourcetype>, kein fehlendes.
    expect(entries.find((entry) => entry.name === "notiz.txt")?.isFolder).toBe(false);
  });

  it("liefert die Element-Kennung fuer spaetere Freigaben", () => {
    expect(parsePropfind(FILLED, DRIVE, "")[1].itemId).toBe(FILE_ITEM);
  });

  it("vertraegt den leeren Space mit nur einem Wurzeleintrag", () => {
    expect(parsePropfind(EMPTY_SPACE, DRIVE, "")).toEqual([]);
  });

  it("vertraegt eine Auflistung ohne jeden Eintrag", () => {
    expect(parsePropfind('<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"/>', DRIVE, "")).toEqual(
      [],
    );
  });

  it("liest dieselben Eintraege bei fremden Namensraum-Praefixen", () => {
    expect(parsePropfind(FOREIGN_PREFIXES, DRIVE, "")).toEqual([EXPECTED_FOLDER, EXPECTED_FILE]);
  });
});

describe("parsePropfind und die rohe Form des href", () => {
  it.each([
    ["der Aufzeichnung", FILLED],
    ["der konstruierten Vorlage mit kodierungsbeduerftigen Namen", ENCODED_NAMES],
  ])("baut aus %s wieder genau den aufgezeichneten href", (_name, xml) => {
    // Der Rundlauf der Spec: Antwort auswerten, Adresse bauen, und die Adresse
    // muss den href wieder ergeben. Der erste href ist der Wurzeleintrag und
    // faellt aus der Liste, die uebrigen stehen in derselben Reihenfolge.
    const hrefs = hrefsOf(xml);
    const entries = parsePropfind(xml, DRIVE, "");
    expect(entries).toHaveLength(hrefs.length - 1);
    for (const [index, entry] of entries.entries()) {
      expect(webdavUrl(BASE, DRIVE, entry.path)).toBe(`${BASE}${expectedPath(hrefs[index + 1])}`);
    }
  });

  it("gibt den Namen entkodiert heraus, wie der Pfadvertrag es verlangt", () => {
    // Waere der Name die Adressform, kodierte der Adressbauer ihn ein zweites
    // Mal und die Adresse zeigte auf keine Datei.
    expect(parsePropfind(ENCODED_NAMES, DRIVE, "")).toMatchObject([
      { name: "Große Projekte #3", path: "Große Projekte #3", isFolder: true },
      { name: "Übersicht #1 50%.pdf", path: "Übersicht #1 50%.pdf", isFolder: false },
    ]);
  });

  it("schneidet gegen die rohe Kennung ab, nicht gegen die kodierte", () => {
    // encodeURIComponent kodiert `$` -- der Praefix traefe dann keinen Eintrag.
    expect(() => parsePropfind(FILLED, encodeURIComponent(DRIVE), "")).toThrow(OcisRequestError);
  });

  it("meldet eine Antwort, in der kein Eintrag unter dem Praefix liegt", () => {
    expect(() => parsePropfind(FILLED, "fremder-space$1", "")).toThrow(
      expect.objectContaining({ code: "ocis_unavailable" }),
    );
  });

  it("setzt den Pfad aus dem angefragten Ordner und dem Namen zusammen", () => {
    expect(parsePropfind(IN_SUBFOLDER, DRIVE, "Projekte")).toEqual([
      { ...EXPECTED_FOLDER, path: "Projekte/Unterordner" },
      { ...EXPECTED_FILE, path: "Projekte/notiz.txt" },
    ]);
  });

  it("behandelt den fuehrenden Schraegstrich wie die Wurzel", () => {
    expect(parsePropfind(FILLED, DRIVE, "/")).toEqual([EXPECTED_FOLDER, EXPECTED_FILE]);
  });

  it("weist einen Ausbruchsversuch im angefragten Pfad ab", () => {
    expect(() => parsePropfind(FILLED, DRIVE, "Projekte/%2e%2e")).toThrow(FilesPathError);
  });

  it("zaehlt direkte Kinder eines Ordners aus der tieferen Ebene", () => {
    const nested = FILLED.replace(
      "</d:multistatus>",
      `<d:response><d:href>/dav/spaces/${DRIVE}/Unterordner/tief.txt</d:href>` +
        `<d:propstat><d:prop><oc:fileid>${DRIVE}!tief</oc:fileid><oc:name>tief.txt</oc:name>` +
        `<d:resourcetype></d:resourcetype><d:getcontentlength>3</d:getcontentlength></d:prop>` +
        `<d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>`,
    );
    const entries = parsePropfind(nested, DRIVE, "");
    expect(entries.map((entry) => entry.name)).toEqual(["Unterordner", "notiz.txt"]);
    expect(entries.find((entry) => entry.name === "Unterordner")?.childCount).toBe(1);
    expect(entries.find((entry) => entry.name === "notiz.txt")?.childCount).toBeUndefined();
  });

  it("gibt keinen oCIS-Zeiger mit den Eintraegen heraus", () => {
    const entries = parsePropfind(FILLED, DRIVE, "");
    for (const entry of entries) {
      const keys = Object.keys(entry).sort();
      if (entry.isFolder) {
        expect(keys).toEqual([
          "childCount",
          "isFolder",
          "itemId",
          "modifiedAt",
          "name",
          "path",
          "shared",
          "sizeBytes",
        ]);
      } else {
        expect(keys).toEqual([
          "isFolder",
          "itemId",
          "modifiedAt",
          "name",
          "path",
          "shared",
          "sizeBytes",
        ]);
      }
    }
    expect(JSON.stringify(entries)).not.toContain("/dav/");
  });

  it("setzt shared nur wenn oc:share-types einen Typ traegt", () => {
    const xml = `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
  <d:response>
    <d:href>/dav/spaces/${DRIVE}/</d:href>
    <d:propstat>
      <d:prop><d:resourcetype><d:collection/></d:resourcetype><oc:name>Wurzel</oc:name></d:prop>
      <d:status>HTTP/1.1 200 OK</d:status>
    </d:propstat>
  </d:response>
  <d:response>
    <d:href>/dav/spaces/${DRIVE}/geteilt.txt</d:href>
    <d:propstat>
      <d:prop>
        <d:resourcetype></d:resourcetype>
        <d:getcontentlength>1</d:getcontentlength>
        <d:getlastmodified>Mon, 21 Aug 2026 10:00:00 GMT</d:getlastmodified>
        <oc:fileid>${DRIVE}!geteilt</oc:fileid>
        <oc:name>geteilt.txt</oc:name>
        <oc:share-types><oc:share-type>0</oc:share-type></oc:share-types>
      </d:prop>
      <d:status>HTTP/1.1 200 OK</d:status>
    </d:propstat>
  </d:response>
  <d:response>
    <d:href>/dav/spaces/${DRIVE}/allein.txt</d:href>
    <d:propstat>
      <d:prop>
        <d:resourcetype></d:resourcetype>
        <d:getcontentlength>1</d:getcontentlength>
        <d:getlastmodified>Mon, 21 Aug 2026 10:00:00 GMT</d:getlastmodified>
        <oc:fileid>${DRIVE}!allein</oc:fileid>
        <oc:name>allein.txt</oc:name>
        <oc:share-types/>
      </d:prop>
      <d:status>HTTP/1.1 200 OK</d:status>
    </d:propstat>
  </d:response>
</d:multistatus>`;
    const entries = parsePropfind(xml, DRIVE, "");
    expect(entries).toMatchObject([
      { name: "geteilt.txt", shared: true },
      { name: "allein.txt", shared: false },
    ]);
  });
});

describe("parsePropfind bei einer Antwort, die keine Auflistung ist", () => {
  it.each([
    ["leerer Koerper", ""],
    ["nur Leerraum", "   \n  "],
    ["abgeschnitten", FILLED.slice(0, 400)],
    ["Fehlerdokument", '<?xml version="1.0"?><d:error xmlns:d="DAV:"><s:message>nope</s:message></d:error>'],
    ["HTML vom Reverse-Proxy", "<html><body>502 Bad Gateway</body></html>"],
  ])("weist %s ab", (_name, body) => {
    expect(() => parsePropfind(body, DRIVE, "")).toThrow(
      expect.objectContaining({ code: "ocis_unavailable" }),
    );
  });

  it("weicht auf d:displayname aus, wenn oc:name fehlt", () => {
    const withoutOcName = FILLED.replace("<oc:name>notiz.txt</oc:name>", "");
    expect(parsePropfind(withoutOcName, DRIVE, "")[1]).toEqual(EXPECTED_FILE);
  });

  it("ueberspringt einen Eintrag ohne brauchbaren Namen", () => {
    const nameless = FILLED.replace("<oc:name>notiz.txt</oc:name>", "<oc:name></oc:name>").replace(
      "<d:displayname>notiz.txt</d:displayname>",
      "<d:displayname></d:displayname>",
    );
    expect(parsePropfind(nameless, DRIVE, "").map((entry) => entry.name)).toEqual(["Unterordner"]);
  });

  it.each([["..", ".."], ["kodierter Verweis", "%2e%2e"], ["kodierter Trenner", "b%2Fc"]])(
    "ueberspringt einen Eintrag, dessen Name die Pfadpruefung nicht besteht (%s)",
    (_name, raw) => {
      // Solche Namen entstehen ausserhalb dieser Anwendung -- ein anderer
      // Client, eine Migration, der Desktop-Client. Ein einziger davon darf
      // nicht die ganze Auflistung stuerzen lassen.
      const foreign = FILLED.replace(
        "<oc:name>notiz.txt</oc:name><d:displayname>notiz.txt</d:displayname>",
        `<oc:name>${raw}</oc:name><d:displayname>${raw}</d:displayname>`,
      );
      expect(parsePropfind(foreign, DRIVE, "").map((entry) => entry.name)).toEqual([
        "Unterordner",
      ]);
    },
  );

  it("laesst die Pfadpruefung selbst streng: der Name kommt nicht durch", () => {
    // Die Grenze wird nicht gelockert, nur ihre Folge im Parser geaendert.
    expect(() => joinRelativePath("", "b%2Fc")).toThrow(FilesPathError);
    expect(() => joinRelativePath("", "%2e%2e")).toThrow(FilesPathError);
  });

  it("liest eine unbrauchbare Groesse als 0 und eine unbrauchbare Zeit als null", () => {
    const broken = FILLED.replace(
      "<d:getcontentlength>12</d:getcontentlength>",
      "<d:getcontentlength>keine Zahl</d:getcontentlength>",
    ).replace(
      "<d:getlastmodified>Fri, 21 Aug 2026 05:29:56 GMT</d:getlastmodified><oc:checksums>",
      "<d:getlastmodified>irgendwann</d:getlastmodified><oc:checksums>",
    );
    const file = parsePropfind(broken, DRIVE, "")[1];
    expect(file.sizeBytes).toBe(0);
    expect(file.modifiedAt).toBeNull();
  });
});

describe("listFolder", () => {
  it("stellt eine PROPFIND-Anfrage mit Depth 1 auf den Ordnerpfad", async () => {
    const spy = mockResponse(207, FILLED);
    await listFolder(BASE, TOKEN, DRIVE, "Projekte");
    const call = firstCall(spy);
    expect(call.url).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/Projekte`);
    expect(call.method).toBe("PROPFIND");
    expect(call.headers).toEqual({
      Authorization: `Bearer ${TOKEN}`,
      Depth: "1",
      "Content-Type": "application/xml",
    });
  });

  it("fragt genau die Eigenschaften ab, die ausgewertet werden", async () => {
    const spy = mockResponse(207, EMPTY_SPACE);
    await listFolder(BASE, TOKEN, DRIVE, "");
    const body = firstCall(spy).body ?? "";
    for (const property of [
      "<d:resourcetype/>",
      "<d:getcontentlength/>",
      "<d:getlastmodified/>",
      "<d:displayname/>",
      "<oc:fileid/>",
      "<oc:name/>",
      "<oc:size/>",
      "<oc:share-types/>",
    ]) {
      expect(body).toContain(property);
    }
  });

  it("adressiert die Wurzel des Space mit abschliessendem Schraegstrich", async () => {
    const spy = mockResponse(207, EMPTY_SPACE);
    await listFolder(BASE, TOKEN, DRIVE, "");
    expect(firstCall(spy).url).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/`);
  });

  it("wertet den Antwortkoerper aus", async () => {
    mockResponse(207, FILLED);
    await expect(listFolder(BASE, TOKEN, DRIVE, "")).resolves.toEqual([
      EXPECTED_FOLDER,
      EXPECTED_FILE,
    ]);
  });

  it("weist einen Ausbruchsversuch ab, bevor eine Anfrage rausgeht", async () => {
    const spy = mockResponse(207, FILLED);
    await expect(listFolder(BASE, TOKEN, DRIVE, "Projekte/../../etc")).rejects.toBeInstanceOf(
      FilesPathError,
    );
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("downloadFile", () => {
  it("holt die Datei mit GET und gibt die Antwort ungepuffert zurueck", async () => {
    const spy = mockResponse(200, "Dateiinhalt", "text/plain");
    const response = await downloadFile(BASE, TOKEN, DRIVE, "Projekte/notiz.txt");
    const call = firstCall(spy);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/Projekte/notiz.txt`);
    expect(call.body).toBeUndefined();
    expect(response.bodyUsed).toBe(false);
    await expect(response.text()).resolves.toBe("Dateiinhalt");
  });

  it("laedt nicht die Wurzel des Space herunter", async () => {
    const spy = mockResponse(200, "egal");
    await expect(downloadFile(BASE, TOKEN, DRIVE, "")).rejects.toThrow(
      expect.objectContaining({ code: "invalid_path" }),
    );
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("createFolder", () => {
  it("legt den Ordner mit MKCOL an", async () => {
    const spy = mockResponse(201, null);
    await expect(createFolder(BASE, TOKEN, DRIVE, "Projekte/Neu")).resolves.toBeUndefined();
    const call = firstCall(spy);
    expect(call.method).toBe("MKCOL");
    expect(call.url).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/Projekte/Neu`);
    expect(call.body).toBeUndefined();
  });

  it("meldet einen vorhandenen Ordner als conflict", async () => {
    mockResponse(405, "<d:error/>");
    await expect(createFolder(BASE, TOKEN, DRIVE, "Projekte")).rejects.toMatchObject({
      status: 405,
      code: "conflict",
    });
  });

  it("meldet einen fehlenden Elternordner als conflict", async () => {
    mockResponse(409, "<d:error/>");
    await expect(createFolder(BASE, TOKEN, DRIVE, "Fehlt/Neu")).rejects.toMatchObject({
      status: 409,
      code: "conflict",
    });
  });

  it("legt die Wurzel des Space nicht noch einmal an", async () => {
    const spy = mockResponse(201, null);
    await expect(createFolder(BASE, TOKEN, DRIVE, "")).rejects.toBeInstanceOf(FilesPathError);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("moveEntry", () => {
  it("verschiebt mit MOVE und nennt das Ziel als vollstaendige Adresse", async () => {
    const spy = mockResponse(201, null);
    await expect(
      moveEntry(BASE, TOKEN, DRIVE, "Projekte/alt.pdf", "Ablage/neu.pdf"),
    ).resolves.toBeUndefined();
    const call = firstCall(spy);
    expect(call.method).toBe("MOVE");
    expect(call.url).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/Projekte/alt.pdf`);
    expect(call.headers.Destination).toBe(
      `${BASE}/dav/spaces/${ENCODED_DRIVE}/Ablage/neu.pdf`,
    );
  });

  it("ersetzt ein vorhandenes Ziel nicht stillschweigend", async () => {
    const spy = mockResponse(412, "<d:error/>");
    await expect(
      moveEntry(BASE, TOKEN, DRIVE, "Projekte/alt.pdf", "Ablage/belegt.pdf"),
    ).rejects.toMatchObject({ status: 412, code: "conflict" });
    expect(firstCall(spy).headers.Overwrite).toBe("F");
  });

  it("benennt innerhalb desselben Ordners um", async () => {
    const spy = mockResponse(201, null);
    await expect(
      moveEntry(BASE, TOKEN, DRIVE, "Projekte/a.pdf", "Projekte/b.pdf"),
    ).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("verwechselt einen Namen mit gleichem Anfang nicht mit einem Unterordner", async () => {
    const spy = mockResponse(201, null);
    await expect(moveEntry(BASE, TOKEN, DRIVE, "Projekte/a", "Projekte/ab")).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["Ziel gleich Quelle", "Projekte", "Projekte"],
    ["Ordner in sich selbst", "Projekte", "Projekte/Unter"],
    ["Ordner tiefer in sich selbst", "Projekte", "Projekte/a/b"],
    ["Quelle ist die Wurzel", "", "Ablage"],
    ["Ziel ist die Wurzel", "Projekte", ""],
  ])("weist %s ab, bevor eine Anfrage rausgeht", async (_name, from, to) => {
    const spy = mockResponse(201, null);
    await expect(moveEntry(BASE, TOKEN, DRIVE, from, to)).rejects.toThrow(
      expect.objectContaining({ code: "invalid_path" }),
    );
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("deleteEntry", () => {
  it("loescht mit DELETE", async () => {
    const spy = mockResponse(204, null);
    await expect(deleteEntry(BASE, TOKEN, DRIVE, "Projekte/alt.pdf")).resolves.toBeUndefined();
    const call = firstCall(spy);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/Projekte/alt.pdf`);
  });

  it("loescht nicht die Wurzel des Space", async () => {
    const spy = mockResponse(204, null);
    await expect(deleteEntry(BASE, TOKEN, DRIVE, "")).rejects.toThrow(
      expect.objectContaining({ code: "invalid_path" }),
    );
    await expect(deleteEntry(BASE, TOKEN, DRIVE, "/")).rejects.toThrow(FilesPathError);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("Fehlerabbildung", () => {
  it.each([
    [401, "ocis_unauthorized"],
    [403, "forbidden"],
    [404, "not_found"],
    [405, "conflict"],
    [409, "conflict"],
    [412, "conflict"],
    [423, "locked"],
    [507, "quota_exceeded"],
    [500, "ocis_unavailable"],
    [502, "ocis_unavailable"],
  ])("bildet Status %i auf den Code %s ab", async (status, code) => {
    mockResponse(status, "<d:error/>");
    await expect(deleteEntry(BASE, TOKEN, DRIVE, "a.pdf")).rejects.toMatchObject({ status, code });
  });

  it("meldet einen nicht erreichbaren Dienst als ocis_unavailable", async () => {
    stubFetch(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(listFolder(BASE, TOKEN, DRIVE, "")).rejects.toMatchObject({
      status: 0,
      code: "ocis_unavailable",
    });
  });

  it("traegt aus einem Netzwerkfehler weder Token noch Anfrage weiter", async () => {
    // Node haengt an Fetch-Fehlern die Anfrage samt Kopfzeilen an -- ein
    // durchgereichtes cause waere das Bearer-Token in jedem Protokoll.
    const carrier = new TypeError(`fetch failed to https://ocis/?token=${TOKEN}`);
    (carrier as { cause?: unknown }).cause = {
      headers: { Authorization: `Bearer ${TOKEN}` },
    };
    stubFetch(async () => {
      throw carrier;
    });
    const error = await listFolder(BASE, TOKEN, DRIVE, "").catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(OcisRequestError);
    expect((error as { cause?: unknown }).cause).toBeUndefined();
    expect(JSON.stringify({ ...(error as object), message: (error as Error).message })).not.toContain(
      TOKEN,
    );
  });

  it("uebernimmt den Fehlerkoerper nicht in die Meldung", async () => {
    mockResponse(500, `<d:error><s:message>Bearer ${TOKEN}</s:message></d:error>`);
    const error = await deleteEntry(BASE, TOKEN, DRIVE, "a.pdf").catch(
      (thrown: unknown) => thrown,
    );
    expect((error as Error).message).not.toContain(TOKEN);
    expect((error as Error).message).not.toContain("s:message");
  });
});
