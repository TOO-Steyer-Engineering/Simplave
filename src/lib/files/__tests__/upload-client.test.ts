/**
 * Der Upload aus dem Browser -- gegen eine Attrappe, die sich wie die beiden
 * Upload-Routen verhaelt und die Bytes dabei wirklich einsammelt.
 *
 * Der Versatz ist die ganze Wiederaufsetzbarkeit, und deshalb prueft dieses
 * Modul ihn und nicht nur den glatten Durchlauf:
 *
 * 1. **Die Attrappe sammelt die Bytes ein.** Ein Test, der nur Aufrufe zaehlt,
 *    liesse den einen Fehler durch, auf den es hier ankommt: ein still
 *    verrutschter Versatz erzeugt eine beschaedigte Datei, ohne dass irgendwo
 *    ein Fehler auftaucht. Jeder Ablauf endet deshalb mit dem Vergleich der
 *    zusammengesetzten Bytes.
 * 2. **Der abgebrochene und wieder aufgenommene Upload ist der Kern**, nicht
 *    der Durchlauf in einem Stueck: eine verlorene Bestaetigung, ein
 *    abweichender Versatz und eine vergessene Sitzung sind drei verschiedene
 *    Lagen mit drei verschiedenen richtigen Antworten.
 * 3. **Fehler kommen als Code.** Geprueft wird, dass jeder Fall den Code der
 *    Route weitertraegt -- die Uebersetzung liegt eine Schicht hoeher, und ein
 *    falsch zusammengefasster Code waere dort eine falsche Auskunft.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FilesUploadAborted,
  FilesUploadError,
  UPLOAD_CHUNK_SIZE,
  uploadFile,
} from "../upload-client";

const DRIVE_ID = "storage-users-1$persoenlich";
const FOLDER = "Ordner/Unterordner";
const FILE_NAME = "Bericht Q3.pdf";

/** Zehn unterscheidbare Bytes: ein doppeltes oder fehlendes faellt sofort auf. */
const FILE_BYTES = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
const TOTAL = FILE_BYTES.length;

const TARGET = { driveId: DRIVE_ID, path: FOLDER };

// `Uint8Array<ArrayBuffer>` und nicht bloss `Uint8Array`: letzteres schliesst
// einen `SharedArrayBuffer` ein, und den nimmt `File` nicht an.
const makeFile = (bytes: Uint8Array<ArrayBuffer> = FILE_BYTES) => new File([bytes], FILE_NAME);

// --- Die Attrappe der beiden Routen ---------------------------------------

type FakeSession = { total: number; bytes: number[]; forgotten: boolean };

type Call = { method: string; path: string; offset: string | null; length: number; body: unknown };

/**
 * Die Stoerungen, die ein Test einschalten kann. Jede steht fuer eine Lage, die
 * im Betrieb vorkommt -- nicht fuer eine, die bloss den Code kitzelt.
 */
type Faults = {
  /**
   * Bytes, die der Server beim Eroeffnen schon haelt, waehrend er dem Browser
   * `offset: 0` meldet. So sieht die Lage aus, wenn die Bestaetigung eines
   * Abschnitts unterwegs verloren ging: der Browser steht bei null, der Server
   * weiter. Wie er dorthin kam, ist fuer den Browser nicht erkennbar; wichtig
   * ist, dass die 409-Antwort ihn richtig ausrichtet.
   */
  storedAtStart: number;
  /** Die Antwort auf diesen PATCH (1-basiert) geht verloren -- die Bytes nicht. */
  dropAnswerOn: number | null;
  /** Nach diesem PATCH vergisst der Server die Sitzung; 0 heisst "sofort". */
  forgetAfter: number | null;
  /** Status und Koerper, mit denen jeder PATCH scheitert. */
  patch: { status: number; body: unknown } | null;
  /** Status und Koerper, mit denen das Eroeffnen scheitert. */
  post: { status: number; body: unknown } | null;
  /** Das Eroeffnen kommt gar nicht zustande. */
  postBreaks: boolean;
  /** Die Nachfrage nach dem Fortschritt kommt nicht zustande. */
  probeBreaks: boolean;
  /** Der Server bestaetigt einen Versatz, den er so nicht hat. */
  confirms: ((claimed: number, length: number, total: number) => number) | null;
};

type ServerState = { sessions: Map<string, FakeSession>; calls: Call[]; faults: Faults };

function freshServer(): ServerState {
  return {
    sessions: new Map(),
    calls: [],
    faults: {
      storedAtStart: 0,
      dropAnswerOn: null,
      forgetAfter: null,
      patch: null,
      post: null,
      postBreaks: false,
      probeBreaks: false,
      confirms: null,
    },
  };
}

/** Ein `fetch`, das gar nicht zustande kommt -- wie eine abgerissene Leitung. */
function broken(): never {
  throw new TypeError("Failed to fetch");
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function bodyBytes(body: unknown): Promise<number[]> {
  if (body instanceof Blob) return Array.from(new Uint8Array(await body.arrayBuffer()));
  throw new Error(`unerwarteter Koerper ${typeof body}`);
}

function installServer(server: ServerState) {
  let nextSessionId = 1;
  let patchCount = 0;

  const handler = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://erp.test");
    const method = init?.method ?? "GET";
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const { faults } = server;

    if (method === "POST") {
      server.calls.push({
        method,
        path: url.pathname + url.search,
        offset: null,
        length: 0,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      });
      if (faults.postBreaks) broken();
      if (faults.post !== null) return json(faults.post.status, faults.post.body);

      const body = JSON.parse(String(init?.body)) as { sizeBytes: number };
      const id = `s${nextSessionId}`;
      nextSessionId += 1;
      server.sessions.set(id, {
        total: body.sizeBytes,
        bytes: [...FILE_BYTES.slice(0, faults.storedAtStart)],
        forgotten: faults.forgetAfter === 0,
      });
      return json(200, { sessionId: id, offset: 0 });
    }

    const id = url.pathname.slice(url.pathname.lastIndexOf("/") + 1);
    const session = server.sessions.get(id);

    if (method === "GET") {
      server.calls.push({ method, path: url.pathname, offset: null, length: 0, body: undefined });
      if (faults.probeBreaks) broken();
      if (session === undefined || session.forgotten) return json(404, { error: "not_found" });
      return json(200, { offset: session.bytes.length, sizeBytes: session.total });
    }

    if (method !== "PATCH") throw new Error(`unerwarteter Aufruf ${method} ${input}`);

    const chunk = await bodyBytes(init?.body);
    const claimed = headers["Upload-Offset"] ?? null;
    server.calls.push({
      method,
      path: url.pathname,
      offset: claimed,
      length: chunk.length,
      body: undefined,
    });
    patchCount += 1;

    if (session === undefined || session.forgotten) return json(404, { error: "not_found" });
    // Wie die Route: der Versatz wird abgeglichen, nicht uebernommen. Weicht er
    // ab, geht kein einziges Byte raus, und die Antwort nennt den eigenen.
    if (Number(claimed) !== session.bytes.length) {
      return json(409, { error: "conflict", offset: session.bytes.length });
    }
    if (session.bytes.length + chunk.length > session.total) {
      return json(413, { error: "chunk_too_large" });
    }
    if (faults.patch !== null) return json(faults.patch.status, faults.patch.body);

    if (faults.confirms !== null) {
      // Ein Server, der etwas anderes bestaetigt, als er bekommen hat: der eine
      // Fehler, den der Browser nicht stillschweigend uebernehmen darf.
      const stored = session.bytes.length;
      return json(200, { offset: faults.confirms(stored, chunk.length, session.total) });
    }

    session.bytes.push(...chunk);
    if (faults.forgetAfter === patchCount) session.forgotten = true;
    // Die Route vergisst die Sitzung, sobald der Versatz die Gesamtlaenge
    // erreicht; die Bytes bleiben hier stehen, damit der Test sie vergleichen kann.
    if (session.bytes.length >= session.total) session.forgotten = true;
    if (faults.dropAnswerOn === patchCount) broken();
    return json(200, { offset: session.bytes.length });
  });

  vi.stubGlobal("fetch", handler);
  return handler;
}

// --- Rahmen ---------------------------------------------------------------

let server: ServerState;
let progress: Array<[number, number]>;

const hooks = { onProgress: (sent: number, total: number) => progress.push([sent, total]) };

const patches = () => server.calls.filter((call) => call.method === "PATCH");
const posts = () => server.calls.filter((call) => call.method === "POST");
const probes = () => server.calls.filter((call) => call.method === "GET");

/** Die einzige Sitzung, in der Bytes ankamen -- die Tests legen selten zwei an. */
const storedBytes = (index = 0) => [...server.sessions.values()][index].bytes;

/** Der Code, mit dem `uploadFile` gescheitert ist. */
async function codeOfFailure(promise: Promise<void>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof FilesUploadError) return error.code;
    throw error;
  }
  throw new Error("der Upload ist nicht gescheitert");
}

beforeEach(() => {
  server = freshServer();
  progress = [];
  installServer(server);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// --- Der Durchlauf --------------------------------------------------------

describe("uploadFile: der Ablauf", () => {
  it("eroeffnet die Sitzung mit Ordner, Name und Groesse im JSON-Koerper", async () => {
    await uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 });

    expect(posts()).toHaveLength(1);
    // Der Pfad steht im Koerper und nicht in der Abfragezeichenkette: dort
    // landete er in Server- und Proxy-Protokollen.
    expect(posts()[0].path).toBe("/api/files/upload");
    expect(posts()[0].body).toEqual({
      driveId: DRIVE_ID,
      path: FOLDER,
      name: FILE_NAME,
      sizeBytes: TOTAL,
    });
  });

  it("sendet die Datei in Abschnitten und meldet jeden bestaetigten Versatz", async () => {
    await uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 });

    expect(patches().map((call) => [call.offset, call.length])).toEqual([
      ["0", 4],
      ["4", 4],
      ["8", 2],
    ]);
    expect(progress).toEqual([
      [4, TOTAL],
      [8, TOTAL],
      [TOTAL, TOTAL],
    ]);
    expect(storedBytes()).toEqual([...FILE_BYTES]);
  });

  it("teilt ohne eigene Angabe in Abschnitte von 8 MB", async () => {
    // Die Vorgabe des Plans, und sie liegt unter der Abschnittsgrenze von oCIS
    // (`FRONTEND_UPLOAD_MAX_CHUNK_SIZE`, Vorgabe 10 MB).
    expect(UPLOAD_CHUNK_SIZE).toBe(8 * 1024 * 1024);

    await uploadFile(makeFile(), TARGET, hooks);

    expect(patches().map((call) => [call.offset, call.length])).toEqual([["0", TOTAL]]);
    expect(storedBytes()).toEqual([...FILE_BYTES]);
  });

  it("braucht fuer eine leere Datei keinen Abschnitt", async () => {
    await uploadFile(makeFile(new Uint8Array()), TARGET, hooks);

    expect(posts()).toHaveLength(1);
    expect(patches()).toHaveLength(0);
  });
});

// --- Abbruch und Wiederaufnahme -------------------------------------------

describe("uploadFile: abgebrochen und wieder aufgenommen", () => {
  it("nimmt nach einer verlorenen Bestaetigung beim bestaetigten Versatz wieder auf", async () => {
    // Die Bytes des ersten Abschnitts sind angekommen, die Antwort darauf nicht.
    // Der Browser weiss nicht, wo er steht -- also fragt er nach, statt zu raten.
    server.faults.dropAnswerOn = 1;

    await uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 });

    expect(probes()).toHaveLength(1);
    expect(patches().map((call) => [call.offset, call.length])).toEqual([
      ["0", 4],
      ["4", 4],
      ["8", 2],
    ]);
    // Kein Byte doppelt, keines fehlt.
    expect(storedBytes()).toEqual([...FILE_BYTES]);
  });

  it("richtet sich nach einem 409 an dem Versatz aus, den der Server nennt", async () => {
    server.faults.storedAtStart = 4;

    await uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 });

    // Der erste Abschnitt geht bei null raus und wird abgewiesen; danach geht es
    // bei vier weiter -- ohne Nachfrage, denn die 409-Antwort sagt es schon.
    expect(patches().map((call) => [call.offset, call.length])).toEqual([
      ["0", 4],
      ["4", 4],
      ["8", 2],
    ]);
    expect(probes()).toHaveLength(0);
    expect(progress).toEqual([
      [4, TOTAL],
      [8, TOTAL],
      [TOTAL, TOTAL],
    ]);
    expect(storedBytes()).toEqual([...FILE_BYTES]);
  });

  it("beginnt die Datei neu, wenn der Server die Sitzung nicht mehr kennt", async () => {
    // Die Sitzungen liegen im Arbeitsspeicher des Servers: ein Neustart mitten
    // im Upload verwirft sie. Das ist etwas anderes als ein Fehlversatz -- hier
    // ist kein Fortsetzen moeglich, die Datei beginnt von vorn.
    server.faults.forgetAfter = 1;

    await uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 });

    expect(posts()).toHaveLength(2);
    expect(progress).toEqual([
      [4, TOTAL],
      [0, TOTAL],
      [4, TOTAL],
      [8, TOTAL],
      [TOTAL, TOTAL],
    ]);
    // Die zweite Sitzung traegt die vollstaendige Datei, die erste ihre vier Bytes.
    expect(storedBytes(1)).toEqual([...FILE_BYTES]);
  });

  it("gibt auf, wenn die Sitzung auch nach dem Neubeginn verschwindet", async () => {
    server.faults.forgetAfter = 0;

    const code = await codeOfFailure(uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 }));

    expect(code).toBe("not_found");
    // Genau ein Neubeginn, dann Schluss: eine Schleife, die immer neu eroeffnet,
    // liefe endlos und legte bei jedem Durchgang einen Upload in oCIS an.
    expect(posts()).toHaveLength(2);
  });

  it("haelt beim letzten bestaetigten Versatz, wenn auch die Nachfrage scheitert", async () => {
    server.faults.dropAnswerOn = 1;
    server.faults.probeBreaks = true;

    await uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 });

    // Ohne Auskunft bleibt es beim eigenen Stand; derselbe Abschnitt geht erneut
    // raus, und der Server richtet ihn mit 409 aus. Am Ende stimmt die Datei.
    expect(patches().map((call) => [call.offset, call.length])).toEqual([
      ["0", 4],
      ["0", 4],
      ["4", 4],
      ["8", 2],
    ]);
    expect(storedBytes()).toEqual([...FILE_BYTES]);
  });
});

// --- Abbruch durch die Person --------------------------------------------

describe("uploadFile: Abbruch", () => {
  it("sendet nach einem Abbruch keinen weiteren Abschnitt", async () => {
    const controller = new AbortController();
    const abortAfterFirst = {
      onProgress: (sent: number, total: number) => {
        progress.push([sent, total]);
        controller.abort();
      },
    };

    await expect(
      uploadFile(makeFile(), TARGET, abortAfterFirst, {
        chunkSize: 4,
        signal: controller.signal,
      }),
    ).rejects.toBeInstanceOf(FilesUploadAborted);

    expect(patches()).toHaveLength(1);
    // Der Fortschritt bleibt beim Server stehen: ein Abbruch loescht nichts.
    expect(storedBytes()).toEqual([1, 2, 3, 4]);
  });

  it("eroeffnet nach einem Abbruch vor dem Start gar keine Sitzung", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      uploadFile(makeFile(), TARGET, hooks, { signal: controller.signal }),
    ).rejects.toBeInstanceOf(FilesUploadAborted);

    expect(server.calls).toHaveLength(0);
  });
});

// --- Fehler als Code ------------------------------------------------------

describe("uploadFile: Fehler", () => {
  const FINAL = [
    { name: "ein erschoepftes Kontingent", status: 507, code: "quota_exceeded" },
    { name: "ein zu langer Abschnitt", status: 413, code: "chunk_too_large" },
    { name: "eine entzogene Berechtigung", status: 403, code: "forbidden" },
  ];

  it.each(FINAL)(
    "meldet $name mit eigenem Code und sendet nicht weiter",
    async ({ status, code }) => {
      server.faults.patch = { status, body: { error: code } };

      const failing = uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 });
      expect(await codeOfFailure(failing)).toBe(code);
      // Kein Wiederholen: der Fehler liegt nicht an der Uebertragung, und ein
      // zweiter Versuch wuerde ihn nur wiederholen.
      expect(patches()).toHaveLength(1);
    },
  );

  it("meldet eine abgewiesene Eroeffnung und laedt nichts hoch", async () => {
    // Wer nur lesen darf, hat keinen Knopf -- und loest er den Upload doch aus,
    // weist die Route ihn ab, bevor ein Byte den Browser verlaesst.
    server.faults.post = { status: 403, body: { error: "forbidden" } };

    expect(await codeOfFailure(uploadFile(makeFile(), TARGET, hooks))).toBe("forbidden");
    expect(patches()).toHaveLength(0);
  });

  it("meldet eine fehlende Groessenangabe als Fehler des Aufrufs", async () => {
    server.faults.post = { status: 400, body: { error: "invalid_size" } };

    expect(await codeOfFailure(uploadFile(makeFile(), TARGET, hooks))).toBe("invalid_size");
  });

  it("behandelt einen Aufruf, der nicht zustande kommt, wie einen Ausfall", async () => {
    server.faults.postBreaks = true;

    expect(await codeOfFailure(uploadFile(makeFile(), TARGET, hooks))).toBe("ocis_unavailable");
  });

  it("gibt nach mehreren Ausfaellen mitten im Upload auf", async () => {
    server.faults.patch = { status: 502, body: { error: "ocis_unavailable" } };

    expect(await codeOfFailure(uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 }))).toBe(
      "ocis_unavailable",
    );
    // Wiederholt, aber nicht endlos.
    expect(patches().length).toBeGreaterThan(1);
    expect(patches().length).toBeLessThanOrEqual(4);
  });

  it("traegt einen Koerper ohne Code als Sammelcode weiter, nie als Wortlaut", async () => {
    server.faults.post = { status: 500, body: { message: "oCIS at http://ocis.internal:9200" } };

    expect(await codeOfFailure(uploadFile(makeFile(), TARGET, hooks))).toBe("unknown");
  });

  it("nimmt einen Versatz nicht hin, der ueber das Gesendete hinausgeht", async () => {
    // Der gefaehrlichste Fall: der Server bestaetigt mehr, als er bekam. Wer das
    // uebernimmt, meldet einen vollstaendigen Upload und hat eine Datei mit
    // Loechern hochgeladen.
    server.faults.confirms = (_claimed, _length, total) => total;

    expect(await codeOfFailure(uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 }))).toBe(
      "upload_failed",
    );
  });

  it("nimmt einen Versatz nicht hin, der hinter den gesendeten zuruecklaeuft", async () => {
    server.faults.confirms = () => 0;

    const code = await codeOfFailure(uploadFile(makeFile(), TARGET, hooks, { chunkSize: 4 }));

    expect(code).toBe("upload_failed");
    // Ohne diese Grenze liefe die Schleife endlos denselben Abschnitt.
    expect(patches().length).toBeLessThanOrEqual(4);
  });
});
