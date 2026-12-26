import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OcisRequestError } from "../ocis-graph";
import { FilesPathError } from "../ocis-paths";
import {
  createUpload,
  defaultSessionExpiry,
  encodeUploadMetadata,
  forgetUpload,
  getUpload,
  newUploadSessionId,
  rememberUpload,
  resetUploadSessionsForTests,
  sendChunk,
  updateUploadOffset,
  uploadSessionCountForTests,
} from "../ocis-tus";

const BASE = "https://files.example";
const TOKEN = "geheimes-zugriffstoken-4711";

/** Space-Kennung mit `$`, wie jede oCIS-Kennung. */
const DRIVE = "d1$s1";
const ENCODED_DRIVE = "d1%24s1";

/** Die Location, die oCIS beim Anlegen liefert -- ein Zeiger auf `/data/`. */
const LOCATION = `${BASE}/data/eyJhbGciOiJIUzI1NiJ9.upload-kennung`;

/**
 * Ein Name, der beide Kodierungen braucht: Umlaut, Leerzeichen, Rautezeichen,
 * Prozentzeichen und Emoji. Das Rautezeichen wuerde unkodiert die Adresse
 * abschneiden, das Prozentzeichen eine zweite Kodierungsrunde vortaeuschen.
 */
const TRICKY_NAME = "Übersicht #1 50% 🎉.pdf";
const TRICKY_PATH = `Ordner/${TRICKY_NAME}`;
const TRICKY_ENCODED = "%C3%9Cbersicht%20%231%2050%25%20%F0%9F%8E%89.pdf";

function stubFetch(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  const spy = vi.fn(handler);
  vi.stubGlobal("fetch", spy);
  return spy;
}

function respondWith(status: number, headers: Record<string, string> = {}) {
  return stubFetch(async () => new Response(null, { status, headers }));
}

function headersOf(spy: ReturnType<typeof stubFetch>, call = 0): Record<string, string> {
  const init = spy.mock.calls[call][1] as RequestInit;
  return init.headers as Record<string, string>;
}

/**
 * Traegt alles zusammen, was an einem Fehler nach aussen sichtbar wird --
 * Meldung, Stapel, eigene Felder und die `cause`-Kette. Damit laesst sich
 * pruefen, dass weder Token noch oCIS-Adresse mitreisen (Sicherheitsauflagen 1
 * und 6).
 */
function everythingIn(value: unknown, depth = 0, seen = new Set<unknown>()): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return String(value);
  if (depth > 5 || seen.has(value)) return "";
  seen.add(value);

  const parts: string[] = [];
  if (value instanceof Error) {
    parts.push(value.name, value.message, value.stack ?? "");
    parts.push(everythingIn((value as { cause?: unknown }).cause, depth + 1, seen));
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    parts.push(key, everythingIn((value as Record<string, unknown>)[key], depth + 1, seen));
  }
  return parts.join("\n");
}

/** Ein Fetch-Fehler, wie Node ihn wirft: mit der Anfrage samt Token im `cause`. */
function leakyNetworkFailure(): Error {
  const failure = new Error("fetch failed");
  (failure as { cause?: unknown }).cause = {
    url: `${BASE}/dav/spaces/${ENCODED_DRIVE}/a.txt`,
    headers: { authorization: `Bearer ${TOKEN}` },
  };
  return failure;
}

afterEach(() => vi.unstubAllGlobals());

describe("encodeUploadMetadata", () => {
  it("kodiert Werte base64 und trennt Paare mit Komma", () => {
    expect(encodeUploadMetadata({ filename: "tustest.txt" })).toBe("filename dHVzdGVzdC50eHQ=");
  });

  it("verträgt Umlaute im Dateinamen", () => {
    const encoded = encodeUploadMetadata({ filename: "Übersicht.pdf" });
    const value = encoded.split(" ")[1];
    expect(Buffer.from(value, "base64").toString("utf8")).toBe("Übersicht.pdf");
  });

  it("setzt mehrere Paare mit Komma und ohne Leerzeichen aneinander", () => {
    expect(encodeUploadMetadata({ filename: "a", mtime: "b" })).toBe("filename YQ==,mtime Yg==");
  });

  it("kodiert base64 und nicht prozentweise", () => {
    const value = encodeUploadMetadata({ filename: TRICKY_NAME }).split(" ")[1];
    // Base64-Alphabet: kein `%`, kein Leerzeichen, kein Komma -- sonst waere die
    // Kopfzeile selbst zerlegt und der Name eine Adresskodierung.
    expect(value).toMatch(/^[A-Za-z0-9+/]+={0,2}$/u);
    expect(Buffer.from(value, "base64").toString("utf8")).toBe(TRICKY_NAME);
  });
});

describe("createUpload", () => {
  it("sendet Upload-Length und Metadaten und liefert die Location", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    const result = await createUpload(BASE, TOKEN, DRIVE, "a/b.txt", 10);

    const init = spy.mock.calls[0][1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(init.method).toBe("POST");
    expect(headers["Tus-Resumable"]).toBe("1.0.0");
    expect(headers["Upload-Length"]).toBe("10");
    expect(headers["Upload-Metadata"]).toContain("filename ");
    expect(result.uploadUrl).toBe(LOCATION);
    expect(spy.mock.calls[0][0]).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/a/`);
  });

  it("baut die Adresse über ocis-paths: Kennung und Pfad genau einmal kodiert", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    await createUpload(BASE, TOKEN, DRIVE, TRICKY_PATH, 7);

    expect(spy.mock.calls[0][0]).toBe(`${BASE}/dav/spaces/${ENCODED_DRIVE}/Ordner/`);
  });

  it("schickt den Namen entkodiert in die Metadaten, nicht die Adressform", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    await createUpload(BASE, TOKEN, DRIVE, TRICKY_PATH, 7);

    const value = headersOf(spy)["Upload-Metadata"].split(" ")[1];
    expect(Buffer.from(value, "base64").toString("utf8")).toBe(TRICKY_NAME);
  });

  it("sendet das Token als Bearer und keinen Körper", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    await createUpload(BASE, TOKEN, DRIVE, "a.txt", 1);

    const init = spy.mock.calls[0][1] as RequestInit;
    expect(headersOf(spy).Authorization).toBe(`Bearer ${TOKEN}`);
    expect(init.body).toBeUndefined();
  });

  it("lässt eine leere Datei zu", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    await createUpload(BASE, TOKEN, DRIVE, "leer.txt", 0);

    expect(headersOf(spy)["Upload-Length"]).toBe("0");
  });

  it("wirft, wenn oCIS keine Location liefert", async () => {
    respondWith(201);
    await expect(createUpload(BASE, TOKEN, DRIVE, "a.txt", 1)).rejects.toMatchObject({
      code: "upload_failed",
    });
  });

  it("löst eine relative Location gegen die Basis auf", async () => {
    respondWith(201, { Location: "/data/upload-kennung" });

    const result = await createUpload(BASE, TOKEN, DRIVE, "a.txt", 1);

    expect(result.uploadUrl).toBe(`${BASE}/data/upload-kennung`);
  });

  it("schreibt die interne oCIS-Location auf die BFF-Basis um", async () => {
    respondWith(201, { Location: "http://easyerp-ocis:9200/data/upload-kennung" });

    const result = await createUpload("http://127.0.0.1:9200", TOKEN, DRIVE, "a.txt", 1);

    expect(result.uploadUrl).toBe("http://127.0.0.1:9200/data/upload-kennung");
  });

  it("weist eine Location auf fremden Ursprung ab, statt das Token dorthin zu senden", async () => {
    for (const location of [
      "https://angreifer.example/data/abc",
      "http://files.example/data/abc",
      "https://files.example:8443/data/abc",
      "file:///etc/passwd",
    ]) {
      respondWith(201, { Location: location });
      await expect(createUpload(BASE, TOKEN, DRIVE, "a.txt", 1)).rejects.toMatchObject({
        code: "upload_failed",
      });
    }
  });

  it("weist Anmeldedaten in der Location ab, obwohl der Ursprung stimmt", async () => {
    // `URL.origin` laesst `user:pass` weg -- der Ursprungsvergleich allein
    // liesse diese Location durch, und wir riefen sie samt Anmeldedaten auf.
    for (const location of [
      "https://boese:geheim@files.example/data/abc",
      "https://boese@files.example/data/abc",
    ]) {
      respondWith(201, { Location: location });
      await expect(createUpload(BASE, TOKEN, DRIVE, "a.txt", 1)).rejects.toMatchObject({
        code: "upload_failed",
      });
    }
  });

  it("bildet die Status auf unterscheidbare Codes ab", async () => {
    const expected: Array<[number, string]> = [
      [401, "ocis_unauthorized"],
      [403, "forbidden"],
      [404, "not_found"],
      [409, "conflict"],
      [412, "upload_failed"],
      [413, "upload_failed"],
      [423, "locked"],
      [507, "quota_exceeded"],
      [500, "ocis_unavailable"],
      [502, "ocis_unavailable"],
    ];
    for (const [status, code] of expected) {
      respondWith(status);
      await expect(createUpload(BASE, TOKEN, DRIVE, "a.txt", 1)).rejects.toMatchObject({
        status,
        code,
      });
    }
  });

  it("macht aus einem Netzwerkfehler einen Fehler ohne Token und ohne Adresse", async () => {
    stubFetch(async () => {
      throw leakyNetworkFailure();
    });

    const error = await createUpload(BASE, TOKEN, DRIVE, "a.txt", 1).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(OcisRequestError);
    expect((error as OcisRequestError).code).toBe("ocis_unavailable");
    const visible = everythingIn(error);
    expect(visible).not.toContain(TOKEN);
    expect(visible).not.toContain("files.example");
  });

  it("weist einen Pfad ab, der aus dem Space führt -- auch kodiert", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    for (const path of ["../fremd.txt", "a/../../fremd.txt", "%2e%2e/fremd.txt", "a/%252e%252e/b"]) {
      await expect(createUpload(BASE, TOKEN, DRIVE, path, 1)).rejects.toBeInstanceOf(
        FilesPathError,
      );
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it("lädt nicht in die Wurzel des Space", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    for (const path of ["", "/"]) {
      await expect(createUpload(BASE, TOKEN, DRIVE, path, 1)).rejects.toMatchObject({
        code: "invalid_path",
      });
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it("weist eine Größe ab, die keine Bytezahl ist", async () => {
    const spy = respondWith(201, { Location: LOCATION });

    // Eigener Code, nicht `upload_failed`: die Angabe kommt aus der Anfrage,
    // und `upload_failed` heisst "der nachgelagerte Dienst hat versagt".
    for (const size of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 1e21]) {
      await expect(createUpload(BASE, TOKEN, DRIVE, "a.txt", size)).rejects.toMatchObject({
        code: "invalid_size",
      });
    }
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("sendChunk", () => {
  const chunk = new Uint8Array([1, 2, 3, 4]);

  it("schickt den Abschnitt als PATCH mit Versatz und TUS-Inhaltstyp", async () => {
    const spy = respondWith(204, { "Upload-Offset": "8" });

    const result = await sendChunk(LOCATION, TOKEN, 4, chunk);

    const init = spy.mock.calls[0][1] as RequestInit;
    expect(spy.mock.calls[0][0]).toBe(LOCATION);
    expect(init.method).toBe("PATCH");
    expect(init.body).toBe(chunk);
    const headers = init.headers as Record<string, string>;
    expect(headers["Tus-Resumable"]).toBe("1.0.0");
    expect(headers["Upload-Offset"]).toBe("4");
    expect(headers["Content-Type"]).toBe("application/offset+octet-stream");
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(result.offset).toBe(8);
  });

  it("nimmt auch einen ArrayBuffer", async () => {
    respondWith(204, { "Upload-Offset": "4" });
    await expect(sendChunk(LOCATION, TOKEN, 0, new ArrayBuffer(4))).resolves.toEqual({ offset: 4 });
  });

  it("wirft, wenn die Antwort keinen Upload-Offset trägt", async () => {
    respondWith(204);
    await expect(sendChunk(LOCATION, TOKEN, 4, chunk)).rejects.toMatchObject({
      code: "upload_failed",
    });
  });

  it("wirft bei einem Versatz, der keine Bytezahl ist", async () => {
    // Umgebende Leerzeichen stehen nicht in der Liste: sie sind nach RFC 7230
    // nicht Teil des Feldwerts, und `Headers` schneidet sie ab, bevor dieses
    // Modul den Wert sieht.
    for (const raw of ["", "abc", "0x10", "8.5", "-4", "+8", "8,9", "1e1"]) {
      respondWith(204, { "Upload-Offset": raw });
      await expect(sendChunk(LOCATION, TOKEN, 4, chunk)).rejects.toMatchObject({
        code: "upload_failed",
      });
    }
  });

  it("wirft, wenn der bestätigte Versatz zurückläuft", async () => {
    respondWith(204, { "Upload-Offset": "3" });
    await expect(sendChunk(LOCATION, TOKEN, 4, chunk)).rejects.toMatchObject({
      code: "upload_failed",
    });
  });

  it("wirft, wenn mehr bestätigt wird als gesendet wurde", async () => {
    respondWith(204, { "Upload-Offset": "9" });
    await expect(sendChunk(LOCATION, TOKEN, 4, chunk)).rejects.toMatchObject({
      code: "upload_failed",
    });
  });

  it("rechnet mit der Länge des Ausschnitts, nicht mit der des Puffers", async () => {
    // Ein Blick in einen groesseren Puffer: 6 Byte ab Position 4 von 10.
    const view = new Uint8Array(new ArrayBuffer(10), 4, 6);

    respondWith(204, { "Upload-Offset": "10" });
    await expect(sendChunk(LOCATION, TOKEN, 4, view)).resolves.toEqual({ offset: 10 });

    respondWith(204, { "Upload-Offset": "11" });
    await expect(sendChunk(LOCATION, TOKEN, 4, view)).rejects.toMatchObject({
      code: "upload_failed",
    });
  });

  it("weist einen Versatz ab, der keine Bytezahl ist, ohne zu senden", async () => {
    const spy = respondWith(204, { "Upload-Offset": "4" });

    for (const offset of [-1, 2.5, Number.NaN]) {
      await expect(sendChunk(LOCATION, TOKEN, offset, chunk)).rejects.toMatchObject({
        code: "upload_failed",
      });
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it("meldet einen Kontingentfehler mitten im Upload als solchen", async () => {
    respondWith(507);
    await expect(sendChunk(LOCATION, TOKEN, 4, chunk)).rejects.toMatchObject({
      status: 507,
      code: "quota_exceeded",
    });
  });

  it("bildet die Status auf unterscheidbare Codes ab", async () => {
    const expected: Array<[number, string]> = [
      [401, "ocis_unauthorized"],
      [403, "forbidden"],
      // Der Server kennt die Sitzung nicht mehr -- fuer die Oberflaeche etwas
      // anderes als ein Versatzkonflikt.
      [404, "not_found"],
      // TUS antwortet 409, wenn der gesendete Versatz nicht zu dem passt, den
      // der Server hat.
      [409, "conflict"],
      // Der Abschnitt reicht ueber die angekuendigte Gesamtlaenge hinaus.
      [413, "upload_failed"],
      [423, "locked"],
      [500, "ocis_unavailable"],
    ];
    for (const [status, code] of expected) {
      respondWith(status);
      await expect(sendChunk(LOCATION, TOKEN, 4, chunk)).rejects.toMatchObject({ status, code });
    }
  });

  it("macht aus einem Netzwerkfehler einen Fehler ohne Token und ohne Adresse", async () => {
    stubFetch(async () => {
      throw leakyNetworkFailure();
    });

    const error = await sendChunk(LOCATION, TOKEN, 4, chunk).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(OcisRequestError);
    expect((error as OcisRequestError).code).toBe("ocis_unavailable");
    const visible = everythingIn(error);
    expect(visible).not.toContain(TOKEN);
    expect(visible).not.toContain("files.example");
  });
});

describe("Upload-Sitzungen", () => {
  const session = {
    id: "s1",
    uploadUrl: LOCATION,
    driveId: DRIVE,
    path: "a.txt",
    sizeBytes: 10,
    offset: 0,
    profileId: "p1",
    expiresAt: Date.now() + 60_000,
  };

  beforeEach(() => resetUploadSessionsForTests());
  afterEach(() => vi.useRealTimers());

  it("gibt eine Sitzung nur an ihre eigene Person heraus", () => {
    rememberUpload(session);
    expect(getUpload("s1", "p1")?.driveId).toBe(DRIVE);
    expect(getUpload("s1", "fremd")).toBeNull();
  });

  it("gibt eine abgelaufene Sitzung nicht heraus", () => {
    rememberUpload({ ...session, id: "s2", expiresAt: Date.now() - 1 });
    expect(getUpload("s2", "p1")).toBeNull();
  });

  it("merkt sich den Fortschritt über mehrere Abrufe", () => {
    rememberUpload({ ...session, id: "s3" });
    expect(updateUploadOffset("s3", "p1", 4)).toBe(true);
    expect(getUpload("s3", "p1")?.offset).toBe(4);
    expect(getUpload("s3", "p1")?.offset).toBe(4);
  });

  it("kennt eine unbekannte Kennung nicht", () => {
    expect(getUpload("gibtesnicht", "p1")).toBeNull();
  });

  it("vergisst eine abgeschlossene Sitzung", () => {
    rememberUpload({ ...session, id: "s4" });
    forgetUpload("s4", "p1");
    expect(getUpload("s4", "p1")).toBeNull();
  });

  it("weist einen Versatz jenseits der angekündigten Gesamtlänge ab", () => {
    rememberUpload({ ...session, id: "s5", offset: 4 });

    expect(() => updateUploadOffset("s5", "p1", 11)).toThrow(OcisRequestError);
    expect(getUpload("s5", "p1")?.offset).toBe(4);
  });

  it("weist einen zurücklaufenden Versatz ab", () => {
    rememberUpload({ ...session, id: "s6", offset: 4 });

    expect(() => updateUploadOffset("s6", "p1", 3)).toThrow(OcisRequestError);
    expect(getUpload("s6", "p1")?.offset).toBe(4);
  });

  it("lässt den Versatz bis genau zur Gesamtlänge zu", () => {
    rememberUpload({ ...session, id: "s7", offset: 4 });
    expect(updateUploadOffset("s7", "p1", 10)).toBe(true);
    expect(getUpload("s7", "p1")?.offset).toBe(10);
  });

  it("unterscheidet festgeschriebenen Fortschritt von einer Sitzung, die weg ist", () => {
    // Sonst meldet die Route einem abgelaufenen Upload Erfolg.
    rememberUpload({ ...session, id: "s12" });
    expect(updateUploadOffset("s12", "p1", 4)).toBe(true);
    expect(updateUploadOffset("gibtesnicht", "p1", 4)).toBe(false);

    rememberUpload({ ...session, id: "s13", expiresAt: Date.now() - 1 });
    expect(updateUploadOffset("s13", "p1", 4)).toBe(false);
  });

  it("bindet die Kennung an die Person und nicht an den Space", () => {
    rememberUpload({ ...session, id: "s8", profileId: "p1" });
    rememberUpload({ ...session, id: "s9", profileId: "p2" });

    // Wer die fremde Kennung kennt, kommt trotzdem nicht an die Sitzung -- und
    // sieht keinen Unterschied zu einer Kennung, die es nicht gibt.
    expect(getUpload("s9", "p1")).toBeNull();
    expect(getUpload("erfunden", "p1")).toBeNull();
    expect(getUpload("s9", "p2")?.id).toBe("s9");
  });

  it("laesst mit einer fremden Kennung nicht in eine fremde Sitzung schreiben", () => {
    // Die Sitzung traegt die Person selbst -- die Grenze braucht keine
    // Aufrufreihenfolge in einer spaeteren Route.
    rememberUpload({ ...session, id: "fremd", profileId: "p2", offset: 4 });

    expect(updateUploadOffset("fremd", "p1", 8)).toBe(false);
    expect(getUpload("fremd", "p2")?.offset).toBe(4);
    // Und die Abweisung sieht aus wie eine unbekannte Kennung: kein Orakel.
    expect(updateUploadOffset("erfunden", "p1", 8)).toBe(false);
  });

  it("laesst mit einer fremden Kennung keine fremde Sitzung loeschen", () => {
    rememberUpload({ ...session, id: "fremd2", profileId: "p2" });

    forgetUpload("fremd2", "p1");
    expect(getUpload("fremd2", "p2")?.id).toBe("fremd2");

    forgetUpload("fremd2", "p2");
    expect(getUpload("fremd2", "p2")).toBeNull();
  });

  it("verfällt genau nach 24 Stunden", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-21T12:00:00.000Z"));

    rememberUpload({ ...session, id: "s10", expiresAt: defaultSessionExpiry() });

    vi.setSystemTime(new Date("2026-08-22T11:59:59.999Z"));
    expect(getUpload("s10", "p1")?.id).toBe("s10");

    vi.setSystemTime(new Date("2026-08-22T12:00:00.000Z"));
    expect(getUpload("s10", "p1")).toBeNull();
  });

  it("nennt die Ablaufzeit als festen Zeitpunkt", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-21T12:00:00.000Z"));

    expect(defaultSessionExpiry()).toBe(new Date("2026-08-22T12:00:00.000Z").getTime());
  });

  it("gibt den Speicher abgebrochener Sitzungen wieder frei", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-21T12:00:00.000Z"));

    for (let index = 0; index < 25; index += 1) {
      rememberUpload({ ...session, id: `abgebrochen-${index}`, expiresAt: defaultSessionExpiry() });
    }
    expect(uploadSessionCountForTests()).toBe(25);

    // Niemand holt sie ab. Erst die naechste Sitzung raeumt auf.
    vi.setSystemTime(new Date("2026-08-23T12:00:00.000Z"));
    rememberUpload({ ...session, id: "frisch", expiresAt: defaultSessionExpiry() });

    expect(uploadSessionCountForTests()).toBe(1);
    expect(getUpload("frisch", "p1")?.id).toBe("frisch");
  });

  it("räumt eine abgelaufene Sitzung beim Abruf weg", () => {
    rememberUpload({ ...session, id: "s11", expiresAt: Date.now() - 1 });
    expect(uploadSessionCountForTests()).toBe(1);

    expect(getUpload("s11", "p1")).toBeNull();
    expect(uploadSessionCountForTests()).toBe(0);
  });
});

describe("newUploadSessionId", () => {
  it("liefert bei jedem Aufruf eine andere, zufällige Kennung", () => {
    const ids = new Set(Array.from({ length: 50 }, () => newUploadSessionId()));
    expect(ids.size).toBe(50);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u);
    }
  });

  it("steckt keinen oCIS-Zeiger und kein Token in die Kennung", () => {
    // Das ist die Kennung, die der Browser bekommt (Sicherheitsauflage 1): sie
    // entsteht unabhaengig von der Location, zwei Sitzungen auf dieselbe
    // Location bekommen verschiedene Kennungen.
    const first = newUploadSessionId();
    const second = newUploadSessionId();

    expect(first).not.toBe(second);
    for (const id of [first, second]) {
      expect(LOCATION).not.toContain(id);
      expect(id).not.toContain("files.example");
      expect(id).not.toContain(TOKEN);
      // Aus der Kennung laesst sich nichts entpacken: sie ist keine kodierte
      // Form der Adresse, sondern eine Zufallszahl.
      expect(Buffer.from(id, "base64").toString("utf8")).not.toContain("files.example");
    }
  });
});
