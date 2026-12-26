/**
 * Der Upload aus dem Browser: eine Sitzung eroeffnen, Abschnitte senden,
 * Fortschritt melden -- und nach einem Abbruch dort weitermachen, wo der Server
 * steht.
 *
 * **Der Versatz ist die ganze Wiederaufsetzbarkeit.** Der Server fuehrt ihn, der
 * Browser fuehrt ihn nicht: gesendet wird ab der Stelle, die der Server
 * bestaetigt hat, und jede Zahl, die er nennt, wird eingeklammert, bevor damit
 * gerechnet wird (`nextOffset`). Ein stillschweigend uebernommener falscher
 * Versatz erzeugt eine Datei mit Loechern, und zwar ohne dass irgendwo ein
 * Fehler auftaucht -- das ist der eine Fehler, den dieses Modul unter keinen
 * Umstaenden machen darf.
 *
 * Vier Lagen sieht der Browser, und sie verlangen vier verschiedene Antworten:
 *
 * - **Der Abschnitt kam an.** Weiter beim bestaetigten Versatz.
 * - **Ein abweichender Versatz (409).** Kein Fehler, sondern die Anweisung,
 *   dort fortzusetzen. Die Antwort traegt den Versatz mit, den der Server haelt.
 * - **Die Uebertragung riss ab.** Der Fortschritt beim Server ist unbekannt --
 *   also wird er erfragt (`GET`) und nicht geraten. Antwortet auch die
 *   Nachfrage nicht, bleibt es beim letzten bestaetigten Versatz; derselbe
 *   Abschnitt geht dann erneut raus, und ein Server, der ihn schon hat, richtet
 *   den Browser mit 409 aus.
 * - **Die Sitzung ist unbekannt (404).** Die Sitzungen liegen im
 *   Arbeitsspeicher des Servers; ein Neustart verwirft sie. Fortsetzen ist dann
 *   unmoeglich, die Datei beginnt von vorn -- einmal, nicht endlos.
 *
 * Jede Fehlerantwort traegt einen Code, nie einen Wortlaut. Dieses Modul reicht
 * ihn unveraendert weiter; uebersetzt wird er eine Schicht hoeher
 * (`filesErrorMessage`). Ein Code, den es hier zusammenfasste, waere dort eine
 * falsche Auskunft.
 *
 * Der Abbruch durch die Person ist kein Fehler und traegt deshalb keinen Code:
 * er kommt als `FilesUploadAborted` heraus, damit die Oberflaeche ihm keine
 * Meldung anhaengt. Was der Server dabei mit der Sitzung macht, entscheidet er
 * selbst -- sie verfaellt nach ihrer Frist, und es gibt bewusst keinen Weg, sie
 * vom Browser aus zu verwerfen.
 */

/**
 * Die Vorgabe fuer die Abschnittsgroesse.
 *
 * 8 MB, und damit unter der Abschnittsgrenze von oCIS
 * (`FRONTEND_UPLOAD_MAX_CHUNK_SIZE`, Vorgabe 10 MB): ein Abschnitt darueber
 * scheiterte erst am nachgelagerten Dienst, nachdem die Bytes schon unterwegs
 * waren.
 */
export const UPLOAD_CHUNK_SIZE = 8 * 1024 * 1024;

/**
 * So oft darf ein Versuch ohne bestaetigtes Byte bleiben, bevor der Upload
 * scheitert. Ohne diese Grenze liefe ein Server, der immer denselben Versatz
 * meldet, die Schleife endlos.
 */
const MAX_STALLED_ATTEMPTS = 3;

/** So oft darf die Datei von vorn beginnen, wenn die Sitzung verschwindet. */
const MAX_RESTARTS = 1;

/** Wie im Explorer: 0 heisst "es kam keine Antwort". */
const NO_STATUS = 0;

const CONFLICT_STATUS = 409;
const NOT_FOUND_STATUS = 404;

/** Ein Aufruf, der nicht zustande kommt, ist fuer die Person ein Ausfall. */
const OFFLINE_CODE = "ocis_unavailable";

/** Der Sammelcode fuer alles, was diese Schicht nicht deuten kann. */
const UNKNOWN_CODE = "unknown";

/** Der Code fuer eine Antwort, die dem Protokoll widerspricht. */
const FAILED_CODE = "upload_failed";

/** Bereich und Ordner, in den die Datei gehoert. */
export type FilesUploadTarget =
  | { driveId: string; path: string }
  | { entityKind: string; entityId: string; path: string };

export type FilesUploadHooks = {
  /** Nach jedem bestaetigten Abschnitt -- und nach jeder Neuausrichtung. */
  onProgress: (sent: number, total: number) => void;
};

export type FilesUploadOptions = {
  signal?: AbortSignal;
  /** Nur fuer Aufrufer mit eigener Grenze; sonst `UPLOAD_CHUNK_SIZE`. */
  chunkSize?: number;
};

/** Ein Fehlschlag mit einem Code, den `filesErrorMessage` uebersetzen kann. */
export class FilesUploadError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`files upload failed: ${code}`);
    this.name = "FilesUploadError";
    this.code = code;
  }
}

/** Der Abbruch durch die Person -- kein Fehler und deshalb ohne Code. */
export class FilesUploadAborted extends Error {
  constructor() {
    super("files upload aborted");
    this.name = "FilesUploadAborted";
  }
}

type Reply = { status: number; body: Record<string, unknown> | null };

function assertRunning(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) throw new FilesUploadAborted();
}

const isOk = (reply: Reply) => reply.status >= 200 && reply.status < 300;

/**
 * Der Code einer Fehlerantwort.
 *
 * Ein Koerper ohne `error` wird `unknown`: was hier nicht als Code ankommt, ist
 * kein Code, und ein Wortlaut aus einer fremden Quelle hat in der Oberflaeche
 * nichts zu suchen.
 */
function codeOf(reply: Reply): string {
  if (reply.status === NO_STATUS) return OFFLINE_CODE;
  const code = reply.body?.error;
  return typeof code === "string" ? code : UNKNOWN_CODE;
}

/**
 * Der Versatz aus einer Antwort -- oder `null`, wenn er keiner ist.
 *
 * Geprueft wird nicht nur die Zahl, sondern die Spanne: kleiner als der Stand,
 * von dem aus gesendet wurde, kann er nicht sein, und groesser als das, was
 * gesendet wurde, auch nicht. Nach unten waere er ein Rueckschritt in eine
 * Endlosschleife, nach oben eine Datei mit Loechern.
 */
function nextOffset(
  body: Record<string, unknown> | null,
  floor: number,
  ceiling: number,
): number | null {
  const value = body?.offset;
  if (typeof value !== "number" || !Number.isSafeInteger(value)) return null;
  return value >= floor && value <= ceiling ? value : null;
}

async function request(
  input: string,
  init: RequestInit,
  signal: AbortSignal | undefined,
): Promise<Reply> {
  let response: Response;
  try {
    response = await fetch(input, signal === undefined ? init : { ...init, signal });
  } catch {
    // Ein Abbruch kommt hier als geworfener Fehler an und ist keine Antwort:
    // sonst meldete die Oberflaeche einen Ausfall auf eine Entscheidung der
    // Person.
    assertRunning(signal);
    return { status: NO_STATUS, body: null };
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  const body =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  return { status: response.status, body };
}

/**
 * Eroeffnet die Sitzung. Der Browser bekommt nur eine Kennung -- die Adresse des
 * Uploads bei oCIS bleibt auf dem Server (Sicherheitsauflage 1).
 */
async function openSession(
  file: File,
  target: FilesUploadTarget,
  signal: AbortSignal | undefined,
): Promise<string> {
  const isCase = "entityKind" in target;
  const reply = await request(
    isCase ? "/api/files/cases/upload" : "/api/files/upload",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Der Pfad steht im Koerper und nicht in der Abfragezeichenkette: dort
      // landete er in Server- und Proxy-Protokollen.
      body: JSON.stringify(
        isCase
          ? {
              entityKind: target.entityKind,
              entityId: target.entityId,
              path: target.path,
              name: file.name,
              sizeBytes: file.size,
            }
          : {
              driveId: target.driveId,
              path: target.path,
              name: file.name,
              sizeBytes: file.size,
            },
      ),
    },
    signal,
  );

  if (!isOk(reply)) throw new FilesUploadError(codeOf(reply));
  const sessionId = reply.body?.sessionId;
  if (typeof sessionId !== "string" || sessionId === "") throw new FilesUploadError(FAILED_CODE);
  return sessionId;
}

const sessionUrl = (sessionId: string) => `/api/files/upload/${encodeURIComponent(sessionId)}`;

const sendChunk = (
  sessionId: string,
  offset: number,
  chunk: Blob,
  signal: AbortSignal | undefined,
) =>
  request(
    sessionUrl(sessionId),
    {
      method: "PATCH",
      headers: {
        "Upload-Offset": String(offset),
        "Content-Type": "application/offset+octet-stream",
      },
      body: chunk,
    },
    signal,
  );

const askProgress = (sessionId: string, signal: AbortSignal | undefined) =>
  request(sessionUrl(sessionId), { method: "GET" }, signal);

/**
 * Laedt `file` in den Ordner `target` und meldet den Fortschritt.
 *
 * Wirft `FilesUploadAborted`, wenn die Person abgebrochen hat, und sonst
 * `FilesUploadError` mit dem Code der Route.
 */
export async function uploadFile(
  file: File,
  target: FilesUploadTarget,
  hooks: FilesUploadHooks,
  options: FilesUploadOptions = {},
): Promise<void> {
  const { signal } = options;
  const chunkSize = options.chunkSize ?? UPLOAD_CHUNK_SIZE;
  const total = file.size;

  assertRunning(signal);
  let sessionId = await openSession(file, target, signal);
  // Eine frische Sitzung beginnt bei null; der Versatz aus der Antwort auf das
  // Eroeffnen wird bewusst nicht uebernommen. Faende der Server dort je etwas
  // anderes, waere das Uebernehmen der gefaehrlichere Weg -- so faellt der Fall
  // in den 409-Zweig und richtet sich an dem aus, was der Server wirklich hat.
  let offset = 0;
  let stalled = 0;
  let restarts = 0;

  /** Ein neuer Stand, gemeldet und als Fortschritt gezaehlt. */
  const moveTo = (next: number) => {
    offset = next;
    hooks.onProgress(offset, total);
  };

  while (offset < total) {
    assertRunning(signal);
    const end = Math.min(offset + chunkSize, total);
    const reply = await sendChunk(sessionId, offset, file.slice(offset, end), signal);
    assertRunning(signal);

    if (isOk(reply)) {
      // Nach oben bleibt Luft fuer einen Teilschreibvorgang: der Server darf
      // weniger bestaetigen, als er bekam -- aber nie mehr.
      const confirmed = nextOffset(reply.body, offset, end);
      if (confirmed === null) throw new FilesUploadError(FAILED_CODE);
      if (confirmed > offset) {
        moveTo(confirmed);
        stalled = 0;
        continue;
      }
      // Ein Abschnitt, den der Server annimmt, ohne ein Byte zu bestaetigen,
      // kommt in denselben Zweig wie ein Fehlschlag.
    }

    const code = codeOf(reply);
    stalled += 1;
    if (stalled > MAX_STALLED_ATTEMPTS) {
      // Der Code der letzten Antwort sagt, warum es nicht weitergeht -- ausser
      // beim Versatzkonflikt: "es gibt dort schon einen Eintrag" waere darueber
      // eine falsche Auskunft.
      throw new FilesUploadError(
        isOk(reply) || reply.status === CONFLICT_STATUS ? FAILED_CODE : code,
      );
    }

    // Angenommen und nichts bestaetigt: derselbe Abschnitt geht erneut raus,
    // bis die Grenze oben greift. Ein Code steht dahinter nicht -- die Antwort
    // war ja keine Fehlerantwort.
    if (isOk(reply)) continue;

    if (reply.status === CONFLICT_STATUS) {
      const expected = nextOffset(reply.body, 0, total);
      if (expected === null) throw new FilesUploadError(FAILED_CODE);
      moveTo(expected);
      continue;
    }

    if (reply.status === NOT_FOUND_STATUS) {
      if (restarts >= MAX_RESTARTS) throw new FilesUploadError(code);
      restarts += 1;
      sessionId = await openSession(file, target, signal);
      moveTo(0);
      continue;
    }

    if (code === OFFLINE_CODE) {
      const progress = await askProgress(sessionId, signal);
      assertRunning(signal);
      if (isOk(progress)) {
        const confirmed = nextOffset(progress.body, 0, total);
        if (confirmed === null) throw new FilesUploadError(FAILED_CODE);
        moveTo(confirmed);
      }
      // Bleibt auch die Nachfrage ohne Antwort, geht derselbe Abschnitt erneut
      // raus. Eine unbekannte Sitzung faellt beim naechsten Abschnitt in den
      // Zweig darueber.
      continue;
    }

    throw new FilesUploadError(code);
  }
}
